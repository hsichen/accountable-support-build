from typing import Any

import pytest
from fastapi.testclient import TestClient


def find(client: TestClient, **params: Any) -> list[dict[str, Any]]:
    tickets: list[dict[str, Any]] = client.get("/api/tickets", params=params).json()["tickets"]
    return tickets


def unrated(client: TestClient) -> int:
    return next(int(t["id"]) for t in find(client, status="Solved") if t["rating"] is None)


def test_a_rating_shows_on_the_page_and_in_the_list(client: TestClient) -> None:
    ticket_id = unrated(client)
    page = client.get(f"/api/satisfaction/{ticket_id}").json()
    assert page["is_solved"] is True
    assert page["rating"] is None

    body = {"score": 4, "comment": "  Quick and clear.  "}
    response = client.put(f"/api/satisfaction/{ticket_id}", json=body)
    assert response.status_code == 200, response.text
    rating = response.json()["rating"]
    assert (rating["score"], rating["comment"]) == (4, "Quick and clear.")
    assert client.get(f"/api/satisfaction/{ticket_id}").json()["rating"] == rating
    assert next(t for t in find(client) if t["id"] == ticket_id)["rating"] == rating


def test_rating_again_replaces_the_first(client: TestClient) -> None:
    ticket_id = unrated(client)
    client.put(f"/api/satisfaction/{ticket_id}", json={"score": 2, "comment": "Slow."})
    again = client.put(f"/api/satisfaction/{ticket_id}", json={"score": 5, "comment": "  "})
    assert again.json()["rating"]["score"] == 5
    assert again.json()["rating"]["comment"] is None


def test_only_solved_tickets_can_be_rated(client: TestClient) -> None:
    ticket_id = find(client, status="Open")[0]["id"]
    assert client.get(f"/api/satisfaction/{ticket_id}").json()["is_solved"] is False
    assert client.put(f"/api/satisfaction/{ticket_id}", json={"score": 5}).status_code == 409
    assert client.get(f"/api/satisfaction/{ticket_id}").json()["rating"] is None


def test_unknown_tickets_are_not_found(client: TestClient) -> None:
    assert client.get("/api/satisfaction/1").status_code == 404
    assert client.put("/api/satisfaction/1", json={"score": 5}).status_code == 404


@pytest.mark.parametrize(
    "body", [{}, {"score": 0}, {"score": 6}, {"score": 3, "comment": "x" * 2001}]
)
def test_invalid_ratings_are_refused(client: TestClient, body: dict[str, Any]) -> None:
    ticket_id = unrated(client)
    assert client.put(f"/api/satisfaction/{ticket_id}", json=body).status_code == 422
    assert client.get(f"/api/satisfaction/{ticket_id}").json()["rating"] is None


@pytest.mark.parametrize("direction", ["asc", "desc"])
def test_the_list_sorts_by_rating_with_unrated_last(client: TestClient, direction: str) -> None:
    scores = [
        t["rating"] and t["rating"]["score"]
        for t in find(client, sort="rating", direction=direction)
    ]
    rated = [score for score in scores if score]
    assert rated
    assert scores[: len(rated)] == rated
    assert rated == sorted(rated, reverse=direction == "desc")
