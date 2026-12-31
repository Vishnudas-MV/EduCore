# EduCore Documentation

Welcome to the **EduCore — AI-Enabled School Management ERP** documentation.

## Documentation Index

- **[Architecture & Tech Stack](./ARCHITECTURE.md)** — System design, services (`frontend`, `backend`, `ai-service`), databases (`MongoDB`, `PostgreSQL + pgvector`, `Redis`), security, and data integrity rules.
- **[API Reference](./API_REFERENCE.md)** — Complete REST API endpoints by module (Auth, Core ERP, Super Admin, Academics, Workflows, Finance, Library, Communication, Virtual Classes, Documents, and Insights). Interactive Swagger UI is also available at `/api/docs`.
- **[User Guide](./USER_GUIDE.md)** — Role-by-role guide for Super Admins, Principals/Admins, Teachers, Students, Parents, Accountants, and Librarians, including the `Ask EduCore` dashboard search.
- **[Changelog](./CHANGELOG.md)** — Full record of all implemented phases (Phases 1–6) and UI/UX updates.
- **[Future Integrations](./FUTURE_ROADMAP.md)** — Recommended next integrations for production (payment gateways, SMS/email/push, object storage, SSO/2FA, hardware attendance).

## Quick Overview

- **For School Clients:** EduCore unifies school administration, academics, attendance, exams, fees, library, parent-teacher communication, live virtual classes, and smart `Ask EduCore` search in one role-based platform.
- **Core Invariant:** Official marks, attendance, fee balances, and student records always live in and are served from the structured database. AI assists with drafting, search, and read-only analytics—it never invents or mutates official records.
