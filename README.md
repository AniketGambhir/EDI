# EDI — EcoTrack AI

A responsive personal carbon-footprint tracker built with Python, Flask, SQLite, HTML, CSS, JavaScript and Chart.js.

## Features
- Record activities across transport, electricity, food and shopping.
- Estimate emissions using editable factors in `data/emission_factors.json`.
- Dashboard totals, activity count and highest-emission category.
- Category breakdown and seven-day activity trend charts.
- Simple least-squares trend estimate based on the recent seven daily totals.
- Rule-based sustainability tips selected from the dominant category.
- What-if simulator to explore a percentage reduction in the currently logged footprint.
- Activity history with delete and CSV export.
- Responsive desktop and mobile layout.

## Technology
- Backend: Python + Flask
- Storage: SQLite
- Frontend: HTML, CSS, JavaScript
- Charts: Chart.js
- Production server: Gunicorn
- Hosting: Render

## Run locally (Windows)
```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```
Open http://127.0.0.1:5000.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/factors` | Configured emission factors |
| GET | `/api/activities` | Recent activity history |
| POST | `/api/activities` | Validate, calculate and save an activity |
| DELETE | `/api/activities/<id>` | Delete an activity |
| GET | `/api/summary` | Totals and category aggregates |
| GET | `/api/insights` | Seven-day trend, simple forecast and recommendations |

## Deployment on Render
The repository includes a `Procfile` with `web: gunicorn app:app`. The connected Render web service builds with `pip install -r requirements.txt` and starts with `gunicorn app:app`.

Live service: https://edi-ecotrack-ai.onrender.com

## Important data and AI notes
- Emission factors are illustrative defaults, not certified or verified India-specific values. Review and replace them with traceable factors before formal reporting.
- The forecast is a simple least-squares trend extrapolation, not a scientific prediction.
- Recommendations are selected from static JSON tips using the largest category total. The current repository does not call a generative AI service or train a machine-learning model.
- The what-if simulator applies a user-selected percentage to the current recorded total; it is a scenario illustration, not a measured reduction.
- SQLite is stored in the service filesystem. Check Render persistent-disk configuration before relying on long-term hosted records; ephemeral storage can reset after redeploys or restarts.
- The current app does not provide authentication or separate private user accounts. It is an educational prototype, not a secure multi-user service.
