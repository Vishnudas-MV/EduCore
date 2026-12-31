import hashlib
import math
import os
import re
from typing import Any

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from app.providers import llm_provider

app = FastAPI(title="EduCore AI Service", version="1.0.0")

SERVICE_SECRET = os.getenv("AI_SERVICE_SECRET", "")
DATABASE_URL = os.getenv("DATABASE_URL", "")

# In-memory fallback store when DATABASE_URL is not configured (e.g. unit tests / lightweight dev)
_IN_MEMORY_CHUNKS: list[dict[str, Any]] = []


def verify_internal_secret(x_service_secret: str | None = Header(default=None)) -> None:
    if SERVICE_SECRET and x_service_secret != SERVICE_SECRET:
        raise HTTPException(status_code=401, detail="Invalid internal service secret")


def _simple_embed(text: str, dims: int = 64) -> list[float]:
    vec = [0.0] * dims
    for token in re.findall(r"[a-z0-9]+", text.lower()):
        idx = int(hashlib.sha256(token.encode()).hexdigest(), 16) % dims
        vec[idx] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def _cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"ok": True, "service": "educore-ai-service", "postgresConfigured": bool(DATABASE_URL)}


class FeedbackRequest(BaseModel):
    student_name: str
    assignment_title: str
    score: float
    max_score: float = 100
    answer: str = ""


@app.post("/ai/assignment-feedback", dependencies=[Depends(verify_internal_secret)])
async def draft_assignment_feedback(req: FeedbackRequest) -> dict[str, Any]:
    prompt = (
        f"Draft concise, constructive teacher feedback for {req.student_name} on '{req.assignment_title}' "
        f"(score {req.score}/{req.max_score}). Student answer: {req.answer[:500]}"
    )
    res = await llm_provider.generate_text(prompt)
    pct = round((req.score / req.max_score) * 100) if req.max_score > 0 else 0
    draft = res["text"] or (
        f"{req.student_name} scored {req.score}/{req.max_score} ({pct}%) on {req.assignment_title}. "
        + ("Strong mastery shown; keep up the clear reasoning." if pct >= 80 else "Review key concepts and practice similar problems.")
    )
    return {"draft": draft, "requiresTeacherApproval": True, "provider": res["provider"]}


class LessonPlanRequest(BaseModel):
    subject: str
    grade_level: str
    topic: str
    duration_minutes: int = 45
    outcomes: list[str] = Field(default_factory=list)


@app.post("/ai/lesson-plan", dependencies=[Depends(verify_internal_secret)])
async def draft_lesson_plan(req: LessonPlanRequest) -> dict[str, Any]:
    prompt = f"Create a {req.duration_minutes}-minute lesson plan for Grade {req.grade_level} {req.subject} on '{req.topic}'."
    res = await llm_provider.generate_text(prompt)
    plan = {
        "topic": req.topic,
        "subject": req.subject,
        "gradeLevel": req.grade_level,
        "durationMinutes": req.duration_minutes,
        "sections": [
            {"phase": "Warm-up", "minutes": 5, "activity": f"Quick recap and hook question on {req.topic}"},
            {"phase": "Direct Instruction", "minutes": 15, "activity": f"Core concepts and worked examples for {req.topic}"},
            {"phase": "Guided Practice", "minutes": 15, "activity": "Collaborative problem solving in pairs"},
            {"phase": "Exit Ticket", "minutes": max(5, req.duration_minutes - 35), "activity": "3-minute formative check"},
        ],
        "outcomes": req.outcomes or [f"Understand and apply {req.topic}"],
        "aiNotes": res["text"] or "Generated structured lesson template ready for teacher review.",
    }
    return {"draft": plan, "requiresTeacherApproval": True, "provider": res["provider"]}


class QuestionPaperRequest(BaseModel):
    subject: str
    grade_level: str
    topics: list[str]
    total_marks: int = 50
    distribution: dict[str, int] = Field(default_factory=lambda: {"easy": 30, "medium": 50, "hard": 20})


@app.post("/ai/question-paper", dependencies=[Depends(verify_internal_secret)])
async def generate_question_paper(req: QuestionPaperRequest) -> dict[str, Any]:
    sections = []
    for diff, pct in req.distribution.items():
        marks = round(req.total_marks * (pct / 100))
        topic = req.topics[0] if req.topics else req.subject
        sections.append(
            {
                "difficulty": diff,
                "allocatedMarks": marks,
                "samplePrompt": f"[{diff.upper()}] Explain and solve a key problem in {topic} ({marks} marks).",
            }
        )
    return {
        "subject": req.subject,
        "gradeLevel": req.grade_level,
        "totalMarks": req.total_marks,
        "sections": sections,
        "requiresTeacherApproval": True,
    }


