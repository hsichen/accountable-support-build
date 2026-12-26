from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from support.main import create_app

ARTICLE = {
    "title": "Replace a label printer roll",
    "category": "Printers",
    "body": "Use 80 mm rolls.\n\n1. Open the lid.\n2. Drop the roll in.",
}


def find(client: TestClient, **params: str) -> list[dict[str, Any]]:
    response = client.get("/api/articles", params=params)
    assert response.status_code == 200, response.text
    articles: list[dict[str, Any]] = response.json()["articles"]
    return articles


def add(client: TestClient, **values: str) -> dict[str, Any]:
    response = client.post("/api/articles", json=ARTICLE | values)
    assert response.status_code == 201, response.text
    article: dict[str, Any] = response.json()
    return article


def a_ticket(client: TestClient) -> dict[str, Any]:
    """A ticket with no articles linked."""
    contact = client.get("/api/organizations").json()[0]["contacts"][0]
    new = {"subject": "Labels are blank", "message": "Since today.", "contact_id": contact["id"]}
    ticket: dict[str, Any] = client.post("/api/tickets", json=new).json()
    return ticket


def test_lists_the_sample_articles_by_title(client: TestClient) -> None:
    articles = find(client)
    assert len(articles) == 15
    titles = [a["title"].casefold() for a in articles]
    assert titles == sorted(titles)
    assert sum(a["ticket_count"] for a in articles) > 40
    assert all(a["summary"] and "\n\n" not in a["summary"] for a in articles)


def test_search_covers_title_category_and_body(client: TestClient) -> None:
    article = add(client, title="Café printer rolls")
    for search in ("cafe", "PRINTERS", "80 mm", "  lid   café "):
        assert article["id"] in [a["id"] for a in find(client, search=search)], search
    assert find(client, search="cafe unicorn") == []


def test_search_puts_matching_titles_first(client: TestClient) -> None:
    add(client, title="A first article", body="This one only mentions a zebra.")
    add(client, title="Zebra printers", body="All about them.")
    assert [a["title"] for a in find(client, search="zebra")] == [
        "Zebra printers",
        "A first article",
    ]


@pytest.mark.parametrize("search", ["%", "_", "' OR 1=1 --", "\\"])
def test_search_takes_symbols_literally(client: TestClient, search: str) -> None:
    assert len(find(client, search=search)) < 15


def test_category_filter_and_counts(client: TestClient) -> None:
    params = {"search": "wi-fi"}
    categories = client.get("/api/articles", params=params).json()["categories"]
    assert [c["name"] for c in categories] == [
        "Accounts and plans", "Bookings", "Networks", "Online ordering", "Patient portal",
    ]
    for category in categories:
        found = find(client, category=category["name"], **params)
        assert len(found) == category["count"]
        assert all(a["category"] == category["name"] for a in found)
    narrowed = client.get("/api/articles", params=params | {"category": "Networks"}).json()
    assert narrowed["categories"] == categories


def test_a_new_article_is_kept_after_a_restart(client: TestClient, database_file: Path) -> None:
    article = add(client, title="  Replace a roll  ")
    assert article["title"] == "Replace a roll"
    assert article["body"] == ARTICLE["body"]
    assert article["tickets"] == []
    with TestClient(create_app(database_file)) as restarted:
        assert restarted.get(f"/api/articles/{article['id']}").json() == article


def test_editing_an_article(client: TestClient) -> None:
    article = add(client)
    other = find(client)[0]
    changes = {"title": "Change the roll", "category": "Hardware", "body": "Ask us."}
    edited = client.put(f"/api/articles/{article['id']}", json=changes).json()
    assert changes.items() <= edited.items()
    assert edited["created_at"] == article["created_at"]
    assert edited["updated_at"] > article["updated_at"]
    assert client.get(f"/api/articles/{article['id']}").json() == edited
    assert other in find(client)


def test_a_category_keeps_one_spelling(client: TestClient) -> None:
    assert add(client, category="networks")["category"] == "Networks"
    alone = add(client, category="printers")
    renamed = client.put(f"/api/articles/{alone['id']}", json=ARTICLE).json()
    assert renamed["category"] == "Printers"


@pytest.mark.parametrize("field", ["title", "category", "body"])
def test_blank_fields_are_refused(client: TestClient, field: str) -> None:
    article = add(client)
    blank = ARTICLE | {field: "   "}
    assert client.post("/api/articles", json=blank).status_code == 422
    assert client.put(f"/api/articles/{article['id']}", json=blank).status_code == 422


def test_linking_shows_on_the_ticket_and_the_article(client: TestClient) -> None:
    ticket, first, second = a_ticket(client), add(client), add(client, title="Clean the head")
    links = f"/api/tickets/{ticket['id']}/articles"
    assert client.get(links).json() == []

    client.put(f"{links}/{first['id']}")
    client.put(f"{links}/{second['id']}")
    linked = client.put(f"{links}/{first['id']}")  # Linking twice changes nothing
    assert linked.status_code == 200
    assert [a["id"] for a in linked.json()] == [first["id"], second["id"]]
    assert client.get(links).json() == linked.json()
    assert client.get(f"/api/articles/{first['id']}").json()["tickets"] == [ticket]
    assert linked.json()[0]["ticket_count"] == 1

    assert [a["id"] for a in client.delete(f"{links}/{first['id']}").json()] == [second["id"]]
    assert client.get(f"/api/articles/{first['id']}").json()["tickets"] == []


def test_an_articles_tickets_have_the_latest_link_first(client: TestClient) -> None:
    article, older, newer = add(client), a_ticket(client), a_ticket(client)
    for ticket in (newer, older):
        client.put(f"/api/tickets/{ticket['id']}/articles/{article['id']}")
    tickets = client.get(f"/api/articles/{article['id']}").json()["tickets"]
    assert [t["id"] for t in tickets] == [older["id"], newer["id"]]


def test_what_does_not_exist_is_not_found(client: TestClient) -> None:
    ticket, article = a_ticket(client)["id"], add(client)["id"]
    assert client.get("/api/articles/9999").status_code == 404
    assert client.put("/api/articles/9999", json=ARTICLE).status_code == 404
    assert client.get("/api/tickets/9/articles").status_code == 404
    assert client.put(f"/api/tickets/9/articles/{article}").status_code == 404
    assert client.put(f"/api/tickets/{ticket}/articles/9999").status_code == 404
    assert client.delete(f"/api/tickets/9/articles/{article}").status_code == 404
