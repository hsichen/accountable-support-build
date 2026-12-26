from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, func, insert, select

from support.dashboard import WEEKS, week_of
from support.database import open_database
from support.schema import (
    Priority,
    Status,
    ratings,
    ticket_articles,
    ticket_entries,
    tickets,
)

NOW = datetime.now(UTC)


def load(client: TestClient) -> dict[str, Any]:
    response = client.get("/api/dashboard")
    assert response.status_code == 200, response.text
    dashboard: dict[str, Any] = response.json()
    return dashboard


@pytest.fixture
def empty(client: TestClient, database_file: Path) -> TestClient:
    """The API with customers and a team, but no tickets."""
    engine = open_database(database_file)
    with engine.begin() as db:
        for table in (ratings, ticket_articles, ticket_entries, tickets):
            db.execute(delete(table))
    engine.dispose()
    return client


def add(
    database_file: Path, priority: Priority, created: datetime,
    reply: float | None = None, solve: float | None = None, score: int | None = None,
    assignee_id: int | None = 1,
) -> None:
    """Add a ticket that was answered and solved this many hours after it was created."""
    engine = open_database(database_file)
    with engine.begin() as db:
        solved_at = None if solve is None else created + timedelta(hours=solve)
        ticket_id = db.execute(
            insert(tickets).values(
                subject="Test", contact_id=1, priority=priority, assignee_id=assignee_id,
                status=Status.OPEN if solve is None else Status.SOLVED, created_at=created,
                first_answered_at=None if reply is None else created + timedelta(hours=reply),
                solved_at=solved_at,
            ).returning(tickets.c.id)
        ).scalar_one()
        if score is not None:
            db.execute(insert(ratings).values(
                ticket_id=ticket_id, score=score, created_at=solved_at
            ))
    engine.dispose()


def test_matches_the_sample_data(client: TestClient, database_file: Path) -> None:
    dashboard = load(client)
    summary, weeks = dashboard["summary"], dashboard["weeks"]
    engine = open_database(database_file)
    with engine.begin() as db:
        total = db.scalar(select(func.count()).select_from(tickets))
        solved = db.scalar(select(func.count()).where(tickets.c.status == Status.SOLVED))
        rated, score = db.execute(select(func.count(), func.avg(ratings.c.score))).one()
    engine.dispose()

    assert total and solved is not None
    assert summary["tickets"] == sum(w["created"] for w in weeks) == total
    assert sum(w["solved"] for w in weeks) == solved
    assert summary["unsolved"] == total - solved
    assert summary["ratings"] == sum(w["ratings"] for w in weeks) == rated
    assert summary["average_score"] == pytest.approx(score)
    assert sum(p["answered"] for p in dashboard["priorities"]) == summary["answered"]
    assert sum(p["solved"] for p in dashboard["priorities"]) == solved
    # Every chart has something to show
    assert summary["breached"] > 10
    assert all(p["median_solve_hours"] for p in dashboard["priorities"])


def test_weeks_run_from_monday_to_this_week(empty: TestClient) -> None:
    starts = [datetime.fromisoformat(w["start"]).date() for w in load(empty)["weeks"]]
    assert len(starts) == WEEKS
    assert starts[-1] == week_of(datetime.now(UTC))
    assert all(start.weekday() == 0 for start in starts)
    assert {b - a for a, b in zip(starts, starts[1:])} == {timedelta(weeks=1)}


def test_no_tickets(empty: TestClient) -> None:
    dashboard = load(empty)
    assert dashboard["summary"] == {
        "unsolved": 0, "unassigned": 0, "tickets": 0, "breached": 0,
        "median_reply_hours": None, "answered": 0, "average_score": None, "ratings": 0,
    }
    assert all(w["created"] == 0 and w["average_score"] is None for w in dashboard["weeks"])
    assert [p["priority"] for p in dashboard["priorities"]] == ["Urgent", "High", "Normal", "Low"]
    assert all(p["median_reply_hours"] is None for p in dashboard["priorities"])


def test_medians_are_by_priority(empty: TestClient, database_file: Path) -> None:
    created = NOW - timedelta(days=20)
    for reply, solve in ((1, 10), (2, 20), (9, 90)):
        add(database_file, Priority.HIGH, created, reply, solve)
    add(database_file, Priority.LOW, created, reply=6)
    dashboard = load(empty)
    times = {p["priority"]: p for p in dashboard["priorities"]}
    assert times["High"] == {
        "priority": "High",
        "reply_target_hours": 4, "median_reply_hours": 2, "answered": 3,
        "solve_target_hours": 24, "median_solve_hours": 20, "solved": 3,
    }
    assert times["Low"]["median_reply_hours"] == 6
    assert times["Low"]["median_solve_hours"] is None
    assert dashboard["summary"]["median_reply_hours"] == 4


def test_breaches(empty: TestClient, database_file: Path) -> None:
    long_ago = NOW - timedelta(days=20)
    add(database_file, Priority.URGENT, long_ago, reply=1, solve=4)  # Exactly on both targets
    add(database_file, Priority.URGENT, long_ago, reply=1.1, solve=3)  # Late reply
    add(database_file, Priority.URGENT, long_ago, reply=2, solve=5)  # Late for both
    add(database_file, Priority.NORMAL, long_ago, reply=2)  # Answered, but still not solved
    add(database_file, Priority.URGENT, long_ago, solve=0.5)  # Solved in time without a reply
    add(database_file, Priority.HIGH, NOW - timedelta(hours=5))  # Still waiting for a reply
    add(database_file, Priority.HIGH, NOW - timedelta(hours=3))  # Has an hour left to reply
    dashboard = load(empty)
    assert dashboard["summary"]["breached"] == 4
    assert sum(w["reply_breaches"] for w in dashboard["weeks"]) == 3
    assert sum(w["solve_breaches"] for w in dashboard["weeks"]) == 2
    week = next(w for w in dashboard["weeks"] if w["start"] == week_of(long_ago).isoformat())
    assert (week["created"], week["reply_breaches"], week["solve_breaches"]) == (5, 2, 2)


def test_each_event_counts_in_the_week_it_happened(empty: TestClient, database_file: Path) -> None:
    created = NOW - timedelta(days=21)
    add(database_file, Priority.LOW, created, reply=1, solve=7 * 24, score=2)
    add(database_file, Priority.LOW, created, reply=1, solve=7 * 24, score=5)
    weeks = {w["start"]: w for w in load(empty)["weeks"]}
    first = weeks[week_of(created).isoformat()]
    second = weeks[week_of(created + timedelta(days=7)).isoformat()]
    assert (first["created"], first["solved"], first["ratings"]) == (2, 0, 0)
    assert (second["created"], second["solved"], second["ratings"]) == (0, 2, 2)
    assert second["average_score"] == 3.5


def test_old_tickets_only_count_while_unsolved(empty: TestClient, database_file: Path) -> None:
    old = NOW - timedelta(weeks=WEEKS + 2)
    add(database_file, Priority.LOW, old, reply=1, solve=2, score=1)
    add(database_file, Priority.LOW, old, assignee_id=None)
    summary = load(empty)["summary"]
    assert (summary["unsolved"], summary["unassigned"]) == (1, 1)
    assert (summary["tickets"], summary["breached"], summary["ratings"]) == (0, 0, 0)
