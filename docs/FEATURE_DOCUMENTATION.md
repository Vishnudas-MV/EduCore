# EduCore — Feature Documentation & Architecture Reference

This document summarizes the existing and newly implemented features, role-wise capabilities, API endpoints, and database relationships in **EduCore**.

---

## 1. Role-Wise Feature Matrix

### Principal / Super Admin (`admin`, `super_admin`)
| Navigation | Route | Capabilities |
| --- | --- | --- |
| **Today** | `/` | Daily school overview, live period status, attendance gauge, class timetable board, calendar (add/remove events, exams, holidays), subject averages, and students needing attention |
| **Classes** | `/classes` | Full Class Management: view all classes with live student/teacher/lesson counts, search, filter by Active/Archived, sort by Name/Students/Capacity, create/edit classes (`name`, `code`, `section`, `room`, `capacity`, `academicYear`, `homeroom`, `subjects`, `description`, `status`), view class details (assigned teachers & enrolled students), archive/restore, and safe delete with dependency checks |
| **Students** | `/students`, `/students/:id` | Search & filter by class, register students with one-time generated passwords, dynamic class capacity checks, edit profile/class/guardian (class transfer), remove student (cascades submissions, report cards, and parent link) |
| **Teachers** | `/teachers` | View faculty cards (subject, homeroom, weekly lessons), create teachers with one-time passwords, edit details, and remove teachers |
| **Timetable** | `/timetable` | Class-specific weekly grids, add classes, add/remove lessons with automatic teacher and class period-clash detection |
| **Attendance** | `/attendance/:classId?` | Interactive 24-seat classroom seating plan, tap-to-cycle `Present / Late / Absent`, mark remaining present, move/swap seats, navigate previous/next school days |
| **Reports** | `/reports/:classId?/:studentId?` | Review term report cards by class/student, stream grounded/AI comments (`Warm`, `Direct`, `Short`), edit manually, and approve |
| **Notices** | `/notices` | Publish notices for **Everyone**, **Teachers**, or a specific class; delete any notice |
| **Admin** | `/school` | Manage **Academic years** (list, create, set active current year) and inspect **Audit logs** of all write operations |
| **My profile** | `/profile` | Accessible from TopBar user chip: view role/account info, pick avatar, edit personal/contact details, and change password |

### Teacher (`teacher`)
| Navigation | Route | Capabilities |
| --- | --- | --- |
| **Today** | `/` | Current/next lesson, papers waiting to be marked, weekly schedule board, open assignments, subject averages, students needing attention, and calendar |
| **Attendance** | `/attendance/:classId?` | Mark attendance and arrange seats for assigned classes |
| **Assignments** | `/assignments`, `/assignments/:id` | Create assignments for assigned classes, open marking sheet, view student answers, enter numeric marks, write/edit **feedback**, view live class average and A–F distribution, delete own assignments |
| **Reports** | `/reports/:classId?/:studentId?` | Generate, edit, and approve report cards for students in assigned classes |
| **Students** | `/students`, `/students/:id` | View assigned students, attendance history, and subject marks (read-only) |
| **Notices** | `/notices` | View school/staff/class notices; publish notices to assigned classes |
| **My profile** | `/profile` | View employee ID, subject, and assigned classes; edit personal details, qualification, specialization, department, avatar, and change password |

### Student (`student`)
| Navigation | Route | Capabilities |
| --- | --- | --- |
| **My week** | `/` | Current/next lesson, attendance percentage ring and recent days strip, weekly timetable, assignments to hand in, latest marks, subject petal chart, and calendar |
| **Assignments** | `/assignments` | Filter across **To do**, **Handed in**, and **Marked**; submit/revise answers; view marks and teacher feedback |
| **Report card** | `/report` | View term report card and print / save as PDF |
| **Notices** | `/notices` | View **Everyone** and own-class notices |
| **My profile** | `/profile` | View class, admission number, and guardian details; edit permitted personal details, avatar, and change password |

### Support Roles (`parent`, `accountant`, `librarian`)
- **Home** (`/`) — Parents view linked children and averages; Accountants & Librarians see portal readiness status; all three view `audience: 'everyone'` school notices.
- **Notices** (`/notices`) — Read-only school-wide notices.
- **My profile** (`/profile`) — Edit personal details, avatar, and change password.

---

## 2. Key API Endpoints

