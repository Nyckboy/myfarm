"""Fill the database with a starter farm.  Run:  python seed.py  (add --reset to wipe first)"""
import sys
from datetime import date, timedelta

from app.db import Base, SessionLocal, engine
from app.models import Animal, AnimalStatus, BreedingCycle, CycleStatus, Sex, Species
from app.services import expected_birth

today = date.today()
d = lambda days_ago: today - timedelta(days=days_ago)  # noqa: E731

if "--reset" in sys.argv:
    Base.metadata.drop_all(bind=engine)
Base.metadata.create_all(bind=engine)

db = SessionLocal()
if db.query(Animal).count():
    print("Database already has animals. Use --reset to start over.")
    sys.exit(0)


def add(tag, sex, species=Species.sheep, breed="Merino", born=None, sire=None, dam=None, name=None, status=AnimalStatus.alive):
    a = Animal(tag_number=tag, sex=sex, species=species, breed=breed, birth_date=born,
               sire_id=sire.id if sire else None, dam_id=dam.id if dam else None, name=name, status=status)
    db.add(a)
    db.flush()
    return a


# Grandparents
g1 = add("5", Sex.male, born=d(365 * 6), name="Atlas")
g2 = add("9", Sex.female, born=d(365 * 6))
g3 = add("12", Sex.male, born=d(365 * 5))
g4 = add("14", Sex.female, born=d(365 * 5), status=AnimalStatus.dead)

# Parents
ram28 = add("28", Sex.male, born=d(365 * 3), sire=g1, dam=g2, name="Sultan")
ewe54 = add("54", Sex.female, born=d(365 * 3 + 40), sire=g3, dam=g4)
ram31 = add("31", Sex.male, born=d(365 * 2), sire=g3, dam=g2)

# Number 101: 22 months old, dad 28, mom 54
ewe101 = add("101", Sex.female, born=d(670), sire=ram28, dam=ewe54)
ewe102 = add("102", Sex.female, born=d(640), sire=ram31, dam=ewe54)
ewe103 = add("103", Sex.female, born=d(600), sire=ram28, dam=g2)

# A few goats
buck = add("200", Sex.male, species=Species.goat, breed="Alpine", born=d(900), name="Bouzid")
doe1 = add("201", Sex.female, species=Species.goat, breed="Alpine", born=d(800))
doe2 = add("202", Sex.female, species=Species.goat, breed="Alpine", born=d(500), sire=buck, dam=doe1)


def cycle(female, male, days_ago, status=CycleStatus.open):
    c = BreedingCycle(female_id=female.id, male_id=male.id if male else None, heat_date=d(days_ago),
                      expected_birth_date=expected_birth(female.species, d(days_ago)), status=status)
    db.add(c)
    db.flush()
    return c


# Pairings in progress: 101 is almost there, 102 just started, goat 202 is late
cycle(ewe101, ram28, 147)
cycle(ewe102, ram31, 20)
cycle(doe2, buck, 156)

# A finished pairing with twins for number 54
past = cycle(ewe54, ram28, 400, status=CycleStatus.birthed)
past.birth_date = d(250)
for tag, sex in (("150", Sex.female), ("151", Sex.male)):
    baby = add(tag, sex, born=d(250), sire=ram28, dam=ewe54)
    past.offspring.append(baby)

db.commit()
print(f"Seeded {db.query(Animal).count()} animals and {db.query(BreedingCycle).count()} pairings.")
