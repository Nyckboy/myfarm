# MyFarm — a cozy breeding game

Run a little farm of sheep and goats. Adopt animals, pair them up, wait for the babies to arrive in the nursery, and grow family trees across generations.

**How to play**
- **Barn**: all your animals with their number, breed, age and level. Search by number or name; press Enter on an exact number to jump straight to that animal.
- **Animal card**: level (it grows with age), birthday, mom and dad, a diary, and three tabs:
  - **Pairing**: pair a girl with a boy of the same species and watch the countdown. When the babies arrive (twins and triplets happen), give each one a number and they join the barn with their parents already linked.
  - **Family**: a 3-generation family tree.
  - **Babies**: every baby this animal has had.
- **Nursery**: every pairing in progress, grouped by how soon the babies arrive.
- **Rules**: numbers are unique; a pairing needs a girl and a boy of the same species; one pairing at a time per girl; nobody can be their own ancestor.

**Stack:** React + TypeScript (Vite) · FastAPI · SQLAlchemy 2 · SQLite for local dev, PostgreSQL in Docker

---

## Run it with Docker

```bash
cp .env.example .env      # then set POSTGRES_PASSWORD
docker compose up -d --build
docker compose exec backend python seed.py   # optional: a starter farm
```

Open http://localhost:8088. PostgreSQL data is kept in the `db_data` volume.

## Run it without Docker (Windows)

You need **Python 3.11+** and **Node 20+**.

### 1. Backend (terminal 1)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
python seed.py            # optional: starter farm (use --reset to wipe and reseed)
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### 2. Frontend (terminal 2)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api/*` to the backend on port 8000.

### Tests

```powershell
cd backend
pytest
```

The local database is a single file, `backend/myfarm.db`. Delete it to start a new game.

---

## Project layout

```
backend/            FastAPI game server (rules, family trees, pairings)
  app/
    models.py       animals, pairings, babies
    services.py     game rules (parent checks, no loops in family trees)
    routers/        REST endpoints
  seed.py           starter farm
  tests/            API tests
frontend/           React game client
  src/
    pages/          Barn, Animal card, Adopt form, Nursery
    components/     pairing panel, family tree, UI bits
infra/              infrastructure as code (see infra/README.md)
k8s/                Kubernetes manifests and monitoring
.github/workflows/  CI/CD pipelines
docker-compose.yml  local stack
```

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/animals?q=&species=&sex=&status=` | list / search the barn |
| GET | `/api/animals/by-tag/{number}` | find an animal by its number |
| GET | `/api/animals/{id}` | animal card + babies + current pairing |
| POST / PATCH / DELETE | `/api/animals[/{id}]` | adopt / edit / release |
| GET | `/api/animals/{id}/pedigree?depth=3` | family tree |
| GET | `/api/animals/{id}/cycles` | pairing history |
| POST | `/api/animals/{id}/cycles` | start a pairing |
| POST | `/api/cycles/{id}/birth` | welcome the babies |
| POST | `/api/cycles/{id}/close` | end a pairing with no babies |
| GET | `/api/cycles?status=open` | nursery |
| GET | `/api/stats` | scoreboard |
