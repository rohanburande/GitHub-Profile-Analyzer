# GitHub Profile Analyzer

A clean, modern web application that analyzes any public GitHub profile using the GitHub REST API. Built with **FastAPI**, **Requests**, **Uvicorn**, and vanilla **HTML / CSS / JavaScript** with zero database or paid API requirements.

## Features

- Search any public GitHub username with live validation and quick example chips.
- Profile overview with avatar, name, handle, bio, company, location, website, join date, and direct GitHub link.
- Key metrics: followers, following, public repositories, total stars, and total forks across all paginated repositories.
- Top repositories view with sorting tabs (**Stars**, **Forks**, **Updated**), topic tags, fork badges, and direct links to GitHub.
- Interactive primary programming language visualization (inline SVG donut chart + percentage breakdown bars).
- Complete error handling for invalid usernames, non-existent users (`404`), API rate limits (`403`/`429` with reset time), timeouts, and network errors.
- Skeleton loading indicators and responsive dashboard layout with **dark mode** (default) and a persisted **light mode** toggle.

## Project Structure

```text
GitHub-Profile-Analyzer/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI app, routes, static serving, HTTP error mapping
│   ├── github_service.py    # GitHub API client, Link pagination, stats & language aggregation
│   ├── schemas.py           # Pydantic response models
│   └── static/
│       ├── index.html       # Dashboard markup
│       ├── styles.css       # Responsive dark/light theme styles
│       └── app.js           # Client state, fetching, SVG chart rendering
├── tests/
│   ├── __init__.py
│   └── test_github_service.py
├── .gitignore
├── README.md
└── requirements.txt
```

## Quick Start (Windows PowerShell)

1. Create and activate a virtual environment:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2. Install dependencies:

```powershell
pip install -r requirements.txt
```

3. Run the application:

```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

4. Open your browser at:

- Dashboard: `http://127.0.0.1:8000`
- Interactive API docs: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/api/health`

## Optional: Increase GitHub API Rate Limit

Unauthenticated requests to the GitHub REST API are limited to **60 requests per hour per IP**. To raise this limit locally without modifying any code, set a `GITHUB_TOKEN` environment variable in your PowerShell session before starting Uvicorn:

```powershell
$env:GITHUB_TOKEN = "your_personal_access_token"
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

> Never commit tokens or `.env` files to version control. The token is only read on the server side and is never sent to the browser.

## Running Unit Tests

```powershell
python -m unittest discover -s tests -v
```