class RagIngestRequest(BaseModel):
    institution_id: str
    doc_id: str
    title: str
    content: str
    visibility: str = "all"


@app.post("/ai/rag/ingest", dependencies=[Depends(verify_internal_secret)])
async def rag_ingest(req: RagIngestRequest) -> dict[str, Any]:
    words = req.content.split()
    chunk_size = 120
    chunks = [" ".join(words[i : i + chunk_size]) for i in range(0, max(1, len(words)), chunk_size)]
    for idx, chunk in enumerate(chunks):
        _IN_MEMORY_CHUNKS.append(
            {
                "institution_id": req.institution_id,
                "doc_id": req.doc_id,
                "title": req.title,
                "visibility": req.visibility,
                "chunk_index": idx,
                "content": chunk,
                "embedding": _simple_embed(chunk),
            }
        )
    return {"ok": True, "chunksIndexed": len(chunks)}


class RagQueryRequest(BaseModel):
    institution_id: str
    role: str
    question: str
    top_k: int = 4


@app.post("/ai/rag/query", dependencies=[Depends(verify_internal_secret)])
async def rag_query(req: RagQueryRequest) -> dict[str, Any]:
    q_vec = _simple_embed(req.question)
    allowed_vis = {"all"} if req.role in {"student", "parent"} else {"all", "staff"}
    candidates = [
        c
        for c in _IN_MEMORY_CHUNKS
        if c["institution_id"] == req.institution_id and c["visibility"] in allowed_vis
    ]
    scored = sorted(candidates, key=lambda c: _cosine(q_vec, c["embedding"]), reverse=True)[: req.top_k]
    citations = [{"docId": c["doc_id"], "title": c["title"], "excerpt": c["content"][:220]} for c in scored]
    answer = (
        "Based on school documents: " + " ".join(c["excerpt"] for c in citations[:2])
        if citations
        else "No matching school policy or curriculum documents were found for your question."
    )
    return {"answer": answer, "citations": citations}


class NLAnalyticsRequest(BaseModel):
    institution_id: str
    question: str


@app.post("/ai/nl-analytics", dependencies=[Depends(verify_internal_secret)])
async def nl_analytics(req: NLAnalyticsRequest) -> dict[str, Any]:
    q = req.question.lower()
    # Strictly allow-listed, parameterized read-only query templates (no arbitrary SQL execution)
    if "attendance" in q or "below" in q:
        m = re.search(r"(\d{1,3})\s*%?", q)
        threshold = min(100, max(0, int(m.group(1)))) if m else 75
        return {
            "intent": "low_attendance",
            "parameters": {"institution_id": req.institution_id, "threshold": threshold},
            "sqlPreview": "SELECT student_id, student_name, attendance_rate FROM analytics_student_snapshots WHERE institution_id = $1 AND attendance_rate < $2 ORDER BY attendance_rate ASC;",
            "readOnly": True,
        }
    if "fee" in q or "outstanding" in q or "unpaid" in q:
        return {
            "intent": "outstanding_fees",
            "parameters": {"institution_id": req.institution_id},
            "sqlPreview": "SELECT student_id, balance, status FROM finance_invoices WHERE institution_id = $1 AND status != 'paid';",
            "readOnly": True,
        }
    return {
        "intent": "performance_overview",
        "parameters": {"institution_id": req.institution_id},
        "sqlPreview": "SELECT class_name, AVG(average_score) AS avg_score, AVG(attendance_rate) AS avg_attendance FROM analytics_student_snapshots WHERE institution_id = $1 GROUP BY class_name;",
        "readOnly": True,
    }


class OcrExtractRequest(BaseModel):
    document_type: str = "certificate"
    raw_text: str


@app.post("/ai/ocr/extract", dependencies=[Depends(verify_internal_secret)])
async def ocr_extract(req: OcrExtractRequest) -> dict[str, Any]:
    text = req.raw_text.strip()
    name_match = re.search(r"(?:Name|Student)\s*[:\-]\s*([A-Za-z ]{2,60})", text, re.IGNORECASE)
    dob_match = re.search(r"(?:DOB|Birth)\s*[:\-]\s*(\d{4}-\d{2}-\d{2}|\d{2}/\d{2}/\d{4})", text, re.IGNORECASE)
    adm_match = re.search(r"(?:Admission|ID|Reg)\s*(?:No)?\s*[:\-]\s*([A-Z0-9-]+)", text, re.IGNORECASE)
    return {
        "documentType": req.document_type,
        "requiresHumanReview": True,
        "extracted": {
            "studentName": name_match.group(1).strip() if name_match else "",
            "dateOfBirth": dob_match.group(1).strip() if dob_match else "",
            "admissionNo": adm_match.group(1).strip() if adm_match else "",
            "rawTextPreview": text[:500],
        },
    }
