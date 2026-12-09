# EDI — EcoTrack AI

An independently implemented AI-assisted personal carbon footprint and green-impact tracker inspired by the feature set of EcoTrack-AI.

## Features
- Daily activity logging for transport, electricity, food, and shopping
- Carbon-footprint calculation using editable emission factors
- Dashboard with category breakdown and activity history
- Trend chart and simple linear-regression forecast
- Rule-based personalized sustainability recommendations
- SQLite persistence through Flask API
- Responsive interface

## Run locally
```bash
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
Open http://127.0.0.1:5000.

The app creates `ecotrack.db` automatically. Emission factors are illustrative defaults; adapt them to locally applicable, verified sources before using results for reporting.

## API
- `GET /api/summary` — totals and category breakdown
- `GET /api/activities` — activity history
- `POST /api/activities` — add an activity
- `DELETE /api/activities/<id>` — delete an activity
- `GET /api/insights` — trend, forecast, and recommendations
- `GET /api/health` — service health
