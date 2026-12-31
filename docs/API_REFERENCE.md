# EduCore REST API Reference

Base path: `/api` · Interactive OpenAPI docs: `/api/docs` · OpenAPI JSON: `/api/docs.json`

All protected routes require authentication via the `educore_token` HTTP-only cookie or `Authorization: Bearer <token>` header.

## Health & Auth
- `GET /health`, `GET /health/ready` — Service and MongoDB readiness checks
- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `PUT /auth/profile`, `POST /auth/change-password`

## Super Admin (Platform Control)
- `GET /super-admin/institutions` — List all onboarded schools
- `POST /super-admin/institutions` — Onboard a school (and optional initial admin with one-time password)
- `PUT /super-admin/institutions/:id` — Update subscription plan, limits, or active status
- `GET /super-admin/audit-logs` — Platform-wide audit trail across tenants

## School Administration & Configuration
- `GET/POST /academic-years`, `PUT /academic-years/:id/activate`, `POST /academic-years/rollover`
- `GET/POST/DELETE /admin/departments`
- `GET/POST/DELETE /admin/subjects`
- `GET/POST /admin/grading-schemes`
- `GET/POST /admin/terms`
- `GET/PUT /admin/settings` — Institution settings (timezone, attendance threshold, approval gates)
- `GET /audit-logs` — Tenant-scoped field-level audit logs

## Students, Teachers, Classes & Attendance
- `GET /today`, `GET /today/teacher`
- `GET/POST /students`, `GET/PUT/DELETE /students/:id`, `POST /students/:id/promote`, `POST /students/:id/withdraw`, `GET /students/:id/progress`
- `GET/POST /teachers`, `PUT/DELETE /teachers/:id`
- `GET/POST /classes`, `GET/PUT/DELETE /classes/:id`, `PUT /classes/:id/seats`
- `GET/POST /classes/lessons`, `DELETE /classes/lessons/:id`
- `GET/PUT /attendance/:classId`, `GET /attendance/alerts/low`

## Academics, Exams & Approval Workflows
- `GET/POST /curriculum`, `PUT /curriculum/:id/units/:unitId/toggle`
- `GET/POST /exams`, `PUT /exams/:id/marks`, `POST /exams/:id/publish`
- `GET/POST/DELETE /question-bank`
- `GET/POST /assignments`, `DELETE /assignments/:id`, `GET/PUT /assignments/:id/marks`, `POST /assignments/:id/hand-in`
- `GET /reports/class/:classId`, `GET/PUT /reports/:studentId`, `POST /reports/:studentId/comment`
- `GET/PUT /workflows/configs`, `GET/POST /workflows/requests`, `POST /workflows/requests/:id/decide`

## Finance & Library
- `GET/POST /finance/fee-structures`
- `GET/POST /finance/invoices`, `POST /finance/invoices/:id/payments`, `GET /finance/reports/summary`
- `GET/POST /library/books`, `POST /library/books/:id/reserve`
- `GET /library/loans`, `POST /library/loans/issue`, `POST /library/loans/:id/return`

## Communication, Virtual Classes, Documents & Insights
- `GET/POST /notices`, `DELETE /notices/:id`, `GET/POST /events`, `DELETE /events/:id`
- `GET/POST /messages`, `GET/POST /meetings`
- `GET/POST /notifications`, `PUT /notifications/:id/read`
- `GET/POST /virtual-classes`, `POST /virtual-classes/:id/join`, `POST /virtual-classes/:id/end`
- `GET/POST /documents`, `POST /documents/:id/verify`
- `POST /ai/assignment-feedback`, `POST /ai/lesson-plan`, `POST /ai/question-paper`
- `GET /ai/timetable-conflicts`, `GET /analytics/early-warning`
- `POST /ai/rag/query`, `POST /ai/nl-analytics`
