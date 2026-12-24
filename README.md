# MyFarm — livestock MVP

Herd management for sheep and goats, inspired by the Mqane app.
Every animal is identified by its **ear-tag number**, and everything else is an event on that animal.

**MVP features**
- Herd list with ear-tag search (press Enter on an exact tag to jump to the animal), filters and stats
- Animal profile: breed, sex, birth date, computed age, sire and dam
- Lineage: a 3-generation pedigree tree, plus offspring
- Breeding cycle: log heat with the male, count days since heat (150-day gestation), see the expected birth date,
  record a birth (twins and more), and newborns are created automatically with dam and sire linked
- Expected-births page grouped by overdue, next 2 weeks, next 2 months and later

**Stack:** React + TypeScript (Vite) · FastAPI · SQLAlchemy 2 · SQLite for local dev, PostgreSQL in Docker

---

## Run it with Docker

```bash
cp .env.example .env      # then set POSTGRES_PASSWORD
docker compose up -d --build
docker compose exec backend python seed.py   # optional demo herd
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
python seed.py            # optional: demo herd (use --reset to wipe and reseed)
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

The database is a single file, `backend/myfarm.db`. Delete it to start empty.

---

## Project layout

```
backend/
  app/
    db.py            engine, session, SQLite foreign keys on
    models.py        Animal, BreedingCycle, CycleOffspring
    schemas.py       Pydantic request/response models
    services.py      business rules (age, parent checks, loop detection, gestation)
    routers/
      animals.py     CRUD, tag lookup, pedigree, cycles per animal
      breeding.py    heat → birth → offspring, close cycle, upcoming, stats
    main.py
  seed.py            demo herd (ewe #101 is 147 days into her cycle, like in the video)
  tests/test_api.py
frontend/
  src/
    api.ts           typed API client
    pages/           Herd, AnimalPage, AnimalForm, Births
    components/      BreedingPanel, Pedigree, ui
```

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/animals?q=&species=&sex=&status=` | list / search |
| GET | `/api/animals/by-tag/{tag}` | exact tag lookup |
| GET | `/api/animals/{id}` | profile + children + active cycle |
| POST / PATCH / DELETE | `/api/animals[/{id}]` | create / edit / delete |
| GET | `/api/animals/{id}/pedigree?depth=3` | family tree |
| GET | `/api/animals/{id}/cycles` | breeding history (as female or as sire) |
| POST | `/api/animals/{id}/cycles` | log heat `{male_id, heat_date}` |
| POST | `/api/cycles/{id}/birth` | `{birth_date, offspring:[{tag_number, sex}]}` |
| POST | `/api/cycles/{id}/close` | `{status: failed \| closed}` |
| GET | `/api/cycles?status=open` | expected births |
| GET | `/api/stats` | dashboard counts |

## Rules the API enforces
- Ear tags are unique.
- The sire must be male, the dam female, and both the same species. A parent can't be one of the animal's own descendants (no loops).
- Only one open cycle per female, and heat can only be logged on a living female.
- A birth creates every newborn in a single transaction: if one tag is taken, nothing is saved.

## Next steps (when migrating)
- Alembic migrations (replace `create_all`)
- Auth (owner → herds), so tags become unique per herd instead of globally
- Vaccinations and illness logs, plus reminders
