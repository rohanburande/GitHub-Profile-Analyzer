"""FastAPI entry point serving the GitHub Profile Analyzer API and frontend."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.github_service import (
    GitHubNetworkError,
    GitHubTimeoutError,
    GitHubUpstreamError,
    InvalidUsernameError,
    RateLimitError,
    UserNotFoundError,
    analyze_github_profile,
)
from app.schemas import ProfileAnalysisResponse

STATIC_DIR = Path(__file__).resolve().parent / "static"

app = FastAPI(
    title="GitHub Profile Analyzer",
    description="Analyze public GitHub profiles, repositories, stars, forks, and language usage.",
    version="1.0.0",
)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", include_in_schema=False)
def serve_index() -> FileResponse:
    """Serve the frontend dashboard."""
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
def health_check() -> dict[str, str]:
    """Basic health check endpoint."""
    return {"status": "ok"}


@app.get("/api/profile/{username}", response_model=ProfileAnalysisResponse)
def get_profile(username: str) -> ProfileAnalysisResponse | JSONResponse:
    """Fetch and analyze a public GitHub profile."""
    try:
        return analyze_github_profile(username)
    except InvalidUsernameError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except UserNotFoundError as exc:
        raise HTTPException(
            status_code=404,
            detail=f"No public GitHub user found matching '{username.strip()}'.",
        ) from exc
    except RateLimitError as exc:
        headers = {"Retry-After": "60"}
        return JSONResponse(
            status_code=429,
            content={"detail": str(exc), "reset_at": exc.reset_at},
            headers=headers,
        )
    except GitHubTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except GitHubNetworkError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except GitHubUpstreamError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

