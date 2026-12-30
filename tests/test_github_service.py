"""Unit tests for the GitHub Profile Analyzer service layer."""

from __future__ import annotations

import unittest
from unittest.mock import MagicMock

import requests

from app.github_service import (
    GitHubNetworkError,
    GitHubTimeoutError,
    GitHubUpstreamError,
    InvalidUsernameError,
    RateLimitError,
    UserNotFoundError,
    analyze_github_profile,
    validate_username,
)


def make_mock_response(
    status_code: int = 200,
    json_data: object = None,
    headers: dict[str, str] | None = None,
    links: dict[str, dict[str, str]] | None = None,
) -> MagicMock:
    response = MagicMock()
    response.status_code = status_code
    response.ok = 200 <= status_code < 300
    response.headers = headers or {
        "X-RateLimit-Limit": "60",
        "X-RateLimit-Remaining": "58",
        "X-RateLimit-Reset": "1735689600",
    }
    response.links = links or {}
    response.json.return_value = json_data
    return response


class ValidateUsernameTests(unittest.TestCase):
    def test_valid_usernames(self) -> None:
        self.assertEqual(validate_username("torvalds"), "torvalds")
        self.assertEqual(validate_username("  octo-cat  "), "octo-cat")
        self.assertEqual(validate_username("a"), "a")
        self.assertEqual(validate_username("a" * 39), "a" * 39)

    def test_invalid_usernames(self) -> None:
        for bad in ["", "   ", "-leading", "trailing-", "double--hyphen", "has space", "bad/slash", "a" * 40, "user_name"]:
            with self.subTest(username=bad):
                with self.assertRaises(InvalidUsernameError):
                    validate_username(bad)


