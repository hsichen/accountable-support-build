"""How support is going: the figures behind the dashboard's charts."""

from datetime import UTC, date, datetime, timedelta
from statistics import fmean, median
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Row, select

from support.database import Database
from support.sample_data import TARGET_HOURS
from support.schema import Priority, Status, ratings, tickets

router = APIRouter(prefix="/api/dashboard")

# This week and the 13 before it, which always covers three months
WEEKS = 14
HOUR = timedelta(hours=1)


class Summary(BaseModel):
    # Every ticket that isn't solved now, however old
    unsolved: int
    unassigned: int
    # The rest covers the dashboard's weeks
    tickets: int
    # Tickets past at least one of their targets
    breached: int
    median_reply_hours: float | None
    answered: int
    average_score: float | None
    ratings: int


class Week(BaseModel):
    # The Monday, in the computer's own time zone
    start: date
    created: int
    solved: int
    # Targets missed on the tickets created this week
    reply_breaches: int
    solve_breaches: int
    # From the ratings given this week
    average_score: float | None
    ratings: int


class PriorityTimes(BaseModel):
    """The median times for the tickets created in the dashboard's weeks."""

    priority: Priority
    reply_target_hours: float
    median_reply_hours: float | None
    answered: int
    solve_target_hours: float
    median_solve_hours: float | None
    solved: int


class Dashboard(BaseModel):
    summary: Summary
    # Oldest first, and the last one is the current week
    weeks: list[Week]
    # The most pressing first
    priorities: list[PriorityTimes]


def week_of(time: datetime) -> date:
    day = time.astimezone().date()
    return day - timedelta(days=day.weekday())


def is_past(target_hours: float, created: datetime, finished: datetime | None, now: datetime) -> bool:
    """Whether a target was missed, or has already passed with the work still to do."""
    return (finished or now) - created > target_hours * HOUR


def hours_taken(found: list[Row[Any]], finished: str) -> list[float]:
    """The hours from creation to a time such as "solved_at", for the tickets that have one."""
    return [
        (row._mapping[finished] - row.created_at) / HOUR
        for row in found
        if row._mapping[finished] is not None
    ]


def middle(values: list[float]) -> float | None:
    return median(values) if values else None


def average(values: list[int]) -> float | None:
    return fmean(values) if values else None


def summarize_priority(priority: Priority, created: list[Row[Any]]) -> PriorityTimes:
    found = [row for row in created if row.priority == priority]
    replies, solves = hours_taken(found, "first_answered_at"), hours_taken(found, "solved_at")
    reply_target, solve_target = TARGET_HOURS[priority]
    return PriorityTimes(
        priority=priority,
        reply_target_hours=reply_target,
        median_reply_hours=middle(replies),
        answered=len(replies),
        solve_target_hours=solve_target,
        median_solve_hours=middle(solves),
        solved=len(solves),
    )


@router.get("")
def show_dashboard(db: Database) -> Dashboard:
    now = datetime.now(UTC)
    starts = [week_of(now) - timedelta(weeks=ago) for ago in reversed(range(WEEKS))]
    all_tickets = db.execute(select(tickets)).all()
    created = [row for row in all_tickets if week_of(row.created_at) >= starts[0]]
    rated = [
        row for row in db.execute(select(ratings)) if week_of(row.created_at) >= starts[0]
    ]

    # The ids of the tickets past each target
    late_replies, late_solves = set(), set()
    for row in created:
        reply_target, solve_target = TARGET_HOURS[Priority(row.priority)]
        # Solving a ticket without a reply stops both clocks
        if is_past(reply_target, row.created_at, row.first_answered_at or row.solved_at, now):
            late_replies.add(row.id)
        if is_past(solve_target, row.created_at, row.solved_at, now):
            late_solves.add(row.id)

    weeks = []
    for start in starts:
        ids = {row.id for row in created if week_of(row.created_at) == start}
        scores = [row.score for row in rated if week_of(row.created_at) == start]
        weeks.append(
            Week(
                start=start,
                created=len(ids),
                solved=sum(
                    row.solved_at is not None and week_of(row.solved_at) == start
                    for row in all_tickets
                ),
                reply_breaches=len(ids & late_replies),
                solve_breaches=len(ids & late_solves),
                average_score=average(scores),
                ratings=len(scores),
            )
        )

    unsolved = [row for row in all_tickets if row.status != Status.SOLVED]
    replies = hours_taken(created, "first_answered_at")
    return Dashboard(
        summary=Summary(
            unsolved=len(unsolved),
            unassigned=sum(row.assignee_id is None for row in unsolved),
            tickets=len(created),
            breached=len(late_replies | late_solves),
            median_reply_hours=middle(replies),
            answered=len(replies),
            average_score=average([row.score for row in rated]),
            ratings=len(rated),
        ),
        weeks=weeks,
        priorities=[summarize_priority(priority, created) for priority in reversed(Priority)],
    )
