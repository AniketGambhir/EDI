from flask import Flask, jsonify, request, send_from_directory
from pathlib import Path
import sqlite3
import json
from datetime import date, timedelta
from statistics import mean

BASE = Path(__file__).resolve().parent
DB_PATH = BASE / "ecotrack.db"
DATA_PATH = BASE / "data"
app = Flask(__name__, static_folder="static", static_url_path="/static")

def load_json(name):
    with (DATA_PATH / name).open(encoding="utf-8") as f:
        return json.load(f)

FACTORS = load_json("emission_factors.json")
TIPS = load_json("recommendations.json")

def connect():
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    return db

def init_db():
    with connect() as db:
        db.execute("""CREATE TABLE IF NOT EXISTS activities (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            activity_date TEXT NOT NULL,
            category TEXT NOT NULL,
            activity TEXT NOT NULL,
            amount REAL NOT NULL,
            unit TEXT NOT NULL,
            emissions REAL NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )""")
        db.commit()

def calculate(category, activity, amount):
    category_data = FACTORS.get(category, {})
    factor = category_data.get(activity)
    if factor is None:
        raise ValueError("Unknown activity for selected category")
    return round(float(amount) * float(factor["factor"]), 3), factor["unit"]

@app.route("/")
def home():
    return send_from_directory("static", "index.html")

@app.get("/api/health")
def health():
    return jsonify(ok=True, database="sqlite", app="EDI EcoTrack")

@app.get("/api/activities")
def activities():
    with connect() as db:
        rows = db.execute("SELECT * FROM activities ORDER BY activity_date DESC, id DESC LIMIT 200").fetchall()
    return jsonify([dict(r) for r in rows])

@app.post("/api/activities")
def add_activity():
    payload = request.get_json(silent=True) or {}
    try:
        category = str(payload.get("category", "")).strip().lower()
        activity = str(payload.get("activity", "")).strip()
        amount = float(payload.get("amount", 0))
        activity_date = str(payload.get("date") or date.today().isoformat())
        if category not in FACTORS or amount <= 0:
            raise ValueError("Choose a valid category and enter an amount greater than zero")
        emissions, unit = calculate(category, activity, amount)
        date.fromisoformat(activity_date)
        with connect() as db:
            cur = db.execute(
                "INSERT INTO activities(activity_date, category, activity, amount, unit, emissions) VALUES(?,?,?,?,?,?)",
                (activity_date, category, activity, amount, unit, emissions)
            )
            db.commit()
            row = db.execute("SELECT * FROM activities WHERE id=?", (cur.lastrowid,)).fetchone()
        return jsonify(dict(row)), 201
    except (ValueError, TypeError) as exc:
        return jsonify(error=str(exc)), 400

@app.delete("/api/activities/<int:item_id>")
def delete_activity(item_id):
    with connect() as db:
        cur = db.execute("DELETE FROM activities WHERE id=?", (item_id,))
        db.commit()
    if cur.rowcount == 0:
        return jsonify(error="Activity not found"), 404
    return jsonify(ok=True)

@app.get("/api/summary")
def summary():
    with connect() as db:
        rows = db.execute("SELECT category, SUM(emissions) total, COUNT(*) count FROM activities GROUP BY category").fetchall()
        total = db.execute("SELECT COALESCE(SUM(emissions),0) FROM activities").fetchone()[0]
        count = db.execute("SELECT COUNT(*) FROM activities").fetchone()[0]
    return jsonify(total=round(total, 3), count=count,
                   categories=[dict(r) for r in rows])

def regression_forecast(values, days=7):
    if len(values) < 2:
        return None
    xs = list(range(len(values)))
    xbar, ybar = mean(xs), mean(values)
    denom = sum((x-xbar)**2 for x in xs)
    if not denom:
        return round(ybar, 3)
    slope = sum((x-xbar)*(y-ybar) for x, y in zip(xs, values)) / denom
    return round(max(0, ybar + slope * (len(values)-1+days)), 3)

@app.get("/api/insights")
def insights():
    today = date.today()
    start = today - timedelta(days=6)
    with connect() as db:
        rows = db.execute(
            "SELECT activity_date, SUM(emissions) total FROM activities WHERE activity_date>=? GROUP BY activity_date ORDER BY activity_date",
            (start.isoformat(),)
        ).fetchall()
        cats = db.execute(
            "SELECT category, SUM(emissions) total FROM activities GROUP BY category ORDER BY total DESC"
        ).fetchall()
    by_day = {r["activity_date"]: float(r["total"]) for r in rows}
    series = [{"date": (start + timedelta(days=i)).isoformat(),
               "emissions": round(by_day.get((start + timedelta(days=i)).isoformat(), 0), 3)}
              for i in range(7)]
    vals = [p["emissions"] for p in series]
    forecast = regression_forecast(vals)
    dominant = cats[0]["category"] if cats else "transport"
    tips = TIPS.get(dominant, TIPS["general"])
    return jsonify(series=series, forecast_7d=forecast, recommendations=tips,
                   dominant_category=dominant)

@app.get("/api/factors")
def factors():
    return jsonify(FACTORS)

if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=True)
