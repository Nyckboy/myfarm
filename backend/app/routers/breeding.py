from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import schemas
from ..db import get_db
from ..models import Animal, AnimalStatus, BreedingCycle, CycleStatus, Sex
from ..services import cycle_out, ensure_tag_free, expected_birth, get_animal_or_404, open_cycle

router = APIRouter(prefix="/api", tags=["breeding"])


def _get_cycle(db: Session, cycle_id: int) -> BreedingCycle:
    c = db.get(BreedingCycle, cycle_id)
    if c is None:
        raise HTTPException(404, f"Cycle {cycle_id} not found")
    return c


REFUSED = {404: {"description": "Not found"}, 409: {"description": "Conflict"}, 422: {"description": "Against the rules"}}


@router.post("/animals/{animal_id}/cycles", response_model=schemas.CycleOut, status_code=201, responses=REFUSED)
def log_heat(animal_id: int, body: schemas.CycleCreate, db: Session = Depends(get_db)):
    female = get_animal_or_404(db, animal_id)
    if female.sex != Sex.female:
        raise HTTPException(422, "Only a girl can start a pairing")
    if female.status != AnimalStatus.alive:
        raise HTTPException(422, "This animal is not in the barn")
    if body.heat_date > date.today():
        raise HTTPException(422, "The pairing day can't be in the future")
    if open_cycle(female):
        raise HTTPException(409, "This female already has an open cycle; close it or record the birth first")
    if body.male_id is not None:
        male = get_animal_or_404(db, body.male_id)
        if male.sex != Sex.male:
            raise HTTPException(422, "Mate must be a male")
        if male.species != female.species:
            raise HTTPException(422, "Mate must be the same species")

    cycle = BreedingCycle(
        female_id=female.id,
        male_id=body.male_id,
        heat_date=body.heat_date,
        expected_birth_date=expected_birth(female.species, body.heat_date),
        notes=body.notes,
    )
    db.add(cycle)
    db.commit()
    db.refresh(cycle)
    return cycle_out(cycle)


@router.post("/cycles/{cycle_id}/birth", response_model=schemas.CycleOut, responses=REFUSED)
def record_birth(cycle_id: int, body: schemas.BirthIn, db: Session = Depends(get_db)):
    """Closes the cycle and creates one animal per newborn, linked to dam and sire."""
    c = _get_cycle(db, cycle_id)
    if c.status != CycleStatus.open:
        raise HTTPException(409, "Cycle is not open")
    if body.birth_date < c.heat_date:
        raise HTTPException(422, "The birthday is before the pairing day")
    if body.birth_date > date.today():
        raise HTTPException(422, "Birth date can't be in the future")

    tags = [o.tag_number.strip() for o in body.offspring]
    if len(set(tags)) != len(tags):
        raise HTTPException(422, "Newborn tags must be different")
    for t in tags:
        ensure_tag_free(db, t)

    female = c.female
    for o, tag in zip(body.offspring, tags):
        baby = Animal(
            tag_number=tag,
            name=o.name,
            sex=o.sex,
            species=female.species,
            breed=female.breed,
            birth_date=body.birth_date,
            sire_id=c.male_id,
            dam_id=female.id,
        )
        db.add(baby)
        c.offspring.append(baby)

    c.status = CycleStatus.birthed
    c.birth_date = body.birth_date
    db.commit()  # one transaction: cycle + all newborns, or nothing
    db.refresh(c)
    return cycle_out(c)


@router.post("/cycles/{cycle_id}/close", response_model=schemas.CycleOut)
def close_cycle(cycle_id: int, body: schemas.CycleClose, db: Session = Depends(get_db)):
    c = _get_cycle(db, cycle_id)
    if c.status != CycleStatus.open:
        raise HTTPException(409, "Cycle is not open")
    if body.status not in (CycleStatus.failed, CycleStatus.closed):
        raise HTTPException(422, "Use the birth endpoint to record a birth")
    c.status = body.status
    if body.notes:
        c.notes = f"{c.notes}\n{body.notes}" if c.notes else body.notes
    db.commit()
    db.refresh(c)
    return cycle_out(c)


@router.delete("/cycles/{cycle_id}", status_code=204)
def delete_cycle(cycle_id: int, db: Session = Depends(get_db)):
    c = _get_cycle(db, cycle_id)
    if c.status == CycleStatus.birthed:
        raise HTTPException(409, "Can't delete a cycle with a recorded birth")
    db.delete(c)
    db.commit()
    return Response(status_code=204)


@router.get("/cycles", response_model=list[schemas.CycleOut])
def list_cycles(status: CycleStatus | None = CycleStatus.open, db: Session = Depends(get_db)):
    stmt = select(BreedingCycle).order_by(BreedingCycle.expected_birth_date)
    if status:
        stmt = stmt.where(BreedingCycle.status == status)
    return [cycle_out(c) for c in db.scalars(stmt).all()]


@router.get("/stats")
def stats(db: Session = Depends(get_db)):
    alive = Animal.status == AnimalStatus.alive
    count = lambda *w: db.scalar(select(func.count()).select_from(Animal).where(alive, *w))  # noqa: E731
    today = date.today()
    open_cycles = db.scalars(select(BreedingCycle).where(BreedingCycle.status == CycleStatus.open)).all()
    return {
        "total": count(),
        "females": count(Animal.sex == Sex.female),
        "males": count(Animal.sex == Sex.male),
        "open_cycles": len(open_cycles),
        "due_in_14_days": sum(1 for c in open_cycles if 0 <= (c.expected_birth_date - today).days <= 14),
        "overdue": sum(1 for c in open_cycles if c.expected_birth_date < today),
    }
