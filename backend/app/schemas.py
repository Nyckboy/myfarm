from __future__ import annotations

from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from .models import AnimalStatus, CycleStatus, Sex, Species


# ---------- animals ----------
class AnimalBase(BaseModel):
    tag_number: str = Field(min_length=1, max_length=32)
    name: str | None = None
    species: Species
    breed: str | None = None
    sex: Sex
    birth_date: date | None = None
    status: AnimalStatus = AnimalStatus.alive
    notes: str | None = None
    sire_id: int | None = None
    dam_id: int | None = None


class AnimalCreate(AnimalBase):
    pass


class AnimalUpdate(BaseModel):
    tag_number: str | None = Field(default=None, min_length=1, max_length=32)
    name: str | None = None
    species: Species | None = None
    breed: str | None = None
    sex: Sex | None = None
    birth_date: date | None = None
    status: AnimalStatus | None = None
    notes: str | None = None
    sire_id: int | None = None
    dam_id: int | None = None


class AnimalRef(BaseModel):
    """Small card used for parents, children, mates."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    tag_number: str
    name: str | None
    sex: Sex
    breed: str | None
    species: Species


class AnimalOut(AnimalBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    age_months: int | None
    sire: AnimalRef | None = None
    dam: AnimalRef | None = None


class AnimalDetail(AnimalOut):
    children: list[AnimalRef] = []
    active_cycle: CycleOut | None = None


class PedigreeNode(BaseModel):
    id: int
    tag_number: str
    name: str | None
    sex: Sex
    breed: str | None
    sire: PedigreeNode | None = None
    dam: PedigreeNode | None = None


# ---------- breeding ----------
class CycleCreate(BaseModel):
    male_id: int | None = None
    heat_date: date
    notes: str | None = None


class OffspringIn(BaseModel):
    tag_number: str = Field(min_length=1, max_length=32)
    sex: Sex
    name: str | None = None


class BirthIn(BaseModel):
    birth_date: date
    offspring: list[OffspringIn] = Field(min_length=1, max_length=6)


class CycleClose(BaseModel):
    status: CycleStatus = CycleStatus.failed
    notes: str | None = None


class CycleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    female: AnimalRef
    male: AnimalRef | None
    heat_date: date
    expected_birth_date: date
    status: CycleStatus
    birth_date: date | None
    notes: str | None
    days_since_heat: int
    days_until_birth: int | None
    offspring: list[AnimalRef] = []


AnimalDetail.model_rebuild()
