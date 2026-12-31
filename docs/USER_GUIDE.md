# EduCore — End-User Walkthrough & Demo Guide

Welcome to **EduCore**, a role-based School Management ERP designed for Principals/Admins, Teachers, Students, Parents, Accountants, and Librarians.

This guide walks through the exact features, navigation labels, routes, and step-by-step workflows implemented in the application.

---

## Demo Account Credentials

After seeding the database, use any of these accounts on the login screen (`http://localhost:5174` in Vite dev mode or `http://localhost:5173` in Docker):

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| **Principal (Admin)** | Claire Bennett | `principal@educore.edu` | `EduCoreDemo2026!` |
| **Teacher (Maths)** | Marcus Reid | `marcus.reid@educore.edu` | `EduCoreDemo2026!` |
| **Student (Class 8B)** | Maya Chen | `maya.chen@educore.edu` | `EduCoreDemo2026!` |
| **Parent (linked to Maya)** | Grace Chen | `parent@educore.edu` | `EduCoreDemo2026!` |
| **Super Admin** | Arjun Mehta | `superadmin@educore.edu` | `EduCoreDemo2026!` |
| **Accountant** | Priya Nair | `accountant@educore.edu` | `EduCoreDemo2026!` |
| **Librarian** | Owen Brooks | `librarian@educore.edu` | `EduCoreDemo2026!` |

> **Note:** In development mode (`http://localhost:5174`), clicking any **Demo account** button on the login page automatically fills in the email and password.

---

## A. Principal Walkthrough (`principal@educore.edu`)

### 1. Signing In
1. Open EduCore in your browser.
2. Click the **Principal** demo button (or enter `principal@educore.edu` and `EduCoreDemo2026!`).
3. Click **Sign in**.
4. You land on the **Today** dashboard (`/`).

### 2. Navigation Sidebar (Principal / Admin)
- **Today** (`/`) — School-wide daily overview, live period status, attendance gauge, class timetable board, calendar, subject averages, and students needing attention.
- **Students** (`/students`) — Browse, filter by class, search by name, add new students, and open student profiles.
- **Teachers** (`/teachers`) — View all faculty cards (subject, homeroom, weekly lessons), add new teachers, edit details, or remove teachers.
- **Timetable** (`/timetable`) — Switch between classes (`6A`, `7A`, `8B`), create new classes, and add/remove weekly lessons with automatic conflict detection.
- **Attendance** (`/attendance`) — View and record attendance for any class using the interactive classroom seating plan; navigate to previous/next school days and swap student seats.
- **Reports** (`/reports`) — Review term report cards by class and student, generate grounded/AI comments (Warm, Direct, Short), edit manually, and approve report cards.
- **Notices** (`/notices`) — Publish school-wide (**Everyone**), staff (**Teachers**), or class-specific notices, and delete notices.
- **Sign out** (bottom icon on sidebar) — Ends your session and returns to the login screen.

### 3. Top Bar Tools
- **Find a student** (`/` shortcut) — Type any student's name from any page to jump directly to their profile.
- **Theme toggle** (sun/moon icon) — Switch between light and dark mode.
- **Notices bell** — Shows total active notices and links to `/notices`.

### 4. Major Administrative Workflows
- **Add a Student**
  1. Go to **Students** → click **Add student**.
  2. Fill in **Full name**, **School email**, **Class** (first free seat is assigned automatically), **Parent or guardian**, and **Their phone**.
  3. Click **Add student**.
  4. A one-time generated password is shown once — share it with the student.
  5. The student appears immediately in the table, seating plan, and class counts.
- **Edit or Remove a Student**
  1. Click a student row to open their profile (`/students/:id`).
  2. Click **Edit** to update their name, email, class, or guardian, or **Remove** to delete the student (along with their submissions, report cards, and parent link).
- **Manage Teachers**
  1. Go to **Teachers** → click **Add teacher**.
  2. Enter **Full name**, **School email**, and **Subject**.
  3. Click **Add teacher** to receive a one-time generated password.
  4. Click any teacher card to edit their info or remove them.
- **Build the Timetable**
  1. Go to **Timetable** and select a class tab (`6A`, `7A`, `8B`).
  2. Click **Add class** to create a new class with a name, room, and optional homeroom teacher.
  3. Click any dashed `+` slot to schedule a lesson; teachers already booked in that period are disabled automatically to prevent clashes.
  4. Hover over a lesson card and click `×` to remove it.
- **Publish a Notice**
  1. Go to **Notices** → click **Write a notice**.
  2. Choose the audience (**Everyone**, **Teachers**, or a specific class).
  3. Enter **Title** and **Message**, then click **Publish notice**.
- **Check & Approve Report Cards**
  1. Go to **Reports**, choose a class tab, and pick a student on the left.
  2. Select a tone (**Warm**, **Direct**, **Short**).
  3. Click **Write with AI** to stream a grounded comment based on the student's actual marks, attendance, and missing work.
  4. Optionally click **Edit by hand** to revise any sentence, then click **Save changes**.
  5. Click **Approve** to finalize the report card so the student sees it as approved.

---

## B. Teacher Walkthrough (`marcus.reid@educore.edu`)

