import os
from typing import Annotated

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from .db import Base, engine, get_db
from .metrics import setup_metrics
from .routers import animals, breeding

# MVP: create tables on startup. Switch to Alembic migrations when moving to Postgres.
with engine.begin() as conn:
    if conn.dialect.name == "postgresql":
        # Several copies of the app can start at once: only one creates the tables.
        conn.execute(text("SELECT pg_advisory_xact_lock(1)"))
    Base.metadata.create_all(bind=conn)

app = FastAPI(title="MyFarm API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

setup_metrics(app)

app.include_router(animals.router)
app.include_router(breeding.router)


@app.get("/api/health")
def health():
    return {"ok": True, "version": os.getenv("VERSION", "local")}


@app.get("/api/ready")
def ready(db: Annotated[Session, Depends(get_db)]):
    """Used by Kubernetes: no traffic is sent here until the database answers."""
    db.execute(text("SELECT 1"))
    return {"ready": True}
