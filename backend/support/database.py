"""Opening the SQLite database, and the connection each request uses."""

import os
import sqlite3
import unicodedata
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import Connection, Engine, create_engine, event, func, select

from support.sample_data import insert_sample_data
from support.schema import metadata, team_members

DEFAULT_PATH = Path(__file__).parents[1] / "data" / "support.db"


def database_path() -> Path:
    return Path(os.environ.get("SUPPORT_DB") or DEFAULT_PATH)


def fold(text: str | None) -> str | None:
    """Ignore case and accents, so a search for "tomas" finds "Tomás"."""
    if text is None:
        return None
    decomposed = unicodedata.normalize("NFKD", text)
    return "".join(c for c in decomposed if not unicodedata.combining(c)).casefold()


def open_database(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    # autocommit=False gives real transactions, including when tables are dropped and created
    engine = create_engine(f"sqlite:///{path}", connect_args={"autocommit": False})

    @event.listens_for(engine, "connect")
    def prepare(connection: sqlite3.Connection, _record: Any) -> None:
        # SQLite ignores this setting inside a transaction
        connection.autocommit = True
        connection.execute("PRAGMA foreign_keys = ON")
        connection.autocommit = False
        connection.create_function("fold", 1, fold, deterministic=True)

    return engine


def prepare_database(engine: Engine) -> None:
    """Create any missing tables, and fill a new database with the sample data."""
    with engine.begin() as connection:
        metadata.create_all(connection)
        if connection.scalar(select(func.count()).select_from(team_members)) == 0:
            insert_sample_data(connection, datetime.now(UTC))


def reset_database(engine: Engine) -> None:
    """Replace everything with the sample data, or change nothing if it fails."""
    with engine.begin() as connection:
        metadata.drop_all(connection)
        metadata.create_all(connection)
        insert_sample_data(connection, datetime.now(UTC))


def get_connection(request: Request) -> Iterator[Connection]:
    engine: Engine = request.app.state.engine
    with engine.begin() as connection:
        yield connection


# The "function" scope commits before the response is sent, so the next request sees the change
Database = Annotated[Connection, Depends(get_connection, scope="function")]