### 1. Signing In
1. On the login page, click **Teacher** (or enter `marcus.reid@educore.edu` and `EduCoreDemo2026!`).
2. Click **Sign in**.
3. You land on the Teacher **Today** dashboard (`/`).

### 2. Navigation Sidebar (Teacher)
- **Today** (`/`) — Shows your current/next lesson, papers waiting to be marked, weekly schedule board, open assignments, subject averages by class, students needing attention, and school calendar.
- **Attendance** (`/attendance`) — Take attendance for your assigned classes using the interactive seating plan.
- **Assignments** (`/assignments`) — View **Open now** and **Finished** assignments, create new work, and open the marking sheet.
- **Reports** (`/reports`) — Draft, stream, edit, and approve report cards for students in your classes.
- **Students** (`/students`) — View students in your assigned classes (read-only), filter by class/name, and open profiles.
- **Notices** (`/notices`) — View school/staff/class notices and publish notices to your assigned classes.
- **Sign out** — Logs you out safely.

### 3. Major Teaching Workflows
- **Take Attendance & Rearrange Seats**
  1. Go to **Attendance** (or click **Take attendance** on the hero card on **Today**).
  2. Select a class tab.
  3. Tap a student's desk to cycle through **Present → Late → Absent → Present**.
  4. Click **Mark everyone present** (or **Mark other N present**) to fill unmarked seats quickly.
  5. Click **Save attendance** — totals update immediately across dashboards.
  6. Click **Change seats**, select a student, then click another desk to move or swap seats; click **Done moving seats** when finished.
- **Create an Assignment**
  1. Go to **Assignments** → click **New assignment**.
  2. Pick **Class**, enter **Title**, **What should they do?**, **Due** date, and **Out of** points.
  3. Click **Set assignment**. Students in that class see it immediately under **To do**.
- **Grade Submissions**
  1. Open any assignment card or row to reach the marking sheet (`/assignments/:id`).
  2. Click **Read answer** to expand a student's submitted response.
  3. Enter numeric scores in the right-hand box (press **Enter** to jump to the next student like a spreadsheet).
  4. Live class average and A–F grade distribution update on the right.
  5. Click **Save marks** to persist scores.
- **Write & Approve Report Cards**
  1. Go to **Reports**, choose a class and student.
  2. Generate a comment with **Write with AI**, optionally **Edit by hand**, and click **Approve**.
- **Send a Class Notice**
  1. Go to **Notices** → click **Write a notice**.
  2. Teachers can target their assigned classes only (school-wide notices are restricted to Principal/Admin).

---

## C. Student Walkthrough (`maya.chen@educore.edu`)

### 1. Signing In
1. On the login page, click **Student** (or enter `maya.chen@educore.edu` and `EduCoreDemo2026!`).
2. Click **Sign in**.
3. You land on **My week** (`/`).

### 2. Navigation Sidebar (Student)
- **My week** (`/`) — Shows your current/next lesson, attendance percentage ring and recent days strip, color-coded weekly timetable, **To hand in** list, **Latest marks**, **Your subjects** petal chart, and upcoming school calendar.
- **Assignments** (`/assignments`) — Three tabs: **To do**, **Handed in**, and **Marked**.
- **Report card** (`/report`) — View your term report card with subject scores, attendance summary, teacher comments, and a **Print or save as PDF** button.
- **Notices** (`/notices`) — View announcements addressed to **Everyone** and your class (`Class 8B`).
- **Sign out** — Ends your session.

### 3. Major Student Workflows
- **Submit an Assignment**
  1. Go to **Assignments** → **To do** tab.
  2. Click **Hand in** on an assignment.
  3. Read the instructions, type your response in the answer box, and click **Hand in**.
  4. The assignment moves to the **Handed in** tab. Before it is marked, you can click **Change answer** to update it.
- **Check Marks & Feedback**
  1. Go to **Assignments** → **Marked** tab.
  2. View your letter grade, numeric score (`score / outOf`), and any teacher feedback.
- **View & Print Report Card**
  1. Go to **Report card**.
  2. Review your term averages, attendance summary, and teacher comments.
  3. Click **Print or save as PDF** to export a clean print view.

---

## D. Additional Supported Roles

- **Parent (`parent@educore.edu`)** — Lands on **Home** showing linked children (e.g., Maya Chen, Class 8B, live average) and school-wide notices. Parents can never view other students' records.
- **Accountant (`accountant@educore.edu`)** & **Librarian (`librarian@educore.edu`)** — Land on **Home** showing portal readiness status and school-wide notices while dedicated finance and library modules are scheduled for a future phase.
- **Super Admin (`superadmin@educore.edu`)** — Full administrative access across all Principal/Admin features.

---

## E. Database Seeding & Demo Reset Reference

From the project root:

```bash
# Seed the running Docker MongoDB database (idempotent — safe to run repeatedly)
docker compose exec backend node dist/scripts/seed.js

# Or seed a local/Atlas MongoDB configured in backend/.env (development only)
npm --prefix backend run seed
```

See the audit report for safe database reset and production bootstrap instructions (`npm run seed:prod`).
