"""Pydantic response schemas for the GitHub Profile Analyzer API."""

from __future__ import annotations

from pydantic import BaseModel, Field


class ProfileInfo(BaseModel):
    login: str
    name: str | None = None
    avatar_url: str
    bio: str | None = None
    html_url: str
    location: str | None = None
    company: str | None = None
    blog: str | None = None
    twitter_username: str | None = None
    followers: int = 0
    following: int = 0
    public_repos: int = 0
    created_at: str | None = None


class ProfileStats(BaseModel):
    total_stars: int = 0
    total_forks: int = 0
    repos_analyzed: int = 0
    total_public_repos: int = 0
    repos_with_language: int = 0
    repos_without_language: int = 0
    forked_repos: int = 0
    is_truncated: bool = False


class LanguageStat(BaseModel):
    name: str
    count: int
    percentage: float
    color: str


class RepositoryInfo(BaseModel):
    name: str
    full_name: str
    description: str | None = None
    html_url: str
    language: str | None = None
    language_color: str | None = None
    stargazers_count: int = 0
    forks_count: int = 0
    updated_at: str | None = None
    fork: bool = False
    topics: list[str] = Field(default_factory=list)


class RateLimitInfo(BaseModel):
    limit: int | None = None
    remaining: int | None = None
    reset_at: str | None = None


class ProfileAnalysisResponse(BaseModel):
    profile: ProfileInfo
    stats: ProfileStats
    languages: list[LanguageStat]
    top_repositories: list[RepositoryInfo]
    top_by_forks: list[RepositoryInfo]
    recently_updated: list[RepositoryInfo]
    rate_limit: RateLimitInfo

