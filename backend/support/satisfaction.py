"""The satisfaction page, where a customer rates the answer to their solved ticket."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy.dialects.sqlite import insert

from support.database import Database
from support.schema import Status, ratings, tickets
from support.tickets import Rating, select_tickets

router = APIRouter(prefix="/api/satisfaction")


class Satisfaction(BaseModel):
    """Only what the customer may see: nothing here about the team's notes or the assignee."""

    ticket_id: int
    subject: str
    contact_name: str
    is_solved: bool
    rating: Rating | None


class NewRating(BaseModel):
    score: Annotated[int, Field(ge=1, le=5)]
    comment: Annotated[
        str | None, StringConstraints(strip_whitespace=True, max_length=2000)
    ] = None


@router.get("/{ticket_id}")
def get_satisfaction(ticket_id: int, db: Database) -> Satisfaction:
    row = db.execute(select_tickets().where(tickets.c.id == ticket_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, "That ticket doesn't exist")
    return Satisfaction(
        ticket_id=row["id"],
        subject=row["subject"],
        contact_name=row["contact_name"],
        is_solved=row["status"] == Status.SOLVED,
        rating=Rating.from_row(row),
    )


@router.put("/{ticket_id}")
def rate(ticket_id: int, new: NewRating, db: Database) -> Satisfaction:
    """Rate the answer. Rating it again replaces the score and comment from before."""
    if not get_satisfaction(ticket_id, db).is_solved:
        raise HTTPException(409, "Only a solved ticket can be rated")
    values = {
        "score": new.score,
        "comment": new.comment or None,
        "created_at": datetime.now(UTC),
    }
    db.execute(
        insert(ratings)
        .values(ticket_id=ticket_id, **values)
        .on_conflict_do_update(index_elements=[ratings.c.ticket_id], set_=values)
    )
    return get_satisfaction(ticket_id, db)
