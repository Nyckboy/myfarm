from __future__ import annotations

import enum
from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base

GESTATION_DAYS = {"sheep": 150, "goat": 150}


class Species(str, enum.Enum):
    sheep = "sheep"
    goat = "goat"


class Sex(str, enum.Enum):
    male = "male"
    female = "female"


class AnimalStatus(str, enum.Enum):
    alive = "alive"
    sold = "sold"
    dead = "dead"


class CycleStatus(str, enum.Enum):
    open = "open"          # heat logged, waiting
    birthed = "birthed"    # birth recorded
    failed = "failed"      # didn't take / aborted
    closed = "closed"      # closed manually


class Animal(Base):
    __tablename__ = "animals"
    __table_args__ = (UniqueConstraint("tag_number", name="uq_animal_tag"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    tag_number: Mapped[str] = mapped_column(String(32), index=True)
    name: Mapped[str | None] = mapped_column(String(64))
    species: Mapped[Species] = mapped_column(Enum(Species))
    breed: Mapped[str | None] = mapped_column(String(64))
    sex: Mapped[Sex] = mapped_column(Enum(Sex))
    birth_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[AnimalStatus] = mapped_column(Enum(AnimalStatus), default=AnimalStatus.alive)
    notes: Mapped[str | None] = mapped_column(Text)

    sire_id: Mapped[int | None] = mapped_column(ForeignKey("animals.id", ondelete="SET NULL"))
    dam_id: Mapped[int | None] = mapped_column(ForeignKey("animals.id", ondelete="SET NULL"))

    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    sire: Mapped[Animal | None] = relationship(remote_side=[id], foreign_keys=[sire_id])
    dam: Mapped[Animal | None] = relationship(remote_side=[id], foreign_keys=[dam_id])

    cycles: Mapped[list[BreedingCycle]] = relationship(
        back_populates="female",
        foreign_keys="BreedingCycle.female_id",
        order_by="BreedingCycle.heat_date.desc()",
        cascade="all, delete-orphan",
    )


class BreedingCycle(Base):
    __tablename__ = "breeding_cycles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    female_id: Mapped[int] = mapped_column(ForeignKey("animals.id", ondelete="CASCADE"), index=True)
    male_id: Mapped[int | None] = mapped_column(ForeignKey("animals.id", ondelete="SET NULL"))
    heat_date: Mapped[date] = mapped_column(Date)
    expected_birth_date: Mapped[date] = mapped_column(Date)
    status: Mapped[CycleStatus] = mapped_column(Enum(CycleStatus), default=CycleStatus.open)
    birth_date: Mapped[date | None] = mapped_column(Date)
    notes: Mapped[str | None] = mapped_column(Text)

    female: Mapped[Animal] = relationship(back_populates="cycles", foreign_keys=[female_id])
    male: Mapped[Animal | None] = relationship(foreign_keys=[male_id])
    offspring: Mapped[list[Animal]] = relationship(
        secondary="cycle_offspring", viewonly=False, order_by="Animal.tag_number"
    )


class CycleOffspring(Base):
    __tablename__ = "cycle_offspring"

    cycle_id: Mapped[int] = mapped_column(ForeignKey("breeding_cycles.id", ondelete="CASCADE"), primary_key=True)
    animal_id: Mapped[int] = mapped_column(ForeignKey("animals.id", ondelete="CASCADE"), primary_key=True)
