from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection

from support.database import open_database, prepare_database
from support.main import create_app


@pytest.fixture
def database_file(tmp_path: Path) -> Path:
    return tmp_path / "support.db"


@pytest.fixture
def client(database_file: Path) -> Iterator[TestClient]:
    """The API, with a new database of its own that holds the sample data."""
    with TestClient(create_app(database_file)) as client:
        yield client


@pytest.fixture
def db(database_file: Path) -> Iterator[Connection]:
    """A connection to a new database that holds the sample data."""
    engine = open_database(database_file)
    prepare_database(engine)
    with engine.begin() as connection:
        yield connection
    engine.dispose()
