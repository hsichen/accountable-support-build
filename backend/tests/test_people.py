from fastapi.testclient import TestClient


def test_team_has_four_members(client: TestClient) -> None:
    assert len(client.get("/api/team").json()) == 4


def test_organizations_come_with_their_contacts(client: TestClient) -> None:
    organizations = client.get("/api/organizations").json()
    assert len(organizations) == 24
    assert [o["name"] for o in organizations] == sorted(o["name"] for o in organizations)
    harbor = next(o for o in organizations if o["name"] == "Harbor & Pine")
    assert harbor["industry"] == "Hospitality"
    assert {"name": "Sam Carter", "job_title": "Owner"}.items() <= {
        k: v for c in harbor["contacts"] if c["name"] == "Sam Carter" for k, v in c.items()
    }.items()
