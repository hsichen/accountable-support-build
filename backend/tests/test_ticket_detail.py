from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from support.main import create_app

Detail = dict[str, Any]


def get(client: TestClient, ticket_id: int) -> Detail:
    response = client.get(f"/api/tickets/{ticket_id}")
    assert response.status_code == 200, response.text
    detail: Detail = response.json()
    return detail


def add_entry(client: TestClient, ticket_id: int, kind: str, body: str = "Hello") -> Detail:
    response = client.post(f"/api/tickets/{ticket_id}/entries", json={"kind": kind, "body": body})
    assert response.status_code == 201, response.text
    detail: Detail = response.json()
    return detail


def change(client: TestClient, ticket_id: int, **changes: Any) -> Detail:
    response = client.patch(f"/api/tickets/{ticket_id}", json=changes)
    assert response.status_code == 200, response.text
    detail: Detail = response.json()
    return detail


def changes_in(detail: Detail) -> list[tuple[str, str | None, str | None]]:
    return [
        (e["field"], e["old_value"], e["new_value"])
        for e in detail["entries"]
        if e["kind"] == "change"
    ]


@pytest.fixture
def ticket_id(client: TestClient) -> int:
    """A new ticket with nobody assigned."""
    contact = client.get("/api/organizations").json()[0]["contacts"][0]
    new = {"subject": "The till won't open", "message": "Stuck.", "contact_id": contact["id"]}
    return int(client.post("/api/tickets", json=new).json()["id"])


@pytest.fixture
def team(client: TestClient) -> list[dict[str, Any]]:
    members: list[dict[str, Any]] = client.get("/api/team").json()
    return members


def test_shows_the_ticket_its_contact_and_the_conversation(client: TestClient) -> None:
    for listed in client.get("/api/tickets").json()["tickets"][:40]:
        detail = get(client, listed["id"])
        assert detail["ticket"] == listed
        assert detail["contact"]["name"] == listed["contact"]["name"]
        assert detail["contact"]["email"].endswith(".example")
        entries = detail["entries"]
        assert entries[0]["kind"] == "customer"
        assert entries[0]["created_at"] == listed["created_at"]
        times = [e["created_at"] for e in entries]
        assert times == sorted(times)


@pytest.mark.parametrize(
    ("ticket", "status"), [("99999", 404), ("0", 422), ("abc", 422), ("9" * 30, 422)]
)
def test_a_ticket_that_does_not_exist(client: TestClient, ticket: str, status: int) -> None:
    path = f"/api/tickets/{ticket}"
    assert client.get(path).status_code == status
    assert client.patch(path, json={"status": "Open"}).status_code == status
    new = {"kind": "note", "body": "Hello"}
    assert client.post(f"{path}/entries", json=new).status_code == status


def test_only_the_first_reply_sets_when_it_was_first_answered(
    client: TestClient, ticket_id: int
) -> None:
    for kind in ("note", "customer"):
        assert add_entry(client, ticket_id, kind)["ticket"]["first_answered_at"] is None
    first = add_entry(client, ticket_id, "reply")
    answered = first["ticket"]["first_answered_at"]
    assert answered == first["entries"][-1]["created_at"]
    assert add_entry(client, ticket_id, "reply")["ticket"]["first_answered_at"] == answered


def test_replies_and_notes_are_written_as_the_assignee(
    client: TestClient, ticket_id: int, team: list[dict[str, Any]]
) -> None:
    assert add_entry(client, ticket_id, "reply")["entries"][-1]["author"] is None
    change(client, ticket_id, assignee_id=team[0]["id"])
    for kind in ("reply", "note"):
        assert add_entry(client, ticket_id, kind)["entries"][-1]["author"] == team[0]
    assert add_entry(client, ticket_id, "customer")["entries"][-1]["author"] is None

    # What's already written keeps its author when the ticket moves to someone else
    moved = change(client, ticket_id, assignee_id=team[1]["id"])
    written = [e["author"] for e in moved["entries"] if e["kind"] in ("reply", "note")]
    assert written == [None, team[0], team[0]]


@pytest.mark.parametrize("entry", [
    {"kind": "reply", "body": "   "},
    {"kind": "reply", "body": "x" * 10_001},
    {"kind": "change", "body": "Hello"},
    {"kind": "reply"},
])
def test_entries_that_are_not_allowed(
    client: TestClient, ticket_id: int, entry: dict[str, str]
) -> None:
    assert client.post(f"/api/tickets/{ticket_id}/entries", json=entry).status_code == 422
    assert len(get(client, ticket_id)["entries"]) == 1


def test_every_change_is_recorded(
    client: TestClient, ticket_id: int, team: list[dict[str, Any]]
) -> None:
    change(client, ticket_id, status="Open")
    change(client, ticket_id, priority="Urgent")
    change(client, ticket_id, assignee_id=team[0]["id"])
    change(client, ticket_id, assignee_id=team[1]["id"])
    detail = change(client, ticket_id, assignee_id=None)
    assert changes_in(detail) == [
        ("status", "New", "Open"),
        ("priority", "Normal", "Urgent"),
        ("assignee", None, team[0]["name"]),
        ("assignee", team[0]["name"], team[1]["name"]),
        ("assignee", team[1]["name"], None),
    ]
    ticket = detail["ticket"]
    assert (ticket["status"], ticket["priority"], ticket["assignee"]) == ("Open", "Urgent", None)


def test_choosing_the_same_value_records_nothing(client: TestClient, ticket_id: int) -> None:
    detail = change(client, ticket_id, status="New", priority="Normal", assignee_id=None)
    assert changes_in(detail) == []


def test_solved_at_is_set_only_while_solved(client: TestClient, ticket_id: int) -> None:
    solved = change(client, ticket_id, status="Solved")
    assert solved["ticket"]["solved_at"] == solved["entries"][-1]["created_at"]
    # Another change leaves it alone
    raised = change(client, ticket_id, priority="High")
    assert raised["ticket"]["solved_at"] == solved["ticket"]["solved_at"]
    assert change(client, ticket_id, status="Open")["ticket"]["solved_at"] is None


@pytest.mark.parametrize(
    "changes", [{"status": "Closed"}, {"priority": "Huge"}, {"assignee_id": 999, "status": "Open"}]
)
def test_changes_that_are_not_allowed(
    client: TestClient, ticket_id: int, changes: dict[str, Any]
) -> None:
    before = get(client, ticket_id)
    assert client.patch(f"/api/tickets/{ticket_id}", json=changes).status_code == 422
    assert get(client, ticket_id) == before


def test_changes_are_kept_after_a_restart(
    client: TestClient, ticket_id: int, database_file: Path
) -> None:
    add_entry(client, ticket_id, "note", "Check the drawer")
    detail = change(client, ticket_id, status="Solved")
    with TestClient(create_app(database_file)) as restarted:
        assert get(restarted, ticket_id) == detail
