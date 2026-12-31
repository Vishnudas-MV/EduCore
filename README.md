# EduCore — AI-Enabled School Management ERP

EduCore is a multi-tenant, role-based School Management ERP built with **React 19 + Vite 8 + Tailwind CSS v4**, **Node.js + Express 4 + TypeScript + MongoDB**, and a **Python + FastAPI** AI service backed by **PostgreSQL (`pgvector`)** and **Redis**.

## Quick Start

### Local Development
```bash
# 1. Backend (http://localhost:4000)
cd backend
npm install
npm run dev

# 2. Frontend (http://localhost:5174)
cd frontend
npm install
npm run dev
```

### Full Stack with Docker Compose
```bash
docker compose up --build
```
Services: `frontend` (`:5173`), `backend` (`:4000`), `ai-service` (`:8000`), `mongo` (`:27017`), `postgres` (`:5432`), `redis` (`:6379`).

## Verification Commands
```bash
# Backend typecheck, build, and tests
cd backend && npm run typecheck && npm run build && npm test

# Frontend production build
cd frontend && npm run build
```

## Documentation
All detailed documentation lives in [`docs/`](./docs/README.md):
- [Architecture & Tech Stack](./docs/ARCHITECTURE.md)
- [REST API Reference](./docs/API_REFERENCE.md) (plus live Swagger UI at `/api/docs`)
- [User Guide](./docs/USER_GUIDE.md)
- [Changelog](./docs/CHANGELOG.md)
- [Recommended Future Integrations](./docs/FUTURE_ROADMAP.md)
