"""The ticket list, and adding a ticket."""

from datetime import UTC, datetime
from enum import StrEnum
from typing import Annotated, Any, Literal, Self

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, StringConstraints
from sqlalchemy import ColumnElement, Connection, RowMapping, Select, case, func, insert, or_, select

from support.database import Database, fold
from support.schema import (
    EntryKind,
    Priority,
    Status,
    contacts,
    organizations,
    ratings,
    team_members,
    ticket_entries,
    tickets,
)
from support.sla import NEXT_DUE, due_times, is_breached

router = APIRouter(prefix="/api/tickets")


class Person(BaseModel):
    id: int
    name: str


class Rating(BaseModel):
    """What the customer thought of the answer, from 1 to 5."""

    score: int
    comment: str | None
    created_at: datetime

    @classmethod
    def from_row(cls, row: RowMapping) -> Self | None:
        """The rating in a row of select_tickets, if the customer has given one."""
        if row["rating_score"] is None:
            return None
        return cls(
            score=row["rating_score"],
            comment=row["rating_comment"],
            created_at=row["rating_created_at"],
        )


class Ticket(BaseModel):
    """A ticket as it shows in the list."""

    id: int
    subject: str
    contact: Person
    organization: Person
    priority: Priority
    status: Status
    assignee: Person | None
    created_at: datetime
    first_answered_at: datetime | None
    solved_at: datetime | None
    reply_due_at: datetime
    solve_due_at: datetime
    rating: Rating | None


class TicketList(BaseModel):
    tickets: list[Ticket]
    # How many tickets have each status, with every filter applied except the status
    status_counts: dict[Status, int]


class NewTicket(BaseModel):
    subject: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
    ]
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)
    ]
    contact_id: int
    priority: Priority = Priority.NORMAL
    assignee_id: int | None = None


class SortColumn(StrEnum):
    NUMBER = "number"
    SUBJECT = "subject"
    CUSTOMER = "customer"
    STATUS = "status"
    PRIORITY = "priority"
    ASSIGNEE = "assignee"
    DUE = "due"
    CREATED = "created"
    RATING = "rating"


def rank(column: ColumnElement[str], values: type[StrEnum]) -> ColumnElement[int]:
    """Sort by the order the values are defined in, not alphabetically."""
    return case({value.value: position for position, value in enumerate(values)}, value=column)


SORT_BY: dict[SortColumn, ColumnElement[Any]] = {
    SortColumn.NUMBER: tickets.c.id,
    SortColumn.SUBJECT: func.fold(tickets.c.subject),
    SortColumn.CUSTOMER: func.fold(organizations.c.name),
    SortColumn.STATUS: rank(tickets.c.status, Status),
    SortColumn.PRIORITY: rank(tickets.c.priority, Priority),
    SortColumn.ASSIGNEE: func.fold(team_members.c.name),
    SortColumn.DUE: NEXT_DUE,
    SortColumn.CREATED: tickets.c.created_at,
    SortColumn.RATING: ratings.c.score,
}


def select_tickets() -> Select[Any]:
    return select(
        tickets,
        contacts.c.name.label("contact_name"),
        organizations.c.id.label("organization_id"),
        organizations.c.name.label("organization_name"),
        team_members.c.name.label("assignee_name"),
        ratings.c.score.label("rating_score"),
        ratings.c.comment.label("rating_comment"),
        ratings.c.created_at.label("rating_created_at"),
    ).select_from(
        tickets.join(contacts, tickets.c.contact_id == contacts.c.id)
        .join(organizations, contacts.c.organization_id == organizations.c.id)
        .outerjoin(team_members, tickets.c.assignee_id == team_members.c.id)
        .outerjoin(ratings, tickets.c.id == ratings.c.ticket_id)
    )


