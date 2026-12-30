"""GitHub REST API client, pagination handling, and profile analytics."""

from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
import hashlib
import os
import re
from typing import Any

import requests

from app.schemas import (
    LanguageStat,
    ProfileAnalysisResponse,
    ProfileInfo,
    ProfileStats,
    RateLimitInfo,
    RepositoryInfo,
)

GITHUB_API_BASE = "https://api.github.com"
REQUEST_TIMEOUT_SECONDS = 10
MAX_REPO_PAGES = 10
REPOS_PER_PAGE = 100
TOP_REPOS_LIMIT = 12

# GitHub usernames: 1-39 chars, alphanumeric or single internal hyphens.
USERNAME_PATTERN = re.compile(r"^(?!.*--)[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$")

# Curated Linguist-style colors for common languages.
LANGUAGE_COLORS: dict[str, str] = {
    "Python": "#3572A5",
    "JavaScript": "#f1e05a",
    "TypeScript": "#3178c6",
    "Java": "#b07219",
    "C": "#555555",
    "C++": "#f34b7d",
    "C#": "#178600",
    "Go": "#00ADD8",
    "Rust": "#dea584",
    "Ruby": "#701516",
    "PHP": "#4F5D95",
    "Swift": "#F05138",
    "Kotlin": "#A97BFF",
    "Dart": "#00B4AB",
    "Scala": "#c22d40",
    "Shell": "#89e051",
    "PowerShell": "#012456",
    "HTML": "#e34c26",
    "CSS": "#663399",
    "SCSS": "#c6538c",
    "Vue": "#41b883",
    "Svelte": "#ff3e00",
    "R": "#198CE7",
    "MATLAB": "#e16737",
    "Jupyter Notebook": "#DA5B0B",
    "Lua": "#000080",
    "Perl": "#0298c3",
    "Haskell": "#5e5086",
    "Elixir": "#6e4a7e",
    "Clojure": "#db5855",
    "Objective-C": "#438eff",
    "SQL": "#e38c00",
    "Dockerfile": "#384d54",
    "Makefile": "#427819",
    "HCL": "#844FBA",
    "Nix": "#7e7eff",
    "Zig": "#ec915c",
    "Astro": "#ff5a03",
    "MDX": "#fcb32c",
    "TeX": "#3D6117",
}

FALLBACK_PALETTE = [
    "#60a5fa",
    "#a78bfa",
    "#34d399",
    "#fbbf24",
    "#f87171",
    "#38bdf8",
    "#c084fc",
    "#4ade80",
    "#fb923c",
    "#f472b6",
]


class GitHubServiceError(Exception):
    """Base error raised by the GitHub service."""


class InvalidUsernameError(GitHubServiceError):
    """Raised when a supplied GitHub username fails format validation."""


class UserNotFoundError(GitHubServiceError):
    """Raised when the requested GitHub user does not exist."""


class RateLimitError(GitHubServiceError):
    """Raised when GitHub API rate limiting blocks the request."""

    def __init__(self, message: str, reset_at: str | None = None) -> None:
        super().__init__(message)
        self.reset_at = reset_at


class GitHubTimeoutError(GitHubServiceError):
    """Raised when a request to the GitHub API times out."""


class GitHubNetworkError(GitHubServiceError):
    """Raised when a network or connection error prevents reaching GitHub."""


class GitHubUpstreamError(GitHubServiceError):
    """Raised when GitHub returns an unexpected HTTP status or payload."""


def validate_username(username: str) -> str:
    """Validate and normalize a GitHub username."""
    cleaned = username.strip()
    if not cleaned or not USERNAME_PATTERN.match(cleaned):
        raise InvalidUsernameError(
            "Invalid GitHub username. Usernames must be 1–39 characters using only "
            "letters, numbers, or single internal hyphens."
        )
    return cleaned


def get_language_color(language: str | None) -> str | None:
    """Return a consistent hex color for a programming language."""
    if not language:
        return None
    if language in LANGUAGE_COLORS:
        return LANGUAGE_COLORS[language]
    digest = hashlib.sha256(language.encode("utf-8")).digest()
    return FALLBACK_PALETTE[digest[0] % len(FALLBACK_PALETTE)]


def _parse_int_header(value: str | None) -> int | None:
    if value is None:
        return None
    try:
        return int(value)
    except ValueError:
        return None


def _parse_rate_limit(headers: Any) -> RateLimitInfo:
    limit = _parse_int_header(headers.get("X-RateLimit-Limit"))
    remaining = _parse_int_header(headers.get("X-RateLimit-Remaining"))
    reset_epoch = _parse_int_header(headers.get("X-RateLimit-Reset"))
    reset_at: str | None = None
    if reset_epoch is not None and reset_epoch > 0:
        reset_at = datetime.fromtimestamp(reset_epoch, tz=timezone.utc).isoformat()
    return RateLimitInfo(limit=limit, remaining=remaining, reset_at=reset_at)


