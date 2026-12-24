from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .db import Base, engine
from .routers import animals, breeding

# MVP: create tables on startup. Switch to Alembic migrations when moving to Postgres.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="MyFarm API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(animals.router)
app.include_router(breeding.router)


@app.get("/api/health")
def health():
    return {"ok": True}