def to_ticket(row: RowMapping) -> Ticket:
    assignee = None
    if row["assignee_id"] is not None:
        assignee = Person(id=row["assignee_id"], name=row["assignee_name"])
    reply_due_at, solve_due_at = due_times(row["priority"], row["created_at"])
    return Ticket(
        id=row["id"],
        subject=row["subject"],
        contact=Person(id=row["contact_id"], name=row["contact_name"]),
        organization=Person(id=row["organization_id"], name=row["organization_name"]),
        priority=row["priority"],
        status=row["status"],
        assignee=assignee,
        created_at=row["created_at"],
        first_answered_at=row["first_answered_at"],
        solved_at=row["solved_at"],
        reply_due_at=reply_due_at,
        solve_due_at=solve_due_at,
        rating=Rating.from_row(row),
    )


def team_member_name(db: Connection, member_id: int) -> str:
    """The name of a team member someone chose, or an error if there's nobody with that id."""
    member = select(team_members.c.name).where(team_members.c.id == member_id)
    name: str | None = db.scalar(member)
    if name is None:
        raise HTTPException(422, "That team member doesn't exist")
    return name


def matches_search(search: str) -> list[ColumnElement[bool]]:
    """Every word must appear in the subject, the contact's name or the organization's name."""
    searched = (tickets.c.subject, contacts.c.name, organizations.c.name)
    return [
        or_(*(func.fold(column).contains(word, autoescape=True) for column in searched))
        for word in (fold(search) or "").split()
    ]


@router.get("")
def list_tickets(
    db: Database,
    search: str = "",
    status: Status | None = None,
    priority: Priority | None = None,
    organization_id: int | None = None,
    assignee_id: Annotated[
        int | Literal["none"] | None, Query(description='"none" finds unassigned tickets')
    ] = None,
    breached: Annotated[bool, Query(description="Only tickets that missed a target")] = False,
    sort: SortColumn = SortColumn.CREATED,
    direction: Literal["asc", "desc"] = "desc",
) -> TicketList:
    conditions = matches_search(search)
    if priority is not None:
        conditions.append(tickets.c.priority == priority)
    if organization_id is not None:
        conditions.append(organizations.c.id == organization_id)
    if assignee_id == "none":
        conditions.append(tickets.c.assignee_id.is_(None))
    elif assignee_id is not None:
        conditions.append(tickets.c.assignee_id == assignee_id)
    if breached:
        conditions.append(is_breached(datetime.now(UTC)))
    matching = select_tickets().where(*conditions)

    found = matching.subquery()
    counts = dict.fromkeys(Status, 0)
    for value, count in db.execute(select(found.c.status, func.count()).group_by(found.c.status)):
        counts[Status(value)] = count

    if status is not None:
        matching = matching.where(tickets.c.status == status)
    column = SORT_BY[sort]
    ordered = matching.order_by(
        (column.asc() if direction == "asc" else column.desc()).nulls_last(),
        tickets.c.id.desc(),
    )
    rows = db.execute(ordered).mappings()
    return TicketList(tickets=[to_ticket(row) for row in rows], status_counts=counts)


@router.post("", status_code=201)
def add_ticket(new: NewTicket, db: Database) -> Ticket:
    """Add a ticket for a customer who emailed or phoned, with their first message."""
    if db.scalar(select(contacts.c.id).where(contacts.c.id == new.contact_id)) is None:
        raise HTTPException(422, "That customer doesn't exist")
    if new.assignee_id is not None:
        team_member_name(db, new.assignee_id)

    now = datetime.now(UTC)
    ticket_id = db.execute(
        insert(tickets)
        .values(
            subject=new.subject,
            contact_id=new.contact_id,
            priority=new.priority,
            status=Status.NEW,
            assignee_id=new.assignee_id,
            created_at=now,
        )
        .returning(tickets.c.id)
    ).scalar_one()
    db.execute(
        insert(ticket_entries).values(
            ticket_id=ticket_id, kind=EntryKind.CUSTOMER, body=new.message, created_at=now
        )
    )
    row = db.execute(select_tickets().where(tickets.c.id == ticket_id)).mappings().one()
    return to_ticket(row)
