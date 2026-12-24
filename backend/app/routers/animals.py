from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import schemas
from ..db import get_db
from ..models import Animal, AnimalStatus, BreedingCycle, Sex, Species
from ..services import (
    cycle_out,
    ensure_tag_free,
    get_animal_or_404,
    open_cycle,
    to_out,
    to_ref,
    validate_parents,
)

router = APIRouter(prefix="/api/animals", tags=["animals"])


@router.get("", response_model=list[schemas.AnimalOut])
def list_animals(
    q: str | None = Query(None, description="Tag number or name"),
    species: Species | None = None,
    sex: Sex | None = None,
    status: AnimalStatus | None = None,
    db: Session = Depends(get_db),
):
    stmt = select(Animal)
    if q:
        q = q.strip()
        stmt = stmt.where(or_(Animal.tag_number.startswith(q), Animal.name.ilike(f"%{q}%")))
    if species:
        stmt = stmt.where(Animal.species == species)
    if sex:
        stmt = stmt.where(Animal.sex == sex)
    if status:
        stmt = stmt.where(Animal.status == status)
    # Sort tags numerically when they are numbers ("2" before "10").
    animals = db.scalars(stmt).all()
    animals.sort(key=lambda a: (not a.tag_number.isdigit(), int(a.tag_number) if a.tag_number.isdigit() else 0, a.tag_number))
    return [to_out(a) for a in animals]


@router.get("/by-tag/{tag}", response_model=schemas.AnimalOut)
def get_by_tag(tag: str, db: Session = Depends(get_db)):
    animal = db.scalar(select(Animal).where(Animal.tag_number == tag.strip()))
    if animal is None:
        raise HTTPException(404, f"No animal with tag {tag}")
    return to_out(animal)


@router.get("/{animal_id}", response_model=schemas.AnimalDetail)
def get_animal(animal_id: int, db: Session = Depends(get_db)):
    a = get_animal_or_404(db, animal_id)
    children = db.scalars(
        select(Animal).where(or_(Animal.sire_id == a.id, Animal.dam_id == a.id)).order_by(Animal.birth_date.desc())
    ).all()
    active = open_cycle(a)
    return schemas.AnimalDetail(
        **to_out(a).model_dump(),
        children=[to_ref(c) for c in children],
        active_cycle=cycle_out(active) if active else None,
    )


@router.post("", response_model=schemas.AnimalOut, status_code=201)
def create_animal(body: schemas.AnimalCreate, db: Session = Depends(get_db)):
    body.tag_number = body.tag_number.strip()
    ensure_tag_free(db, body.tag_number)
    validate_parents(db, None, body.species, body.sire_id, body.dam_id)
    animal = Animal(**body.model_dump())
    db.add(animal)
    db.commit()
    db.refresh(animal)
    return to_out(animal)


@router.patch("/{animal_id}", response_model=schemas.AnimalOut)
def update_animal(animal_id: int, body: schemas.AnimalUpdate, db: Session = Depends(get_db)):
    a = get_animal_or_404(db, animal_id)
    data = body.model_dump(exclude_unset=True)
    if "tag_number" in data and data["tag_number"]:
        data["tag_number"] = data["tag_number"].strip()
        ensure_tag_free(db, data["tag_number"], exclude_id=a.id)
    species = data.get("species", a.species)
    validate_parents(db, a.id, species, data.get("sire_id", a.sire_id), data.get("dam_id", a.dam_id))
    for k, v in data.items():
        setattr(a, k, v)
    db.commit()
    db.refresh(a)
    return to_out(a)


@router.delete("/{animal_id}", status_code=204)
def delete_animal(animal_id: int, db: Session = Depends(get_db)):
    a = get_animal_or_404(db, animal_id)
    db.delete(a)
    db.commit()
    return Response(status_code=204)


def _pedigree(db: Session, animal: Animal | None, depth: int) -> schemas.PedigreeNode | None:
    if animal is None:
        return None
    return schemas.PedigreeNode(
        id=animal.id,
        tag_number=animal.tag_number,
        name=animal.name,
        sex=animal.sex,
        breed=animal.breed,
        sire=_pedigree(db, animal.sire, depth - 1) if depth > 0 else None,
        dam=_pedigree(db, animal.dam, depth - 1) if depth > 0 else None,
    )


@router.get("/{animal_id}/pedigree", response_model=schemas.PedigreeNode)
def pedigree(animal_id: int, depth: int = Query(3, ge=1, le=6), db: Session = Depends(get_db)):
    return _pedigree(db, get_animal_or_404(db, animal_id), depth)


@router.get("/{animal_id}/cycles", response_model=list[schemas.CycleOut])
def animal_cycles(animal_id: int, db: Session = Depends(get_db)):
    a = get_animal_or_404(db, animal_id)
    col = BreedingCycle.female_id if a.sex == Sex.female else BreedingCycle.male_id
    cycles = db.scalars(select(BreedingCycle).where(col == a.id).order_by(BreedingCycle.heat_date.desc())).all()
    return [cycle_out(c) for c in cycles]
