"""One ticket: its conversation, adding to it, and changing the ticket."""

from datetime import UTC, datetime
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Path
from pydantic import BaseModel, StringConstraints
from sqlalchemy import Connection, insert, select, update

from support.database import Database
from support.people import Contact
from support.schema import (
    EntryKind,
    Priority,
    Status,
    contacts,
    team_members,
    ticket_entries,
    tickets,
)
from support.tickets import Person, Ticket, select_tickets, team_member_name, to_ticket

router = APIRouter(prefix="/api/tickets/{ticket_id}")

# SQLite can't look up a number larger than this
TicketId = Annotated[int, Path(ge=1, le=2**63 - 1)]


class Entry(BaseModel):
    """A message, a note or a change. The columns are explained in schema.py."""

    id: int
    kind: EntryKind
    author: Person | None
    body: str | None
    field: Literal["status", "priority", "assignee"] | None
    old_value: str | None
    new_value: str | None
    created_at: datetime


class TicketDetail(BaseModel):
    ticket: Ticket
    contact: Contact
    # Oldest first
    entries: list[Entry]


class NewEntry(BaseModel):
    kind: Literal[EntryKind.CUSTOMER, EntryKind.REPLY, EntryKind.NOTE]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)]


class TicketChanges(BaseModel):
    """What to change. Anything left out stays as it is, and a null assignee means unassigned."""

    status: Status | None = None
    priority: Priority | None = None
    assignee_id: int | None = None


def find_ticket(db: Connection, ticket_id: int) -> Ticket:
    row = db.execute(select_tickets().where(tickets.c.id == ticket_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, "That ticket doesn't exist")
    return to_ticket(row)


def list_entries(db: Connection, ticket_id: int) -> list[Entry]:
    rows = db.execute(
        select(ticket_entries, team_members.c.name.label("author_name"))
        .select_from(ticket_entries.outerjoin(team_members))
        .where(ticket_entries.c.ticket_id == ticket_id)
        .order_by(ticket_entries.c.created_at, ticket_entries.c.id)
    ).mappings()
    entries = []
    for row in rows:
        author = None
        if row["author_id"] is not None:
            author = Person(id=row["author_id"], name=row["author_name"])
        entries.append(Entry.model_validate({**row, "author": author}))
    return entries


@router.get("")
def get_ticket(ticket_id: TicketId, db: Database) -> TicketDetail:
    ticket = find_ticket(db, ticket_id)
    contact = db.execute(select(contacts).where(contacts.c.id == ticket.contact.id)).mappings().one()
    return TicketDetail(
        ticket=ticket,
        contact=Contact.model_validate(dict(contact)),
        entries=list_entries(db, ticket_id),
    )


@router.post("/entries", status_code=201)
def add_entry(ticket_id: TicketId, new: NewEntry, db: Database) -> TicketDetail:
    """Add a reply or a note, written as the assignee, or record what the customer said."""
    ticket = find_ticket(db, ticket_id)
    now = datetime.now(UTC)
    author = None if new.kind == EntryKind.CUSTOMER else ticket.assignee
    db.execute(
        insert(ticket_entries).values(
            ticket_id=ticket_id,
            kind=new.kind,
            author_id=author.id if author else None,
            body=new.body,
            created_at=now,
        )
    )
    if new.kind == EntryKind.REPLY and ticket.first_answered_at is None:
        db.execute(update(tickets).where(tickets.c.id == ticket_id).values(first_answered_at=now))
    return get_ticket(ticket_id, db)


@router.patch("")
def change_ticket(ticket_id: TicketId, changes: TicketChanges, db: Database) -> TicketDetail:
    """Change the status, priority or assignee, with an entry for each one that's different."""
    ticket = find_ticket(db, ticket_id)
    now = datetime.now(UTC)
    values: dict[str, Any] = {}
    changed: list[tuple[str, str | None, str | None]] = []

    assignee_id = ticket.assignee.id if ticket.assignee else None
    if "assignee_id" in changes.model_fields_set and changes.assignee_id != assignee_id:
        old_name = ticket.assignee.name if ticket.assignee else None
        assignee_id = changes.assignee_id
        new_name = None if assignee_id is None else team_member_name(db, assignee_id)
        values["assignee_id"] = assignee_id
        changed.append(("assignee", old_name, new_name))
    if changes.priority is not None and changes.priority != ticket.priority:
        values["priority"] = changes.priority
        changed.append(("priority", ticket.priority, changes.priority))
    if changes.status is not None and changes.status != ticket.status:
        values["status"] = changes.status
        values["solved_at"] = now if changes.status == Status.SOLVED else None
        changed.append(("status", ticket.status, changes.status))

    if changed:
        db.execute(update(tickets).where(tickets.c.id == ticket_id).values(values))
        db.execute(
            insert(ticket_entries),
            [
                {
                    "ticket_id": ticket_id,
                    "kind": EntryKind.CHANGE,
                    "author_id": assignee_id,
                    "field": field,
                    "old_value": old,
                    "new_value": new,
                    "created_at": now,
                }
                for field, old, new in changed
            ],
        )
    return get_ticket(ticket_id, db)
