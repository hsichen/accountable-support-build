"""The database tables, for every feature in docs/intent.md.

Times are stored in UTC. A ticket's number is its id.
"""

from datetime import UTC, datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    Dialect,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    TypeDecorator,
)


class Priority(StrEnum):
    LOW = "Low"
    NORMAL = "Normal"
    HIGH = "High"
    URGENT = "Urgent"


class Status(StrEnum):
    NEW = "New"
    OPEN = "Open"
    WAITING = "Waiting on customer"
    SOLVED = "Solved"


class EntryKind(StrEnum):
    CUSTOMER = "customer"  # A message from the customer who raised the ticket
    REPLY = "reply"  # A reply from the team to the customer
    NOTE = "note"  # An internal note, which only the team sees
    CHANGE = "change"  # A change of status, priority or assignee


class UtcDateTime(TypeDecorator[datetime]):
    """SQLite drops time zones, so convert to UTC on the way in and mark as UTC on the way out."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Times need a time zone")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: Dialect) -> datetime | None:
        return None if value is None else value.replace(tzinfo=UTC)


def one_of(column: str, values: type[StrEnum]) -> CheckConstraint:
    allowed = ", ".join(f"'{value}'" for value in values)
    return CheckConstraint(f"{column} IN ({allowed})")


metadata = MetaData()

team_members = Table(
    "team_members",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
    Column("industry", String, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("name", String, nullable=False),
    Column("job_title", String, nullable=False),
    Column("email", String, nullable=False, unique=True),
)

tickets = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("subject", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), nullable=False),
    Column("priority", String, nullable=False),
    Column("status", String, nullable=False),
    Column("assignee_id", ForeignKey("team_members.id")),
    Column("created_at", UtcDateTime, nullable=False),
    # Set by the first reply to the customer, and never by a note
    Column("first_answered_at", UtcDateTime),
    # Set only while the ticket is solved
    Column("solved_at", UtcDateTime),
    one_of("priority", Priority),
    one_of("status", Status),
    CheckConstraint("(status = 'Solved') = (solved_at IS NOT NULL)"),
    sqlite_autoincrement=True,
)

# Everything on a ticket's page, oldest first: order by created_at, then id
ticket_entries = Table(
    "ticket_entries",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False),
    Column("kind", String, nullable=False),
    # The team member who wrote it: null for a customer's message, or when nobody was assigned
    Column("author_id", ForeignKey("team_members.id")),
    Column("body", Text),
    # For a change: "status", "priority" or "assignee", with the values as shown on screen.
    # An assignee is stored by name, and null means unassigned.
    Column("field", String),
    Column("old_value", String),
    Column("new_value", String),
    Column("created_at", UtcDateTime, nullable=False),
    one_of("kind", EntryKind),
    CheckConstraint("(kind = 'change') = (field IS NOT NULL)"),
    CheckConstraint("(kind = 'change') = (body IS NULL)"),
    CheckConstraint("field IN ('status', 'priority', 'assignee')"),
    Index("ticket_entries_by_ticket", "ticket_id", "created_at"),
)

articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", String, nullable=False),
    Column("category", String, nullable=False),
    # Plain text, with a blank line between paragraphs
    Column("body", Text, nullable=False),
    Column("created_at", UtcDateTime, nullable=False),
    Column("updated_at", UtcDateTime, nullable=False),
)

ticket_articles = Table(
    "ticket_articles",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("article_id", ForeignKey("articles.id"), primary_key=True),
    Column("linked_at", UtcDateTime, nullable=False),
)

ratings = Table(
    "ratings",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("score", Integer, nullable=False),
    Column("comment", Text),
    Column("created_at", UtcDateTime, nullable=False),
    CheckConstraint("score BETWEEN 1 AND 5"),
)
