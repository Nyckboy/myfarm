import os
from datetime import date, timedelta

os.environ["DATABASE_URL"] = "sqlite:///./test_myfarm.db"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import Base, engine, get_db  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)
today = date.today()


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


def make(tag, sex, **kw):
    body = {"tag_number": tag, "sex": sex, "species": kw.pop("species", "sheep"), **kw}
    r = client.post("/api/animals", json=body)
    assert r.status_code == 201, r.text
    return r.json()


def test_create_and_search_by_tag():
    make("101", "female", birth_date=str(today - timedelta(days=685)))
    make("1010", "male")
    make("55", "male", name="Sultan")

    assert len(client.get("/api/animals", params={"q": "101"}).json()) == 2
    assert client.get("/api/animals", params={"q": "sult"}).json()[0]["tag_number"] == "55"
    a = client.get("/api/animals/by-tag/101").json()
    assert a["age_months"] == 22
    assert client.get("/api/animals/by-tag/999").status_code == 404


def test_duplicate_tag_rejected():
    make("7", "male")
    r = client.post("/api/animals", json={"tag_number": "7", "sex": "female", "species": "sheep"})
    assert r.status_code == 409


def test_parent_rules_and_lineage():
    sire = make("28", "male")
    dam = make("54", "female")
    goat = make("200", "male", species="goat")

    assert client.post("/api/animals", json={"tag_number": "x", "sex": "female", "species": "sheep",
                                             "sire_id": dam["id"]}).status_code == 422  # wrong sex
    assert client.post("/api/animals", json={"tag_number": "y", "sex": "female", "species": "sheep",
                                             "sire_id": goat["id"]}).status_code == 422  # wrong species

    kid = make("101", "female", sire_id=sire["id"], dam_id=dam["id"])
    detail = client.get(f"/api/animals/{kid['id']}").json()
    assert detail["sire"]["tag_number"] == "28" and detail["dam"]["tag_number"] == "54"
    assert [c["tag_number"] for c in client.get(f"/api/animals/{dam['id']}").json()["children"]] == ["101"]

    ped = client.get(f"/api/animals/{kid['id']}/pedigree").json()
    assert ped["sire"]["tag_number"] == "28"

    # loop: making 101 the sire of 28 is impossible anyway (female), so test dam loop
    r = client.patch(f"/api/animals/{dam['id']}", json={"dam_id": kid["id"]})
    assert r.status_code == 422


def test_breeding_cycle_to_birth():
    ram = make("28", "male")
    ewe = make("101", "female", breed="Merino")

    start = today - timedelta(days=147)
    r = client.post(f"/api/animals/{ewe['id']}/cycles", json={"male_id": ram["id"], "heat_date": str(start)})
    assert r.status_code == 201, r.text
    c = r.json()
    assert c["days_since_heat"] == 147
    assert c["days_until_birth"] == 3
    assert c["expected_birth_date"] == str(start + timedelta(days=150))

    # only one open cycle per female
    assert client.post(f"/api/animals/{ewe['id']}/cycles", json={"heat_date": str(today)}).status_code == 409
    # a boy can't start a pairing
    assert client.post(f"/api/animals/{ram['id']}/cycles", json={"heat_date": str(today)}).status_code == 422

    assert client.get(f"/api/animals/{ewe['id']}").json()["active_cycle"]["id"] == c["id"]
    assert client.get("/api/stats").json()["due_in_14_days"] == 1

    # birth with a taken tag fails and creates nothing
    bad = client.post(f"/api/cycles/{c['id']}/birth", json={
        "birth_date": str(today), "offspring": [{"tag_number": "28", "sex": "male"}]})
    assert bad.status_code == 409
    assert len(client.get("/api/animals").json()) == 2

    r = client.post(f"/api/cycles/{c['id']}/birth", json={
        "birth_date": str(today),
        "offspring": [{"tag_number": "300", "sex": "female"}, {"tag_number": "301", "sex": "male"}],
    })
    assert r.status_code == 200, r.text
    done = r.json()
    assert done["status"] == "birthed" and len(done["offspring"]) == 2

    baby = client.get("/api/animals/by-tag/300").json()
    assert baby["dam"]["tag_number"] == "101" and baby["sire"]["tag_number"] == "28"
    assert baby["breed"] == "Merino" and baby["age_months"] == 0
    assert client.get(f"/api/animals/{ewe['id']}").json()["active_cycle"] is None

    # new cycle allowed after birth
    assert client.post(f"/api/animals/{ewe['id']}/cycles", json={"heat_date": str(today)}).status_code == 201


def test_pairing_rules():
    retired = make("7", "female", status="dead")
    assert client.post(f"/api/animals/{retired['id']}/cycles", json={"heat_date": str(today)}).status_code == 422

    girl = make("8", "female")
    url = f"/api/animals/{girl['id']}/cycles"
    assert client.post(url, json={"heat_date": str(today + timedelta(days=1))}).status_code == 422

    pairing = client.post(url, json={"heat_date": str(today)}).json()
    early = {"birth_date": str(today - timedelta(days=1)), "offspring": [{"tag_number": "9", "sex": "male"}]}
    assert client.post(f"/api/cycles/{pairing['id']}/birth", json=early).status_code == 422


def test_close_failed_cycle():
    ewe = make("101", "female")
    c = client.post(f"/api/animals/{ewe['id']}/cycles", json={"heat_date": str(today - timedelta(days=30))}).json()
    r = client.post(f"/api/cycles/{c['id']}/close", json={"status": "failed", "notes": "no babies this time"})
    assert r.json()["status"] == "failed"
    assert client.get("/api/cycles").json() == []
    assert len(client.get("/api/cycles", params={"status": "failed"}).json()) == 1


def test_health_and_readiness():
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/ready").json() == {"ready": True}


def test_metrics_group_requests_by_route():
    animal = make("101", "female")
    client.get(f"/api/animals/{animal['id']}")
    client.get("/api/does-not-exist")
    text = client.get("/metrics").text
    assert 'route="/api/animals/{animal_id}",status="200"' in text
    assert f'route="/api/animals/{animal["id"]}"' not in text
    assert 'route="unknown",status="404"' in text


def test_metrics_count_crashes_as_errors():
    def broken():
        raise RuntimeError("database is down")

    app.dependency_overrides[get_db] = broken
    try:
        safe_client = TestClient(app, raise_server_exceptions=False)
        assert safe_client.get("/api/ready").status_code == 500
    finally:
        app.dependency_overrides.clear()
    assert 'route="/api/ready",status="500"' in client.get("/metrics").text