def _format_reset_hint(reset_at: str | None) -> str:
    if not reset_at:
        return "Please wait a while and try again."
    try:
        dt = datetime.fromisoformat(reset_at)
        formatted = dt.strftime("%H:%M UTC")
        return f"Rate limit resets around {formatted}."
    except ValueError:
        return "Please wait a while and try again."


def _build_session(token: str | None = None) -> requests.Session:
    session = requests.Session()
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "GitHub-Profile-Analyzer/1.0",
    }
    resolved_token = token if token is not None else os.getenv("GITHUB_TOKEN", "").strip()
    if resolved_token:
        headers["Authorization"] = f"Bearer {resolved_token}"
    session.headers.update(headers)
    return session


def _github_get(
    session: requests.Session,
    url: str,
    params: dict[str, Any] | None = None,
    timeout: int = REQUEST_TIMEOUT_SECONDS,
) -> requests.Response:
    """Perform a GET request against the GitHub API with consistent error mapping."""
    if not url.startswith(f"{GITHUB_API_BASE}/"):
        raise GitHubUpstreamError("Refused to follow unexpected upstream URL.")

    try:
        response = session.get(url, params=params, timeout=timeout)
    except requests.Timeout as exc:
        raise GitHubTimeoutError(
            "The request to GitHub timed out. Please try again."
        ) from exc
    except requests.RequestException as exc:
        raise GitHubNetworkError(
            "Unable to reach the GitHub API. Check your internet connection and try again."
        ) from exc

    rate_limit = _parse_rate_limit(response.headers)

    if response.status_code == 404:
        raise UserNotFoundError("GitHub user not found.")

    if response.status_code == 429 or (
        response.status_code == 403 and rate_limit.remaining == 0
    ):
        raise RateLimitError(
            f"GitHub API rate limit exceeded. {_format_reset_hint(rate_limit.reset_at)}",
            reset_at=rate_limit.reset_at,
        )

    if response.status_code == 403:
        message = ""
        try:
            body = response.json()
            if isinstance(body, dict):
                message = str(body.get("message", ""))
        except ValueError:
            pass
        if "rate limit" in message.lower():
            raise RateLimitError(
                f"GitHub API rate limit exceeded. {_format_reset_hint(rate_limit.reset_at)}",
                reset_at=rate_limit.reset_at,
            )
        raise GitHubUpstreamError(
            "GitHub API denied access to this resource."
        )

    if not response.ok:
        raise GitHubUpstreamError(
            f"GitHub API returned an unexpected status ({response.status_code})."
        )

    return response


def _fetch_all_repos(
    session: requests.Session,
    username: str,
    max_pages: int = MAX_REPO_PAGES,
) -> tuple[list[dict[str, Any]], bool, RateLimitInfo]:
    """Fetch public owner repositories following GitHub Link pagination headers."""
    repos: list[dict[str, Any]] = []
    next_url: str | None = f"{GITHUB_API_BASE}/users/{username}/repos"
    params: dict[str, Any] | None = {
        "per_page": REPOS_PER_PAGE,
        "type": "owner",
        "sort": "updated",
        "direction": "desc",
        "page": 1,
    }
    latest_rate_limit = RateLimitInfo()
    is_truncated = False

    for page_index in range(max_pages):
        if not next_url:
            break

        response = _github_get(session, next_url, params=params)
        latest_rate_limit = _parse_rate_limit(response.headers)

        try:
            payload = response.json()
        except ValueError as exc:
            raise GitHubUpstreamError("Invalid JSON received from GitHub API.") from exc

        if not isinstance(payload, list):
            raise GitHubUpstreamError("Unexpected repository list format from GitHub API.")

        repos.extend(item for item in payload if isinstance(item, dict))

        # Follow Link: <...>; rel="next" returned by GitHub.
        next_link = response.links.get("next", {}) if response.links else {}
        next_url = next_link.get("url")
        # Subsequent Link URLs already contain query parameters.
        params = None

        if not next_url:
            break
        if page_index == max_pages - 1:
            is_truncated = True

    return repos, is_truncated, latest_rate_limit