### Authentication & Profile
- `POST /api/auth/login` — Authenticate with email + password; sets HTTP-only JWT cookie (`educore_token`).
- `POST /api/auth/logout` — Clears session cookie.
- `GET /api/auth/me` — Returns current user with class/assigned-class context and profile fields (never `passwordHash`).
- `PUT /api/auth/profile` — Updates **only** the authenticated user's permitted profile fields; protected fields (`role`, `roles`, `classId`, `seat`, `isActive`, `institutionId`, `passwordHash`) cannot be modified.
- `POST /api/auth/change-password` — Requires `currentPassword` verification and `newPassword` (min 8 chars).

### Class Management & Timetable
- `GET /api/classes` — Lists classes scoped by role with live `students`, `teachers`, `lessons`, `academicYear`, `subjects`, `code`, `section`, `capacity`, `description`, `status`.
- `GET /api/classes/:id` — Returns full class detail including assigned teachers and enrolled students.
- `POST /api/classes` — Admin/Super Admin only; validates unique name, homeroom teacher, and academic year.
- `PUT /api/classes/:id` — Admin/Super Admin only; updates class metadata, subjects, academic year, homeroom, capacity, or archive status.
- `DELETE /api/classes/:id` — Admin/Super Admin only; blocks deletion (`409 Conflict`) if dependent students, lessons, assignments, or attendance records exist.
- `GET /api/classes/lessons`, `POST /api/classes/lessons`, `DELETE /api/classes/lessons/:id` — Weekly timetable with clash detection.
- `PUT /api/classes/:id/seats` — Moves or swaps student seats.

### Academics, Grading, Reports, Comms & Admin
- `GET /api/today`, `GET /api/today/teacher`
- `GET|POST /api/students`, `GET|PUT|DELETE /api/students/:id`
- `GET|POST /api/teachers`, `PUT|DELETE /api/teachers/:id`
- `GET|PUT /api/attendance/:classId`
- `GET|POST /api/assignments`, `DELETE /api/assignments/:id`, `GET|PUT /api/assignments/:id/marks`, `POST /api/assignments/:id/hand-in`
- `GET /api/reports/class/:classId`, `GET|PUT /api/reports/:studentId`, `POST /api/reports/:studentId/comment`
- `GET|POST /api/notices`, `DELETE /api/notices/:id`
- `GET|POST /api/events`, `DELETE /api/events/:id`
- `GET|POST /api/academic-years`, `PUT /api/academic-years/:id/activate`
- `GET /api/audit-logs?limit=100`

---

## 3. Database Relationships (MongoDB / Mongoose)

- **`AcademicYear`** ← referenced by `ClassGroup.academicYearId`, `Lesson.academicYearId`, `Assignment.academicYearId`, `ReportCard.academicYearId`
- **`ClassGroup`** ← referenced by `User.classId`, `Lesson.classId`, `AttendanceRecord.classId`, `Assignment.classId`, `Notice.classId`
- **`User`** (`role`: `super_admin | admin | teacher | student | parent | accountant | librarian`)
  - Teachers referenced by `ClassGroup.homeroomTeacherId`, `Lesson.teacherId`, `Assignment.teacherId`, `Submission.gradedById`
  - Students referenced by `AttendanceRecord.marks[].studentId`, `Submission.studentId`, `ReportCard.studentId`, `User.childrenIds[]` (on parents)
- **`AuditLog`** — automatically records every mutating API call (`POST`, `PUT`, `PATCH`, `DELETE`) with `actorId`, `actorRole`, `resource`, `statusCode`, and timestamp.

---

## 4. Product Gap Prioritization Roadmap

| Feature | Priority | Current Status |
| --- | --- | --- |
| Parent portal (linked children & notices) | Essential | Basic view working; detailed attendance/report drill-down recommended |
| Academic year management & audit logs UI | Essential | **Implemented** (`/school`) |
| Full Class Management CRUD + details | Essential | **Implemented** (`/classes`) |
| User Profile & Password Change | Essential | **Implemented** (`/profile`) |
| Assignment feedback editing | Essential | **Implemented** (`/assignments/:id`) |
| Support staff / parent user CRUD & `isActive` toggle | Useful enhancement | Backend schema ready; UI not yet implemented |
| Student promotion to next academic year | Useful enhancement | Not yet implemented |
| Dedicated Exam Schedules module | Useful enhancement | Calendar supports `kind: 'exam'`; dedicated exam engine not yet built |
| File/attachment uploads on assignments | Useful enhancement | Not yet implemented (requires S3/object storage) |
| Fee management, Library, Transport, Leave/Discipline | Optional future modules | Not implemented (out of current ERP core scope) |
| Bulk CSV/Excel import & PDF/Excel data export | Optional future module | Report cards support browser Print-to-PDF |
