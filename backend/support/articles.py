"""The knowledge base: writing and finding help articles, and linking them to tickets."""

from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints
from sqlalchemy import (
    Connection,
    RowMapping,
    Select,
    case,
    delete,
    func,
    insert,
    or_,
    select,
    update,
)
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from support.database import Database, fold
from support.schema import articles, ticket_articles, tickets
from support.tickets import Ticket, select_tickets, to_ticket

router = APIRouter(prefix="/api")


class ArticleSummary(BaseModel):
    """An article as it shows in a list."""

    id: int
    title: str
    category: str
    # The first paragraph of the body
    summary: str
    updated_at: datetime
    ticket_count: int


class Category(BaseModel):
    name: str
    # How many articles match the search in this category, whichever category is chosen
    count: int


class ArticleList(BaseModel):
    articles: list[ArticleSummary]
    # Every category in use, including those with nothing that matches the search
    categories: list[Category]


class Article(BaseModel):
    id: int
    title: str
    category: str
    body: str
    created_at: datetime
    updated_at: datetime
    # The tickets it's linked to, with the latest link first
    tickets: list[Ticket]


class ArticleContent(BaseModel):
    """What the team writes, for a new article or an edited one."""

    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
    category: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20_000)]


def select_summaries() -> Select[Any]:
    ticket_count = (
        select(func.count())
        .where(ticket_articles.c.article_id == articles.c.id)
        .correlate(articles)
        .scalar_subquery()
    )
    return select(articles, ticket_count.label("ticket_count"))


def to_summary(row: RowMapping) -> ArticleSummary:
    return ArticleSummary(
        id=row["id"],
        title=row["title"],
        category=row["category"],
        summary=row["body"].split("\n\n")[0],
        updated_at=row["updated_at"],
        ticket_count=row["ticket_count"],
    )


def read_article(db: Connection, article_id: int) -> Article:
    row = db.execute(select(articles).where(articles.c.id == article_id)).mappings().one_or_none()
    if row is None:
        raise HTTPException(404, "That article doesn't exist")
    linked = db.execute(
        select_tickets()
        .join(ticket_articles, ticket_articles.c.ticket_id == tickets.c.id)
        .where(ticket_articles.c.article_id == article_id)
        .order_by(ticket_articles.c.linked_at.desc(), tickets.c.id.desc())
    ).mappings()
    return Article(**row, tickets=[to_ticket(ticket) for ticket in linked])


def existing_category(db: Connection, name: str, article_id: int | None = None) -> str:
    """Use another article's spelling of a category, so "networks" joins "Networks"."""
    same = select(articles.c.category).where(func.fold(articles.c.category) == fold(name))
    if article_id is not None:
        same = same.where(articles.c.id != article_id)
    return db.scalar(same.order_by(articles.c.id).limit(1)) or name


@router.get("/articles")
def list_articles(db: Database, search: str = "", category: str | None = None) -> ArticleList:
    """Every word must appear in the title, category or body. Matching titles come first."""
    words = (fold(search) or "").split()
    title = func.fold(articles.c.title)
    searched = (title, func.fold(articles.c.category), func.fold(articles.c.body))
    matches = [or_(*(text.contains(word, autoescape=True) for text in searched)) for word in words]
    words_in_title = [case((title.contains(word, autoescape=True), 1), else_=0) for word in words]

    counts = {
        name: 0
        for name in db.scalars(
            select(articles.c.category).distinct().order_by(func.fold(articles.c.category))
        )
    }
    in_category = select(articles.c.category, func.count()).where(*matches)
    for name, count in db.execute(in_category.group_by(articles.c.category)):
        counts[name] = count

    matching = select_summaries().where(*matches)
    if category is not None:
        matching = matching.where(articles.c.category == category)
    if words_in_title:
        matching = matching.order_by(sum(words_in_title[1:], words_in_title[0]).desc())
    rows = db.execute(matching.order_by(title, articles.c.id)).mappings()
    return ArticleList(
        articles=[to_summary(row) for row in rows],
        categories=[Category(name=name, count=count) for name, count in counts.items()],
    )


@router.get("/articles/{article_id}")
def get_article(article_id: int, db: Database) -> Article:
    return read_article(db, article_id)


@router.post("/articles", status_code=201)
def add_article(content: ArticleContent, db: Database) -> Article:
    now = datetime.now(UTC)
    article_id = db.execute(
        insert(articles)
        .values(
            title=content.title,
            category=existing_category(db, content.category),
            body=content.body,
            created_at=now,
            updated_at=now,
        )
        .returning(articles.c.id)
    ).scalar_one()
    return read_article(db, article_id)


@router.put("/articles/{article_id}")
def edit_article(article_id: int, content: ArticleContent, db: Database) -> Article:
    db.execute(
        update(articles)
        .where(articles.c.id == article_id)
        .values(
            title=content.title,
            category=existing_category(db, content.category, article_id),
            body=content.body,
            updated_at=datetime.now(UTC),
        )
    )
    return read_article(db, article_id)


def read_linked(db: Connection, ticket_id: int) -> list[ArticleSummary]:
    rows = db.execute(
        select_summaries()
        .join(ticket_articles, ticket_articles.c.article_id == articles.c.id)
        .where(ticket_articles.c.ticket_id == ticket_id)
        .order_by(ticket_articles.c.linked_at, articles.c.id)
    ).mappings()
    return [to_summary(row) for row in rows]


def check_ticket(db: Connection, ticket_id: int) -> None:
    if db.scalar(select(tickets.c.id).where(tickets.c.id == ticket_id)) is None:
        raise HTTPException(404, "That ticket doesn't exist")


@router.get("/tickets/{ticket_id}/articles")
def list_linked_articles(ticket_id: int, db: Database) -> list[ArticleSummary]:
    check_ticket(db, ticket_id)
    return read_linked(db, ticket_id)


@router.put("/tickets/{ticket_id}/articles/{article_id}")
def link_article(ticket_id: int, article_id: int, db: Database) -> list[ArticleSummary]:
    """Link an article to a ticket, and return all the ticket's articles."""
    check_ticket(db, ticket_id)
    if db.scalar(select(articles.c.id).where(articles.c.id == article_id)) is None:
        raise HTTPException(404, "That article doesn't exist")
    db.execute(
        sqlite_insert(ticket_articles)
        .values(ticket_id=ticket_id, article_id=article_id, linked_at=datetime.now(UTC))
        .on_conflict_do_nothing()
    )
    return read_linked(db, ticket_id)


@router.delete("/tickets/{ticket_id}/articles/{article_id}")
def unlink_article(ticket_id: int, article_id: int, db: Database) -> list[ArticleSummary]:
    """Remove a link, and return the articles the ticket still has."""
    check_ticket(db, ticket_id)
    db.execute(
        delete(ticket_articles).where(
            ticket_articles.c.ticket_id == ticket_id, ticket_articles.c.article_id == article_id
        )
    )
    return read_linked(db, ticket_id)
