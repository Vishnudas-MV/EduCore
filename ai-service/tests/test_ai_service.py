from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["ok"] is True


def test_rag_tenant_isolation_and_nl_readonly():
    client.post(
        "/ai/rag/ingest",
        json={
            "institution_id": "inst-a",
            "doc_id": "doc-1",
            "title": "Attendance Policy",
            "content": "Students must maintain at least 75 percent attendance.",
            "visibility": "all",
        },
    )
    res_a = client.post("/ai/rag/query", json={"institution_id": "inst-a", "role": "student", "question": "attendance policy"})
    assert res_a.status_code == 200
    assert len(res_a.json()["citations"]) == 1

    res_b = client.post("/ai/rag/query", json={"institution_id": "inst-b", "role": "student", "question": "attendance policy"})
    assert res_b.status_code == 200
    assert len(res_b.json()["citations"]) == 0

    nl = client.post("/ai/nl-analytics", json={"institution_id": "inst-a", "question": "Which students have attendance below 75%?"})
    assert nl.status_code == 200
    assert nl.json()["readOnly"] is True
    assert nl.json()["intent"] == "low_attendance"
    assert nl.json()["parameters"]["threshold"] == 75
