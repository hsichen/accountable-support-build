"""The support team, and the customers who raise tickets."""

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import select

from support.database import Database
from support.schema import contacts, organizations, team_members

router = APIRouter(prefix="/api")


class TeamMember(BaseModel):
    id: int
    name: str


class Contact(BaseModel):
    id: int
    name: str
    job_title: str
    email: str


class Organization(BaseModel):
    id: int
    name: str
    industry: str
    contacts: list[Contact]


@router.get("/team")
def list_team(db: Database) -> list[TeamMember]:
    rows = db.execute(select(team_members).order_by(team_members.c.name)).mappings()
    return [TeamMember.model_validate(dict(row)) for row in rows]


@router.get("/organizations")
def list_organizations(db: Database) -> list[Organization]:
    """The customer organizations, each with its contacts."""
    by_organization: dict[int, list[Contact]] = {}
    for row in db.execute(select(contacts).order_by(contacts.c.name)).mappings():
        contact = Contact.model_validate(dict(row))
        by_organization.setdefault(row["organization_id"], []).append(contact)
    rows = db.execute(select(organizations).order_by(organizations.c.name)).mappings()
    return [
        Organization(
            id=row["id"],
            name=row["name"],
            industry=row["industry"],
            contacts=by_organization.get(row["id"], []),
        )
        for row in rows
    ]
