# EduCore Changelog

All notable changes across Phases 1–6 and UI/UX refinements.

> **Core Invariant:** Marks, attendance, fee balances, and official student records always originate from and are persisted in the structured database. AI services assist with drafting, search, and read-only analytics without inventing or mutating official records.

## UI & Dashboard Refinement (Latest)
- **Fixed Viewport & Scrollable Sidebar:** Locked the desktop app shell to `h-dvh overflow-hidden` in `Layout.jsx` so the sidebar background and top header never overflow; sidebar navigation items scroll smoothly inside `.no-scrollbar`, and only `<main>` scrolls vertically.
- **Gemini-Style `Ask EduCore` Search:** Added `SchoolSearchBar.tsx` across all role dashboards (`Today.jsx`, `TeacherToday.jsx`, `MyWeek.jsx`, `RolePortal.jsx`) for natural-language policy and school-record lookup without technical jargon.
- **User-Friendly Insights & Documents:** Renamed the `AI` navigation item to `Insights` and simplified `AiAssistant.tsx` and `VirtualClasses.tsx` labels for non-technical school users.
- **Documentation Consolidation:** Centralized all up-to-date documentation into `docs/` and removed outdated root-level markdown files.

## Phase 6 — Docker Compose & CI/CD
- Added `postgres` (`pgvector/pgvector:pg17`), `redis` (`redis:7-alpine`), and `ai-service` to `docker-compose.yml` with healthchecks.
- Added `ai-service` Python 3.12 + `pytest` job to `.github/workflows/ci.yml`.

## Phase 5 — Knowledge Assistant & Natural-Language Analytics
- Implemented tenant- and role-scoped document search (`POST /api/ai/rag/query`) with source citations.
- Implemented read-only natural-language analytics (`POST /api/ai/nl-analytics`) querying structured attendance, fee, and student records.

## Phase 4 — Virtual Classrooms & Document Intelligence
- Added `VirtualSession` (`virtual-classes`) with VideoSDK room tokens, student join attendance tracking, and transcription job queueing.
- Added `SchoolDocument` (`documents`) with OCR field extraction, human verification (`POST /api/documents/:id/verify`), and automatic indexing for policies, curriculum guides, and circulars.

## Phase 3 — FastAPI AI Service & Analytics Foundation
- Created `ai-service/` (Python + FastAPI) with multi-provider LLM abstraction (`providers.py`: Gemini, OpenAI-compatible, deterministic fallback).
- Added `postgres/init.sql` with `pgvector` (`analytics_student_snapshots`, `rag_chunks`).
- Added Express AI gateway (`aiGateway.service.ts`), queue service (`queue.service.ts`), assignment feedback/lesson plan/question paper drafts, timetable conflict detection, and early-warning student indicators.

## Phase 2 — Role Portals, Finance, Library & Communication
- Added Finance (`FeeStructure`, `Invoice`, partial/full payments, receipts, financial summary, parent child-scoped access).
- Added Library (`Book`, `BookLoan`, catalog search, issue/return with fines, reservations).
- Added Communication (`Message`, `Meeting`, `Notification`, low-attendance alerts, and multi-year student learning progress).
- Added frontend pages `Finance.tsx`, `Library.tsx`, and `Messages.tsx`.

## Phase 1 — Core ERP Expansion, Super Admin & Governance
- Extended `AuditLog` with field-level `changes[]` (before/after diffs) and `reason`.
- Added `Institution` model and Super Admin onboarding, subscription management, and platform audit logs (`SuperAdmin.tsx`).
- Added `Department`, `Subject`, `GradingScheme`, `Term`, `Curriculum`, `Exam`, `QuestionBankItem`, and `Academics.tsx`.
- Added configurable approval `WorkflowConfig` / `WorkflowRequest` engine (`Workflows.tsx`) and student promotion, withdrawal, and academic-year rollover.
- Enabled TypeScript in `frontend/tsconfig.json`.
