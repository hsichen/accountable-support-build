"""How quickly each ticket should get its first reply and be solved, by its current priority.

The clocks run in calendar hours from when the ticket was created, and don't pause.
"""

from datetime import datetime, timedelta

from sqlalchemy import ColumnElement, Float, case, func, literal, or_

from support.schema import Priority, UtcDateTime, tickets

# Hours to the first reply and to solving, from docs/intent.md
TARGET_HOURS = {
    Priority.URGENT: (1, 4),
    Priority.HIGH: (4, 24),
    Priority.NORMAL: (8, 72),
    Priority.LOW: (24, 168),
}


def due_times(priority: Priority, created_at: datetime) -> tuple[datetime, datetime]:
    """When the first reply is due, and when the ticket should be solved."""
    reply_hours, solve_hours = TARGET_HOURS[priority]
    return created_at + timedelta(hours=reply_hours), created_at + timedelta(hours=solve_hours)


def in_ms(time: ColumnElement[datetime]) -> ColumnElement[float]:
    """Whole milliseconds, so a ticket solved exactly on its target isn't late by a rounding error."""
    return func.round(func.julianday(time, type_=Float) * 86_400_000, type_=Float)


def target_ms(position: int) -> ColumnElement[int]:
    allowed = {
        priority.value: targets[position] * 3_600_000 for priority, targets in TARGET_HOURS.items()
    }
    return case(allowed, value=tickets.c.priority)


REPLY_DUE = in_ms(tickets.c.created_at) + target_ms(0)
SOLVE_DUE = in_ms(tickets.c.created_at) + target_ms(1)

# The next target still running, for sorting: null once the ticket is solved
NEXT_DUE = case(
    (tickets.c.solved_at.is_not(None), None),
    (tickets.c.first_answered_at.is_(None), REPLY_DUE),
    else_=SOLVE_DUE,
)


def is_breached(now: datetime) -> ColumnElement[bool]:
    """Whether a ticket missed either target, even if it has been answered or solved since."""
    current = literal(now, UtcDateTime)
    # Solving a ticket that never had a reply stops both clocks
    answered = func.coalesce(tickets.c.first_answered_at, tickets.c.solved_at, current)
    solved = func.coalesce(tickets.c.solved_at, current)
    return or_(in_ms(answered) > REPLY_DUE, in_ms(solved) > SOLVE_DUE)
