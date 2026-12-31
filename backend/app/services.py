"""Business rules shared by the routers."""
from __future__ import annotations

from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import schemas
from .models import DAYS_UNTIL_BABIES, Animal, BreedingCycle, CycleStatus, Sex


def age_months(birth: date | None, today: date | None = None) -> int | None:
    if birth is None:
        return None
    today = today or date.today()
    months = (today.year - birth.year) * 12 + (today.month - birth.month)
    if today.day < birth.day:
        months -= 1
    return max(months, 0)


def get_animal_or_404(db: Session, animal_id: int) -> Animal:
    animal = db.get(Animal, animal_id)
    if animal is None:
        raise HTTPException(404, f"Animal {animal_id} not found")
    return animal


def ensure_tag_free(db: Session, tag: str, exclude_id: int | None = None) -> None:
    existing = db.scalar(select(Animal).where(Animal.tag_number == tag))
    if existing and existing.id != exclude_id:
        raise HTTPException(409, f"Tag {tag} is already used")


def _is_ancestor(db: Session, candidate_id: int, animal_id: int) -> bool:
    """True if animal_id appears in candidate's ancestry (or is candidate)."""
    seen: set[int] = set()
    stack = [candidate_id]
    while stack:
        cur = stack.pop()
        if cur == animal_id:
            return True
        if cur in seen:
            continue
        seen.add(cur)
        a = db.get(Animal, cur)
        if a:
            stack.extend(x for x in (a.sire_id, a.dam_id) if x)
    return False


def validate_parents(db: Session, animal_id: int | None, species, sire_id: int | None, dam_id: int | None) -> None:
    for pid, expected_sex, label in ((sire_id, Sex.male, "Sire"), (dam_id, Sex.female, "Dam")):
        if pid is None:
            continue
        parent = get_animal_or_404(db, pid)
        if parent.sex != expected_sex:
            raise HTTPException(422, f"{label} must be {expected_sex.value}")
        if parent.species != species:
            raise HTTPException(422, f"{label} must be the same species")
        if animal_id is not None and _is_ancestor(db, pid, animal_id):
            raise HTTPException(422, f"{label} would create a loop in the family tree")


def to_ref(a: Animal | None) -> schemas.AnimalRef | None:
    return schemas.AnimalRef.model_validate(a) if a else None


def to_out(a: Animal) -> schemas.AnimalOut:
    return schemas.AnimalOut(
        **{k: getattr(a, k) for k in schemas.AnimalBase.model_fields},
        id=a.id,
        age_months=age_months(a.birth_date),
        sire=to_ref(a.sire),
        dam=to_ref(a.dam),
    )


def cycle_out(c: BreedingCycle, today: date | None = None) -> schemas.CycleOut:
    today = today or date.today()
    return schemas.CycleOut(
        id=c.id,
        female=to_ref(c.female),
        male=to_ref(c.male),
        heat_date=c.heat_date,
        expected_birth_date=c.expected_birth_date,
        status=c.status,
        birth_date=c.birth_date,
        notes=c.notes,
        days_since_heat=(today - c.heat_date).days,
        days_until_birth=(c.expected_birth_date - today).days if c.status == CycleStatus.open else None,
        offspring=[to_ref(o) for o in c.offspring],
    )


def expected_birth(species, start: date) -> date:
    return start + timedelta(days=DAYS_UNTIL_BABIES[species.value])


def open_cycle(female: Animal) -> BreedingCycle | None:
    return next((c for c in female.cycles if c.status == CycleStatus.open), None)
