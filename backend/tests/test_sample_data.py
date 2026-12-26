from collections import Counter
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import Connection, func, select

from support.database import open_database
from support.sample_data import insert_sample_data
from support.schema import (
    Priority,
    Status,
    articles,
    contacts,
    metadata,
    organizations,
    ratings,
    team_members,
    ticket_articles,
    ticket_entries,
    tickets,
)
from support.sla import TARGET_HOURS


def count(db: Connection, table: object) -> int:
    return db.scalar(select(func.count()).select_from(table)) or 0  # type: ignore[arg-type]


def test_amounts(db: Connection) -> None:
    assert 145 <= count(db, tickets) <= 155
    assert count(db, team_members) == 4
    assert count(db, organizations) == 24
    assert count(db, articles) == 15
    assert count(db, ticket_articles) > 40
    solved = db.scalar(select(func.count()).where(tickets.c.status == Status.SOLVED)) or 0
    assert count(db, ratings) > solved / 2
    assert db.scalar(select(func.min(tickets.c.id))) == 1001


def test_every_status_and_priority_is_present(db: Connection) -> None:
    pairs = db.execute(select(tickets.c.status, tickets.c.priority).distinct()).all()
    assert len(pairs) == len(Status) * len(Priority)


def test_every_customer_has_a_ticket(db: Connection) -> None:
    organization = contacts.c.organization_id
    joined = tickets.join(contacts)
    assert db.scalar(select(func.count(organization.distinct())).select_from(joined)) == 24


def test_emails_use_the_reserved_domain(db: Connection) -> None:
    emails = db.scalars(select(contacts.c.email)).all()
    assert all(email.endswith(".example") and email.isascii() for email in emails)
    assert "sam.carter@harborandpine.example" in emails


def test_each_ticket_agrees_with_its_conversation(db: Connection) -> None:
    names = {row.id: row.name for row in db.execute(select(team_members))}
    now = datetime.now(UTC)
    for ticket in db.execute(select(tickets)).all():
        entries = db.execute(
            select(ticket_entries)
            .where(ticket_entries.c.ticket_id == ticket.id)
            .order_by(ticket_entries.c.created_at, ticket_entries.c.id)
        ).all()
        assert entries[0].kind == "customer"
        assert entries[0].created_at == ticket.created_at
        assert entries[-1].created_at <= now
        # The order they were added in is the order they happened in
        assert [e.id for e in entries] == sorted(e.id for e in entries)

        replies = [e.created_at for e in entries if e.kind == "reply"]
        assert ticket.first_answered_at == (replies[0] if replies else None)

        last = {e.field: e.new_value for e in entries if e.kind == "change"}
        assert last.get("status", "New") == ticket.status
        assert last.get("assignee") == names.get(ticket.assignee_id)
        assert last.get("priority", ticket.priority) == ticket.priority


def test_unsolved_tickets_are_on_time_close_and_breached(db: Connection) -> None:
    now = datetime.now(UTC)
    states: Counter[str] = Counter()
    for ticket in db.execute(select(tickets).where(tickets.c.status != Status.SOLVED)):
        share = (now - ticket.created_at) / timedelta(hours=TARGET_HOURS[ticket.priority][1])
        states["breached" if share > 1 else "close" if share > 0.8 else "on time"] += 1
    assert states["breached"] >= 5
    assert states["close"] >= 5
    assert states["on time"] >= 10


@pytest.mark.parametrize("day", range(7))
def test_dates_follow_the_day_it_runs(database_file, day: int) -> None:  # type: ignore[no-untyped-def]
    now = datetime(2031, 2, 24, 3 * day, 30, tzinfo=UTC) + timedelta(days=day)
    engine = open_database(database_file)
    with engine.begin() as db:
        metadata.create_all(db)
        insert_sample_data(db, now)
        oldest, newest = db.execute(
            select(func.min(tickets.c.created_at), func.max(tickets.c.created_at))
        ).one()
        assert timedelta(days=60) < now - oldest <= timedelta(days=91)
        assert now - newest < timedelta(hours=1)
        for table, column in ((ticket_entries, "created_at"), (ratings, "created_at"),
                              (articles, "updated_at"), (ticket_articles, "linked_at")):
            assert db.scalar(select(func.max(table.c[column]))) <= now
    engine.dispose()
