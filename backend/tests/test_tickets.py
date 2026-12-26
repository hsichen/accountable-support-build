from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from support.database import open_database, reset_database
from support.main import create_app
from support.schema import ticket_entries


def find(client: TestClient, **params: Any) -> list[dict[str, Any]]:
    response = client.get("/api/tickets", params=params)
    assert response.status_code == 200, response.text
    tickets: list[dict[str, Any]] = response.json()["tickets"]
    return tickets


def organization_id(client: TestClient, name: str) -> int:
    organizations = client.get("/api/organizations").json()
    return next(int(o["id"]) for o in organizations if o["name"] == name)


def contact_id(client: TestClient, name: str) -> int:
    organizations = client.get("/api/organizations").json()
    return next(int(c["id"]) for o in organizations for c in o["contacts"] if c["name"] == name)


def add(client: TestClient, **values: Any) -> dict[str, Any]:
    body = {
        "subject": "The till won't open",
        "message": "It has been stuck since lunch.",
        "contact_id": contact_id(client, "Tomás Reyes"),
    }
    response = client.post("/api/tickets", json=body | values)
    assert response.status_code == 201, response.text
    ticket: dict[str, Any] = response.json()
    return ticket


def test_newest_first_by_default(client: TestClient) -> None:
    created = [t["created_at"] for t in find(client)]
    assert len(created) > 100
    assert created == sorted(created, reverse=True)
    assert created[0].endswith("Z")


def test_search_covers_subjects_contacts_and_organizations(client: TestClient) -> None:
    ticket = add(client)
    for search in ("TILL", "tomas", "TOMÁS", "tallgrass", "  till   reyes "):
        assert ticket["id"] in [t["id"] for t in find(client, search=search)], search
    assert find(client, search="till kestrel") == []


@pytest.mark.parametrize("search", ["%", "_", "' OR 1=1 --", "\\"])
def test_search_takes_symbols_literally(client: TestClient, search: str) -> None:
    assert all(search in t["subject"] for t in find(client, search=search))


def test_filters_combine(client: TestClient) -> None:
    team = client.get("/api/team").json()
    organization = organization_id(client, "Tallgrass Foods")
    ticket = add(client, priority="High", assignee_id=team[0]["id"])
    found = find(client, status="New", priority="High", organization_id=organization,
                 assignee_id=team[0]["id"])
    assert ticket["id"] in [t["id"] for t in found]
    for t in found:
        assert (t["status"], t["priority"]) == ("New", "High")
        assert t["organization"]["id"] == organization
        assert t["assignee"]["id"] == team[0]["id"]


def test_filter_to_unassigned(client: TestClient) -> None:
    found = find(client, assignee_id="none")
    assert found
    assert all(t["assignee"] is None for t in found)


def test_status_counts_ignore_only_the_status_filter(client: TestClient) -> None:
    params = {"priority": "High"}
    counts = client.get("/api/tickets", params=params).json()["status_counts"]
    assert list(counts) == ["New", "Open", "Waiting on customer", "Solved"]
    for status, count in counts.items():
        assert len(find(client, status=status, **params)) == count
    narrowed = client.get("/api/tickets", params=params | {"status": "New"}).json()
    assert narrowed["status_counts"] == counts


@pytest.mark.parametrize(
    ("sort", "key"),
    [
        ("number", lambda t: t["id"]),
        ("subject", lambda t: t["subject"].casefold()),
        ("customer", lambda t: t["organization"]["name"].casefold()),
        ("status", lambda t: ["New", "Open", "Waiting on customer", "Solved"].index(t["status"])),
        ("priority", lambda t: ["Low", "Normal", "High", "Urgent"].index(t["priority"])),
        ("created", lambda t: t["created_at"]),
    ],
)
def test_sorting(client: TestClient, sort: str, key: Any) -> None:
    up = [key(t) for t in find(client, sort=sort, direction="asc")]
    down = [key(t) for t in find(client, sort=sort, direction="desc")]
    assert up == sorted(up)
    assert down == sorted(up, reverse=True)


@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_unassigned_tickets_sort_last(client: TestClient, direction: str) -> None:
    names = [t["assignee"] and t["assignee"]["name"] for t in
             find(client, sort="assignee", direction=direction)]
    assigned = [n for n in names if n]
    assert names[: len(assigned)] == assigned
    assert assigned == sorted(assigned, reverse=direction == "desc")


def test_new_ticket(client: TestClient, database_file: Path) -> None:
    highest = max(t["id"] for t in find(client))
    ticket = add(client, subject="  The till won't open  ")
    assert ticket["id"] == highest + 1
    assert ticket["subject"] == "The till won't open"
    assert ticket["contact"]["name"] == "Tomás Reyes"
    assert ticket["organization"]["name"] == "Tallgrass Foods"
    assert (ticket["status"], ticket["priority"]) == ("New", "Normal")
    assert ticket["assignee"] is ticket["first_answered_at"] is ticket["solved_at"] is None

    engine = open_database(database_file)
    with engine.connect() as db:
        entries = db.execute(
            select(ticket_entries).where(ticket_entries.c.ticket_id == ticket["id"])
        ).all()
    engine.dispose()
    assert [(e.kind, e.body) for e in entries] == [("customer", "It has been stuck since lunch.")]


@pytest.mark.parametrize(
    "values",
    [
        {"subject": "   "},
        {"subject": "x" * 201},
        {"message": ""},
        {"contact_id": 9999},
        {"assignee_id": 9999},
        {"priority": "Critical"},
    ],
)
def test_invalid_tickets_are_refused(client: TestClient, values: dict[str, Any]) -> None:
    before = len(find(client))
    body = {"subject": "Hello", "message": "Hello", "contact_id": 1} | values
    assert client.post("/api/tickets", json=body).status_code == 422
    assert len(find(client)) == before


def test_tickets_survive_a_restart_until_a_reset(client: TestClient, database_file: Path) -> None:
    ticket = add(client)
    with TestClient(create_app(database_file)) as restarted:
        assert find(restarted)[0] == ticket

        engine = open_database(database_file)
        reset_database(engine)
        engine.dispose()
        after = find(restarted)
        assert "The till won't open" not in [t["subject"] for t in after]
        assert len(after) > 100
