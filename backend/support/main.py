"""The API. Each feature has a router of its own."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from support import articles, dashboard, people, satisfaction, ticket_detail, tickets
from support.database import database_path, open_database, prepare_database


def create_app(path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        engine = open_database(path or database_path())
        prepare_database(engine)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable Support", lifespan=lifespan)
    app.include_router(articles.router)
    app.include_router(people.router)
    app.include_router(tickets.router)
    app.include_router(ticket_detail.router)
    app.include_router(satisfaction.router)
    app.include_router(dashboard.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