class AnalyzeProfileTests(unittest.TestCase):
    def test_paginates_and_aggregates_stats(self) -> None:
        profile_payload = {
            "login": "sampledev",
            "name": "Sample Dev",
            "avatar_url": "https://avatars.githubusercontent.com/u/1?v=4",
            "bio": "Builds useful tools.",
            "html_url": "https://github.com/sampledev",
            "location": "Remote",
            "company": "Open Source",
            "blog": "https://sample.dev",
            "followers": 120,
            "following": 15,
            "public_repos": 3,
            "created_at": "2020-01-10T00:00:00Z",
        }
        page1_repos = [
            {
                "name": "alpha",
                "full_name": "sampledev/alpha",
                "description": "Python API",
                "html_url": "https://github.com/sampledev/alpha",
                "language": "Python",
                "stargazers_count": 50,
                "forks_count": 10,
                "updated_at": "2026-10-01T00:00:00Z",
                "fork": False,
                "topics": ["fastapi", "python"],
            },
            {
                "name": "beta",
                "full_name": "sampledev/beta",
                "description": "Frontend app",
                "html_url": "https://github.com/sampledev/beta",
                "language": "TypeScript",
                "stargazers_count": 120,
                "forks_count": 5,
                "updated_at": "2026-12-01T00:00:00Z",
                "fork": False,
                "topics": [],
            },
        ]
        page2_repos = [
            {
                "name": "gamma",
                "full_name": "sampledev/gamma",
                "description": None,
                "html_url": "https://github.com/sampledev/gamma",
                "language": "Python",
                "stargazers_count": 30,
                "forks_count": 25,
                "updated_at": "2026-08-01T00:00:00Z",
                "fork": True,
                "topics": [],
            },
            {
                "name": "notes",
                "full_name": "sampledev/notes",
                "description": "Markdown notes",
                "html_url": "https://github.com/sampledev/notes",
                "language": None,
                "stargazers_count": 0,
                "forks_count": 0,
                "updated_at": "2026-07-01T00:00:00Z",
                "fork": False,
                "topics": [],
            },
        ]

        session = MagicMock(spec=requests.Session)
        session.get.side_effect = [
            make_mock_response(json_data=profile_payload),
            make_mock_response(
                json_data=page1_repos,
                links={"next": {"url": "https://api.github.com/users/sampledev/repos?page=2"}},
            ),
            make_mock_response(json_data=page2_repos, links={}),
        ]

        result = analyze_github_profile("sampledev", session=session)

        self.assertEqual(session.get.call_count, 3)
        self.assertEqual(result.profile.login, "sampledev")
        self.assertEqual(result.stats.total_stars, 200)
        self.assertEqual(result.stats.total_forks, 40)
        self.assertEqual(result.stats.repos_analyzed, 4)
        self.assertEqual(result.stats.repos_with_language, 3)
        self.assertEqual(result.stats.repos_without_language, 1)
        self.assertEqual(result.stats.forked_repos, 1)
        self.assertFalse(result.stats.is_truncated)

        self.assertEqual(result.languages[0].name, "Python")
        self.assertEqual(result.languages[0].count, 2)
        self.assertEqual(result.languages[0].percentage, 66.7)
        self.assertEqual(result.languages[1].name, "TypeScript")
        self.assertEqual(result.languages[1].count, 1)

        self.assertEqual(result.top_repositories[0].name, "beta")
        self.assertEqual(result.top_by_forks[0].name, "gamma")
        self.assertEqual(result.recently_updated[0].name, "beta")

    def test_truncation_flag_when_max_pages_reached(self) -> None:
        profile_payload = {
            "login": "hugeorg",
            "avatar_url": "https://avatars.githubusercontent.com/u/2?v=4",
            "html_url": "https://github.com/hugeorg",
            "public_repos": 250,
        }
        session = MagicMock(spec=requests.Session)
        session.get.side_effect = [
            make_mock_response(json_data=profile_payload),
            make_mock_response(
                json_data=[
                    {
                        "name": "repo1",
                        "full_name": "hugeorg/repo1",
                        "html_url": "https://github.com/hugeorg/repo1",
                        "stargazers_count": 5,
                        "forks_count": 1,
                    }
                ],
                links={"next": {"url": "https://api.github.com/users/hugeorg/repos?page=2"}},
            ),
        ]

        result = analyze_github_profile("hugeorg", session=session, max_pages=1)
        self.assertTrue(result.stats.is_truncated)
        self.assertEqual(result.stats.repos_analyzed, 1)

    def test_skips_repo_call_when_zero_public_repos(self) -> None:
        profile_payload = {
            "login": "newuser",
            "avatar_url": "https://avatars.githubusercontent.com/u/3?v=4",
            "html_url": "https://github.com/newuser",
            "public_repos": 0,
        }
        session = MagicMock(spec=requests.Session)
        session.get.return_value = make_mock_response(json_data=profile_payload)

        result = analyze_github_profile("newuser", session=session)
        self.assertEqual(session.get.call_count, 1)
        self.assertEqual(result.stats.total_stars, 0)
        self.assertEqual(result.languages, [])
        self.assertEqual(result.top_repositories, [])

    def test_handles_404_not_found(self) -> None:
        session = MagicMock(spec=requests.Session)
        session.get.return_value = make_mock_response(status_code=404, json_data={"message": "Not Found"})
        with self.assertRaises(UserNotFoundError):
            analyze_github_profile("definitely-not-a-real-user-12345", session=session)

    def test_handles_403_rate_limit(self) -> None:
        session = MagicMock(spec=requests.Session)
        session.get.return_value = make_mock_response(
            status_code=403,
            headers={
                "X-RateLimit-Limit": "60",
                "X-RateLimit-Remaining": "0",
                "X-RateLimit-Reset": "1735689600",
            },
            json_data={"message": "API rate limit exceeded"},
        )
        with self.assertRaises(RateLimitError) as ctx:
            analyze_github_profile("octocat", session=session)
        self.assertIsNotNone(ctx.exception.reset_at)

    def test_handles_429_rate_limit(self) -> None:
        session = MagicMock(spec=requests.Session)
        session.get.return_value = make_mock_response(status_code=429, json_data={"message": "Too many requests"})
        with self.assertRaises(RateLimitError):
            analyze_github_profile("octocat", session=session)

    def test_handles_timeout_and_network_errors(self) -> None:
        session = MagicMock(spec=requests.Session)
        session.get.side_effect = requests.Timeout("timed out")
        with self.assertRaises(GitHubTimeoutError):
            analyze_github_profile("octocat", session=session)

        session.get.side_effect = requests.ConnectionError("offline")
        with self.assertRaises(GitHubNetworkError):
            analyze_github_profile("octocat", session=session)

    def test_refuses_unexpected_pagination_host(self) -> None:
        profile_payload = {
            "login": "octocat",
            "avatar_url": "https://avatars.githubusercontent.com/u/583231?v=4",
            "html_url": "https://github.com/octocat",
            "public_repos": 2,
        }
        session = MagicMock(spec=requests.Session)
        session.get.side_effect = [
            make_mock_response(json_data=profile_payload),
            make_mock_response(
                json_data=[],
                links={"next": {"url": "https://evil.example.com/repos?page=2"}},
            ),
        ]
        with self.assertRaises(GitHubUpstreamError):
            analyze_github_profile("octocat", session=session)


if __name__ == "__main__":
    unittest.main()