def _to_repository_info(repo: dict[str, Any]) -> RepositoryInfo:
    language = repo.get("language") or None
    topics_raw = repo.get("topics")
    topics = (
        [str(topic) for topic in topics_raw[:6]]
        if isinstance(topics_raw, list)
        else []
    )
    return RepositoryInfo(
        name=str(repo.get("name") or ""),
        full_name=str(repo.get("full_name") or repo.get("name") or ""),
        description=repo.get("description") or None,
        html_url=str(repo.get("html_url") or ""),
        language=language,
        language_color=get_language_color(language),
        stargazers_count=int(repo.get("stargazers_count") or 0),
        forks_count=int(repo.get("forks_count") or 0),
        updated_at=repo.get("updated_at") or None,
        fork=bool(repo.get("fork", False)),
        topics=topics,
    )


def _compute_language_stats(repos: list[dict[str, Any]]) -> tuple[list[LanguageStat], int, int]:
    counts: Counter[str] = Counter()
    without_language = 0

    for repo in repos:
        language = repo.get("language")
        if language:
            counts[str(language)] += 1
        else:
            without_language += 1

    with_language = sum(counts.values())
    if with_language == 0:
        return [], 0, without_language

    sorted_items = sorted(counts.items(), key=lambda item: (-item[1], item[0].lower()))
    stats = [
        LanguageStat(
            name=name,
            count=count,
            percentage=round((count / with_language) * 100, 1),
            color=get_language_color(name) or FALLBACK_PALETTE[0],
        )
        for name, count in sorted_items
    ]
    return stats, with_language, without_language


def analyze_github_profile(
    username: str,
    *,
    session: requests.Session | None = None,
    max_pages: int = MAX_REPO_PAGES,
) -> ProfileAnalysisResponse:
    """Fetch a public GitHub profile and its repositories and compute analytics."""
    cleaned_username = validate_username(username)
    owns_session = session is None
    active_session = session if session is not None else _build_session()

    try:
        profile_resp = _github_get(active_session, f"{GITHUB_API_BASE}/users/{cleaned_username}")
        rate_limit = _parse_rate_limit(profile_resp.headers)

        try:
            user_data = profile_resp.json()
        except ValueError as exc:
            raise GitHubUpstreamError("Invalid JSON received from GitHub API.") from exc

        if not isinstance(user_data, dict):
            raise GitHubUpstreamError("Unexpected profile payload from GitHub API.")

        profile = ProfileInfo(
            login=str(user_data.get("login") or cleaned_username),
            name=user_data.get("name") or None,
            avatar_url=str(user_data.get("avatar_url") or ""),
            bio=user_data.get("bio") or None,
            html_url=str(user_data.get("html_url") or f"https://github.com/{cleaned_username}"),
            location=user_data.get("location") or None,
            company=user_data.get("company") or None,
            blog=user_data.get("blog") or None,
            twitter_username=user_data.get("twitter_username") or None,
            followers=int(user_data.get("followers") or 0),
            following=int(user_data.get("following") or 0),
            public_repos=int(user_data.get("public_repos") or 0),
            created_at=user_data.get("created_at") or None,
        )

        # Skip the extra repository request when the user has zero public repositories.
        if profile.public_repos > 0:
            repos, is_truncated, repo_rate_limit = _fetch_all_repos(
                active_session,
                profile.login,
                max_pages=max_pages,
            )
            if repo_rate_limit.limit is not None:
                rate_limit = repo_rate_limit
        else:
            repos = []
            is_truncated = False

        total_stars = sum(int(repo.get("stargazers_count") or 0) for repo in repos)
        total_forks = sum(int(repo.get("forks_count") or 0) for repo in repos)
        forked_repos = sum(1 for repo in repos if repo.get("fork"))

        languages, with_lang, without_lang = _compute_language_stats(repos)

        repo_models = [_to_repository_info(repo) for repo in repos]

        top_by_stars = sorted(
            repo_models,
            key=lambda r: (-r.stargazers_count, -r.forks_count, r.name.lower()),
        )[:TOP_REPOS_LIMIT]

        top_by_forks = sorted(
            repo_models,
            key=lambda r: (-r.forks_count, -r.stargazers_count, r.name.lower()),
        )[:TOP_REPOS_LIMIT]

        recently_updated = sorted(
            repo_models,
            key=lambda r: (r.updated_at or "", r.stargazers_count),
            reverse=True,
        )[:TOP_REPOS_LIMIT]

        stats = ProfileStats(
            total_stars=total_stars,
            total_forks=total_forks,
            repos_analyzed=len(repos),
            total_public_repos=profile.public_repos,
            repos_with_language=with_lang,
            repos_without_language=without_lang,
            forked_repos=forked_repos,
            is_truncated=is_truncated,
        )

        return ProfileAnalysisResponse(
            profile=profile,
            stats=stats,
            languages=languages,
            top_repositories=top_by_stars,
            top_by_forks=top_by_forks,
            recently_updated=recently_updated,
            rate_limit=rate_limit,
        )
    finally:
        if owns_session:
            active_session.close()

