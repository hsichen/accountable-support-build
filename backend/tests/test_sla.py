from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert

from support.database import open_database
from support.schema import Status, tickets

AddTicket = Callable[..., int]


@pytest.fixture
def add_ticket(client: TestClient, database_file: Path) -> AddTicket:
    """Add a ticket created some hours ago, answered and solved some hours after that."""
    engine = open_database(database_file)

    def add(priority: str, age: float, answered: float | None = None,
            solved: float | None = None) -> int:
        created = datetime.now(UTC) - timedelta(hours=age)

        def after(hours: float | None) -> datetime | None:
            return None if hours is None else created + timedelta(hours=hours)

        with engine.begin() as db:
            ticket_id: int = db.execute(
                insert(tickets)
                .values(
                    subject="SLA test",
                    contact_id=1,
                    priority=priority,
                    status=Status.OPEN if solved is None else Status.SOLVED,
                    created_at=created,
                    first_answered_at=after(answered),
                    solved_at=after(solved),
                )
                .returning(tickets.c.id)
            ).scalar_one()
        return ticket_id

    return add


def find(client: TestClient, **params: Any) -> list[dict[str, Any]]:
    response = client.get("/api/tickets", params=params)
    assert response.status_code == 200, response.text
    found: list[dict[str, Any]] = response.json()["tickets"]
    return found


def missed_a_target(ticket: dict[str, Any], now: datetime) -> bool:
    def time(value: str | None) -> datetime | None:
        return None if value is None else datetime.fromisoformat(value)

    solved = time(ticket["solved_at"])
    answered = time(ticket["first_answered_at"]) or solved
    return (answered or now) > datetime.fromisoformat(ticket["reply_due_at"]) or (
        solved or now
    ) > datetime.fromisoformat(ticket["solve_due_at"])


@pytest.mark.parametrize(
    ("priority", "reply", "solve"),
    [
        ("Urgent", timedelta(hours=1), timedelta(hours=4)),
        ("High", timedelta(hours=4), timedelta(days=1)),
        ("Normal", timedelta(hours=8), timedelta(days=3)),
        ("Low", timedelta(days=1), timedelta(weeks=1)),
    ],
)
def test_targets_and_breaches_for_each_priority(
    client: TestClient, add_ticket: AddTicket, priority: str, reply: timedelta, solve: timedelta
) -> None:
    reply_hours, solve_hours = reply / timedelta(hours=1), solve / timedelta(hours=1)
    minute = 1 / 60
    on_time = [
        add_ticket(priority, reply_hours - minute),
        add_ticket(priority, solve_hours - minute, answered=reply_hours),
        add_ticket(priority, 1000, answered=reply_hours, solved=solve_hours),
        add_ticket(priority, 1000, solved=reply_hours),
    ]
    late = [
        add_ticket(priority, reply_hours + minute),
        add_ticket(priority, solve_hours + minute, answered=reply_hours),
        add_ticket(priority, solve_hours - minute, answered=reply_hours + minute),
        add_ticket(priority, 1000, answered=reply_hours, solved=solve_hours + minute),
        add_ticket(priority, 1000, solved=reply_hours + minute),
    ]
    added = {t["id"]: t for t in find(client, search="SLA test")}
    assert set(added) == {*on_time, *late}
    for ticket in added.values():
        created = datetime.fromisoformat(ticket["created_at"])
        assert datetime.fromisoformat(ticket["reply_due_at"]) - created == reply
        assert datetime.fromisoformat(ticket["solve_due_at"]) - created == solve
    assert {t["id"] for t in find(client, search="SLA test", breached=True)} == set(late)


def test_breached_filter_on_the_sample_data(client: TestClient) -> None:
    now = datetime.now(UTC)
    everything = find(client)
    expected = {t["id"] for t in everything if missed_a_target(t, now)}
    assert 10 < len(expected) < len(everything) / 2
    assert {t["id"] for t in find(client, breached=True)} == expected
    assert find(client, breached=False) == everything


def test_breached_filter_combines_and_is_counted(client: TestClient) -> None:
    params = {"breached": "true", "priority": "High"}
    result = client.get("/api/tickets", params=params).json()
    assert result["tickets"]
    assert {t["priority"] for t in result["tickets"]} == {"High"}
    assert sum(result["status_counts"].values()) == len(result["tickets"])


@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_sorting_by_the_next_target(client: TestClient, direction: str) -> None:
    found = find(client, sort="due", direction=direction)
    running = [t for t in found if t["solved_at"] is None]
    # Solved tickets have nothing due, so they come last either way
    assert found[: len(running)] == running
    due = [t["solve_due_at"] if t["first_answered_at"] else t["reply_due_at"] for t in running]
    assert due == sorted(due, reverse=direction == "desc")
