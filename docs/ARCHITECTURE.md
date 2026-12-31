# EduCore Architecture & Tech Stack

## System Architecture

```mermaid
flowchart LR
    Web["Frontend (React 19 + Vite 8 + Tailwind v4)"] -->|"/api (HTTP-only JWT Cookie)"| API["Backend ERP (Node.js + Express 4 + TS)"]
    API -->|"Primary OLTP Records"| Mongo["MongoDB 8.0 (Mongoose)"]
    API -->|"X-Service-Secret"| AI["AI Service (Python 3.12 + FastAPI)"]
    API -->|"Async Jobs"| Redis["Redis 7"]
    AI -->|"Vector Search & Analytics"| PG["PostgreSQL 17 + pgvector"]
```

## Core Principles

1. **Database as System of Record:** Marks, attendance, fee balances, and student records are always stored in and served from MongoDB. AI services never invent or directly mutate official records.
2. **Human-in-the-Loop AI:** AI-generated assignment feedback, lesson plans, question papers, and OCR document extractions require teacher/staff review and explicit approval before becoming official.
3. **Multi-Tenant & Role-Based Isolation:** Every query and document is scoped by `institutionId` and validated against the user's role (`super_admin`, `admin`, `teacher`, `student`, `parent`, `accountant`, `librarian`).

## Verified Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19 (`^19.2.8`), TypeScript + JSX, Vite 8 (`^8.3.0`), React Router 8 (`^8.4.0`), TanStack Query (`^5.108.9`), Tailwind CSS v4 (`^4.3.3`), Lucide Icons |
| **Backend ERP** | Node.js 22+, Express 4 (`^4.21.2`), TypeScript (`^5.8.2`), Zod (`^3.24.2`), JWT (`jsonwebtoken`), `bcryptjs`, Helmet, Rate Limiting, Swagger/OpenAPI 3.0.3 |
| **AI Microservice** | Python 3.12, FastAPI, Pydantic, `google-genai` (Gemini primary + OpenAI-compatible + deterministic fallback), `httpx`, `psycopg`, `pgvector`, `pytest` |
| **Databases & Cache** | MongoDB 8.0 + Mongoose (`^8.13.2`), PostgreSQL 17 + `pgvector`, Redis 7 |
| **Testing & DevOps** | Vitest + Supertest + `mongodb-memory-server`, Pytest, Docker & Docker Compose, GitHub Actions CI/CD |

## Directory Structure

- `frontend/` — React 19 SPA (`src/pages/`, `src/components/`, `src/lib/`)
- `backend/` — Express TypeScript API (`src/models/`, `src/controllers/`, `src/routes/`, `src/services/`, `src/validators/`, `src/__tests__/`)
- `ai-service/` — Python FastAPI microservice (`app/main.py`, `app/providers.py`, `tests/`)
- `postgres/` — `init.sql` enabling `pgvector` and creating analytics & vector tables
- `docs/` — Project documentation, API reference, user guide, and changelog
