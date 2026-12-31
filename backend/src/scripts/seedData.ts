import bcrypt from 'bcryptjs';
import type { HydratedDocument } from 'mongoose';
import { AcademicYear } from '../models/AcademicYear.js';
import { Assignment, type IAssignment } from '../models/Assignment.js';
import { AttendanceRecord, type AttendanceStatus } from '../models/AttendanceRecord.js';
import { ClassGroup, type IClassGroup } from '../models/ClassGroup.js';
import { Event } from '../models/Event.js';
import { Lesson } from '../models/Lesson.js';
import { Notice } from '../models/Notice.js';
import { ReportCard } from '../models/ReportCard.js';
import { Submission } from '../models/Submission.js';
import { User, type UserRole } from '../models/User.js';
import { isoDay } from '../utils/school.js';

export const DEFAULT_INSTITUTION_ID = 'default';
export const DEFAULT_DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'EduCoreDemo2026!';

function recentWeekdays(count: number, ref = new Date()): string[] {
  const days: string[] = [];
  const d = new Date(ref);
  while (days.length < count) {
    if (d.getDay() >= 1 && d.getDay() <= 5) {
      days.push(isoDay(d));
    }
    d.setDate(d.getDate() - 1);
  }
  return days.reverse();
}

function futureWeekday(offsetDays: number, ref = new Date()): string {
  const d = new Date(ref);
  d.setDate(d.getDate() + offsetDays);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() + 1);
  }
  return isoDay(d);
}

async function upsertUser(input: {
  institutionId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  roles?: UserRole[];
  portrait: number;
  subject?: string;
  classId?: import('mongoose').Types.ObjectId | null;
  seat?: number | null;
  guardian?: { name: string; phone: string };
  childrenIds?: import('mongoose').Types.ObjectId[];
}) {
  return User.findOneAndUpdate(
    { email: input.email.toLowerCase() },
    {
      $setOnInsert: {
        institutionId: input.institutionId,
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        role: input.role,
        roles: input.roles ?? [input.role],
        portrait: input.portrait,
        ...(input.subject ? { subject: input.subject } : {}),
        classId: input.classId ?? null,
        seat: input.seat ?? null,
        ...(input.guardian ? { guardian: input.guardian } : {}),
        ...(input.childrenIds ? { childrenIds: input.childrenIds } : {}),
        isActive: true,
      },
    },
    { upsert: true, new: true }
  );
}

export async function seedDevelopmentData(options?: {
  institutionId?: string;
  demoPassword?: string;
}) {
  const institutionId = options?.institutionId ?? DEFAULT_INSTITUTION_ID;
  const demoPassword = options?.demoPassword ?? process.env.DEMO_USER_PASSWORD ?? DEFAULT_DEMO_PASSWORD;
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  // 1. Academic Year (idempotent)
  const academicYear = await AcademicYear.findOneAndUpdate(
    { institutionId, name: '2026-2027' },
    {
      $setOnInsert: {
        institutionId,
        name: '2026-2027',
        term: 'Autumn',
        startDate: '2026-09-01',
        endDate: '2027-06-30',
        isCurrent: true,
      },
    },
    { upsert: true, new: true }
  );

  // 2. Administrative & Support Roles
  const superAdmin = await upsertUser({
    institutionId,
    name: 'Arjun Mehta',
    email: 'superadmin@educore.edu',
    passwordHash,
    role: 'super_admin',
    roles: ['super_admin', 'admin'],
    portrait: 12,
  });

  const principal = await upsertUser({
    institutionId,
    name: 'Claire Bennett',
    email: 'principal@educore.edu',
    passwordHash,
    role: 'admin',
    roles: ['admin'],
    portrait: 34,
  });

  await upsertUser({
    institutionId,
    name: 'Priya Nair',
    email: 'accountant@educore.edu',
    passwordHash,
    role: 'accountant',
    roles: ['accountant'],
    portrait: 22,
  });

  await upsertUser({
    institutionId,
    name: 'Owen Brooks',
    email: 'librarian@educore.edu',
    passwordHash,
    role: 'librarian',
    roles: ['librarian'],
    portrait: 41,
  });

  // 3. Teachers
  const teacherSpecs = [
    { name: 'Marcus Reid', email: 'marcus.reid@educore.edu', subject: 'Maths', portrait: 1 },
    { name: 'Nadia Patel', email: 'nadia.patel@educore.edu', subject: 'Science', portrait: 14 },
    { name: 'Hannah Brooks', email: 'hannah.brooks@educore.edu', subject: 'English', portrait: 19 },
    { name: 'David Kim', email: 'david.kim@educore.edu', subject: 'History', portrait: 10 },
    { name: 'Sofia Morales', email: 'sofia.morales@educore.edu', subject: 'Geography', portrait: 27 },
  ];

  const teachers = new Map<string, Awaited<ReturnType<typeof upsertUser>>>();
  for (const spec of teacherSpecs) {
    const doc = await upsertUser({
      institutionId,
      name: spec.name,
      email: spec.email,
      passwordHash,
      role: 'teacher',
      roles: ['teacher'],
      subject: spec.subject,
      portrait: spec.portrait,
    });
    teachers.set(spec.subject, doc);
  }

  const mathsTeacher = teachers.get('Maths')!;
  const scienceTeacher = teachers.get('Science')!;
  const englishTeacher = teachers.get('English')!;
  const historyTeacher = teachers.get('History')!;
  const geoTeacher = teachers.get('Geography')!;

  // 4. Classes
  const classSpecs = [
    { name: '6A', room: 'Room 101', homeroomTeacherId: scienceTeacher._id },
    { name: '7A', room: 'Room 202', homeroomTeacherId: englishTeacher._id },
    { name: '8B', room: 'Room 304', homeroomTeacherId: mathsTeacher._id },
  ];

  const classes = new Map<string, HydratedDocument<IClassGroup>>();
  for (const spec of classSpecs) {
    const doc = await ClassGroup.findOneAndUpdate(
      { institutionId, name: spec.name },
      {
        $setOnInsert: {
          institutionId,
          name: spec.name,
          room: spec.room,
          homeroomTeacherId: spec.homeroomTeacherId,
          academicYearId: academicYear._id,
          capacity: 24,
        },
      },
      { upsert: true, new: true }
    );
    classes.set(spec.name, doc as HydratedDocument<IClassGroup>);
  }

  const class6A = classes.get('6A')!;
  const class7A = classes.get('7A')!;
  const class8B = classes.get('8B')!;

  // 5. Students
  const studentSpecs = [
    // Class 8B
    {
      name: 'Maya Chen',
      email: 'maya.chen@educore.edu',
      classDoc: class8B,
      seat: 0,
      portrait: 3,
      guardian: { name: 'Grace Chen', phone: '+1 512 555 0114' },
    },
    {
      name: 'Noah Alvarez',
      email: 'noah.alvarez@educore.edu',
      classDoc: class8B,
      seat: 1,
      portrait: 7,
      guardian: { name: 'Elena Alvarez', phone: '+1 512 555 0115' },
    },
    {
      name: 'Aisha Khan',
      email: 'aisha.khan@educore.edu',
      classDoc: class8B,
      seat: 2,
      portrait: 11,
      guardian: { name: 'Farhan Khan', phone: '+1 512 555 0116' },
    },
    {
      name: 'Lucas Foster',
      email: 'lucas.foster@educore.edu',
      classDoc: class8B,
      seat: 3,
      portrait: 15,
      guardian: { name: 'Rachel Foster', phone: '+1 512 555 0117' },
    },
    {
      name: 'Zoe Bennett',
      email: 'zoe.bennett@educore.edu',
      classDoc: class8B,
      seat: 4,
      portrait: 18,
      guardian: { name: 'Mark Bennett', phone: '+1 512 555 0118' },
    },
    // Class 7A
    {
      name: 'Ethan Sharma',
      email: 'ethan.sharma@educore.edu',
      classDoc: class7A,
      seat: 0,
      portrait: 21,
      guardian: { name: 'Kavita Sharma', phone: '+1 512 555 0120' },
    },
    {
      name: 'Chloe Wright',
      email: 'chloe.wright@educore.edu',
      classDoc: class7A,
      seat: 1,
      portrait: 25,
      guardian: { name: 'Thomas Wright', phone: '+1 512 555 0121' },
    },
    {
      name: 'Liam Okafor',
      email: 'liam.okafor@educore.edu',
      classDoc: class7A,
      seat: 2,
      portrait: 29,
      guardian: { name: 'Chidi Okafor', phone: '+1 512 555 0122' },
    },
    // Class 6A
    {
      name: 'Ava Lindqvist',
      email: 'ava.lindqvist@educore.edu',
      classDoc: class6A,
      seat: 0,
      portrait: 31,
      guardian: { name: 'Anders Lindqvist', phone: '+1 512 555 0130' },
    },
    {
      name: 'Omar Hassan',
      email: 'omar.hassan@educore.edu',
      classDoc: class6A,
      seat: 1,
      portrait: 36,
      guardian: { name: 'Salma Hassan', phone: '+1 512 555 0131' },
    },
    {
      name: 'Isabella Rossi',
      email: 'isabella.rossi@educore.edu',
      classDoc: class6A,
      seat: 2,
      portrait: 39,
      guardian: { name: 'Marco Rossi', phone: '+1 512 555 0132' },
    },
    {
      name: 'Daniel Park',
      email: 'daniel.park@educore.edu',
      classDoc: class6A,
      seat: 3,
      portrait: 44,
      guardian: { name: 'Min Park', phone: '+1 512 555 0133' },
    },
  ];

  const students: Awaited<ReturnType<typeof upsertUser>>[] = [];
  for (const spec of studentSpecs) {
    const doc = await upsertUser({
      institutionId,
      name: spec.name,
      email: spec.email,
      passwordHash,
      role: 'student',
      roles: ['student'],
      portrait: spec.portrait,
      classId: spec.classDoc!._id,
      seat: spec.seat,
      guardian: spec.guardian,
    });
    students.push(doc);
  }

  // 6. Parent linked to Maya Chen (Class 8B)
  const maya = students[0];
  await upsertUser({
    institutionId,
    name: 'Grace Chen',
    email: 'parent@educore.edu',
    passwordHash,
    role: 'parent',
    roles: ['parent'],
    portrait: 48,
    childrenIds: [maya._id],
  });

  // 7. Weekly Timetable Lessons (no class or teacher conflicts)
  const lessonSpecs = [
    // Class 8B
    { classId: class8B!._id, teacherId: mathsTeacher._id, subject: 'Maths', room: 'Room 304', day: 1, period: 1 },
    { classId: class8B!._id, teacherId: scienceTeacher._id, subject: 'Science', room: 'Lab 2', day: 1, period: 2 },
    { classId: class8B!._id, teacherId: englishTeacher._id, subject: 'English', room: 'Room 202', day: 2, period: 1 },
    { classId: class8B!._id, teacherId: historyTeacher._id, subject: 'History', room: 'Room 108', day: 2, period: 3 },
    { classId: class8B!._id, teacherId: mathsTeacher._id, subject: 'Maths', room: 'Room 304', day: 3, period: 2 },
    { classId: class8B!._id, teacherId: geoTeacher._id, subject: 'Geography', room: 'Room 205', day: 4, period: 1 },
    { classId: class8B!._id, teacherId: scienceTeacher._id, subject: 'Science', room: 'Lab 2', day: 5, period: 1 },
    { classId: class8B!._id, teacherId: mathsTeacher._id, subject: 'Maths', room: 'Room 304', day: 5, period: 3 },
    // Class 7A
    { classId: class7A!._id, teacherId: englishTeacher._id, subject: 'English', room: 'Room 202', day: 1, period: 1 },
    { classId: class7A!._id, teacherId: mathsTeacher._id, subject: 'Maths', room: 'Room 304', day: 1, period: 3 },
    { classId: class7A!._id, teacherId: historyTeacher._id, subject: 'History', room: 'Room 108', day: 3, period: 1 },
    { classId: class7A!._id, teacherId: geoTeacher._id, subject: 'Geography', room: 'Room 205', day: 4, period: 2 },
    { classId: class7A!._id, teacherId: scienceTeacher._id, subject: 'Science', room: 'Lab 2', day: 5, period: 2 },
    // Class 6A
    { classId: class6A!._id, teacherId: scienceTeacher._id, subject: 'Science', room: 'Lab 2', day: 1, period: 1 },
    { classId: class6A!._id, teacherId: geoTeacher._id, subject: 'Geography', room: 'Room 205', day: 2, period: 2 },
    { classId: class6A!._id, teacherId: mathsTeacher._id, subject: 'Maths', room: 'Room 304', day: 3, period: 1 },
    { classId: class6A!._id, teacherId: englishTeacher._id, subject: 'English', room: 'Room 202', day: 4, period: 1 },
    { classId: class6A!._id, teacherId: historyTeacher._id, subject: 'History', room: 'Room 108', day: 5, period: 1 },
  ];

  for (const l of lessonSpecs) {
    await Lesson.findOneAndUpdate(
      { institutionId, classId: l.classId, day: l.day, period: l.period },
      {
        $setOnInsert: {
          institutionId,
          ...l,
          academicYearId: academicYear._id,
        },
      },
      { upsert: true }
    );
  }

  // 8. 10 Recent School Days of Attendance Records
  const schoolDays = recentWeekdays(10);
  const classList = [
    { doc: class8B!, members: students.filter((s) => s.classId?.equals(class8B!._id)) },
    { doc: class7A!, members: students.filter((s) => s.classId?.equals(class7A!._id)) },
    { doc: class6A!, members: students.filter((s) => s.classId?.equals(class6A!._id)) },
  ];

  for (const { doc, members } of classList) {
    for (let dIdx = 0; dIdx < schoolDays.length; dIdx++) {
      const day = schoolDays[dIdx];
      const marks = members.map((m, sIdx) => {
        let status: AttendanceStatus = 'present';
        // Give one student noticeable absences so the attention list demonstrates concerns
        if (m.email === 'lucas.foster@educore.edu' && dIdx % 3 === 0) {
          status = 'absent';
        } else if ((dIdx + sIdx) % 11 === 0) {
          status = 'late';
        }
        return { studentId: m._id, status };
      });
      await AttendanceRecord.findOneAndUpdate(
        { institutionId, classId: doc._id, day },
        {
          $setOnInsert: {
            institutionId,
            classId: doc._id,
            day,
            savedById: principal._id,
            savedByName: principal.name,
            savedAt: new Date(`${day}T09:15:00Z`),
            marks,
          },
        },
        { upsert: true }
      );
    }
  }

  // 9. Assignments & Submissions
  const pastDue1 = schoolDays[2];
  const pastDue2 = schoolDays[6];
  const upcomingDue1 = futureWeekday(5);
  const upcomingDue2 = futureWeekday(9);

  const assignmentSpecs = [
    {
      classId: class8B!._id,
      teacherId: mathsTeacher._id,
      subject: 'Maths',
      title: 'Linear Equations Problem Set',
      details: 'Solve exercises 1 to 12 and show each step clearly.',
      due: pastDue1,
      outOf: 100,
    },
    {
      classId: class8B!._id,
      teacherId: mathsTeacher._id,
      subject: 'Maths',
      title: 'Coordinate Graphs Quiz',
      details: 'Plot the four linear functions and label intercepts.',
      due: pastDue2,
      outOf: 100,
    },
    {
      classId: class8B!._id,
      teacherId: mathsTeacher._id,
      subject: 'Maths',
      title: 'Quadratic Factoring Practice',
      details: 'Complete the worksheet attached in class.',
      due: upcomingDue1,
      outOf: 100,
    },
    {
      classId: class8B!._id,
      teacherId: scienceTeacher._id,
      subject: 'Science',
      title: 'Cell Structure Lab Report',
      details: 'Summarize microscope observations from Lab 2.',
      due: pastDue2,
      outOf: 100,
    },
    {
      classId: class8B!._id,
      teacherId: englishTeacher._id,
      subject: 'English',
      title: 'Short Story Response Essay',
      details: 'Write 400 words analyzing the narrator perspective.',
      due: upcomingDue2,
      outOf: 100,
    },
    {
      classId: class7A!._id,
      teacherId: englishTeacher._id,
      subject: 'English',
      title: 'Poetry Comparison Sheet',
      details: 'Compare imagery across the two assigned poems.',
      due: pastDue2,
      outOf: 100,
    },
    {
      classId: class7A!._id,
      teacherId: historyTeacher._id,
      subject: 'History',
      title: 'Industrial Revolution Timeline',
      details: 'Outline five key turning points with dates and impact.',
      due: pastDue1,
      outOf: 100,
    },
    {
      classId: class6A!._id,
      teacherId: geoTeacher._id,
      subject: 'Geography',
      title: 'River Systems Map Exercise',
      details: 'Label major tributaries and describe delta formation.',
      due: pastDue1,
      outOf: 100,
    },
    {
      classId: class6A!._id,
      teacherId: scienceTeacher._id,
      subject: 'Science',
      title: 'Plant Cell Diagram',
      details: 'Draw and annotate a plant cell showing key organelles.',
      due: upcomingDue1,
      outOf: 100,
    },
  ];

  const assignments: HydratedDocument<IAssignment>[] = [];
  for (const spec of assignmentSpecs) {
    const doc = await Assignment.findOneAndUpdate(
      { institutionId, classId: spec.classId, title: spec.title },
      {
        $setOnInsert: {
          institutionId,
          ...spec,
          academicYearId: academicYear._id,
        },
      },
      { upsert: true, new: true }
    );
    assignments.push(doc as HydratedDocument<IAssignment>);
  }

  // Submissions for 8B past assignments
  const class8BStudents = students.filter((s) => s.classId?.equals(class8B!._id));
  const scoresMatrix: Record<string, number[]> = {
    'maya.chen@educore.edu': [92, 95, 89],
    'noah.alvarez@educore.edu': [84, 88, 86],
    'aisha.khan@educore.edu': [78, 81, 83],
    'lucas.foster@educore.edu': [58, 60, 62],
    'zoe.bennett@educore.edu': [88, 90, 91],
  };

  const gradedAssignments = [assignments[0]!, assignments[1]!, assignments[3]!];
  for (let aIdx = 0; aIdx < gradedAssignments.length; aIdx++) {
    const a = gradedAssignments[aIdx];
    for (const s of class8BStudents) {
      const score = scoresMatrix[s.email]?.[aIdx] ?? 80;
      await Submission.findOneAndUpdate(
        { assignmentId: a._id, studentId: s._id },
        {
          $setOnInsert: {
            institutionId,
            assignmentId: a._id,
            studentId: s._id,
            handedInAt: new Date(`${a.due}T14:00:00Z`),
            answer: 'Completed and submitted for review.',
            score,
            feedback: score >= 85 ? 'Strong understanding and clear work.' : 'Good effort; review highlighted steps.',
            gradedById: a.teacherId,
            gradedAt: new Date(`${a.due}T16:30:00Z`),
          },
        },
        { upsert: true }
      );
    }
  }

  // Submissions for 7A and 6A past assignments so every class & subject chart is populated
  const class7AStudents = students.filter((s) => s.classId?.equals(class7A!._id));
  const scores7A: Record<string, number[]> = {
    'ethan.sharma@educore.edu': [86, 82],
    'chloe.wright@educore.edu': [91, 88],
    'liam.okafor@educore.edu': [79, 76],
  };
  const graded7A = [assignments[5]!, assignments[6]!];
  for (let aIdx = 0; aIdx < graded7A.length; aIdx++) {
    const a = graded7A[aIdx];
    if (!a) continue;
    for (const s of class7AStudents) {
      const score = scores7A[s.email]?.[aIdx] ?? 80;
      await Submission.findOneAndUpdate(
        { assignmentId: a._id, studentId: s._id },
        {
          $setOnInsert: {
            institutionId,
            assignmentId: a._id,
            studentId: s._id,
            handedInAt: new Date(`${a.due}T14:00:00Z`),
            answer: 'Completed and submitted for review.',
            score,
            feedback: score >= 85 ? 'Well-structured response.' : 'Good foundation; expand key details.',
            gradedById: a.teacherId,
            gradedAt: new Date(`${a.due}T16:30:00Z`),
          },
        },
        { upsert: true }
      );
    }
  }

  const class6AStudents = students.filter((s) => s.classId?.equals(class6A!._id));
  const scores6A: Record<string, number> = {
    'ava.lindqvist@educore.edu': 90,
    'omar.hassan@educore.edu': 83,
    'isabella.rossi@educore.edu': 87,
    'daniel.park@educore.edu': 78,
  };
  const geoAssign = assignments[7];
  if (geoAssign) {
    for (const s of class6AStudents) {
      const score = scores6A[s.email] ?? 82;
      await Submission.findOneAndUpdate(
        { assignmentId: geoAssign._id, studentId: s._id },
        {
          $setOnInsert: {
            institutionId,
            assignmentId: geoAssign._id,
            studentId: s._id,
            handedInAt: new Date(`${geoAssign.due}T14:00:00Z`),
            answer: 'Map labeled and submitted.',
            score,
            feedback: score >= 85 ? 'Accurate labeling and clear explanation.' : 'Good work; double-check tributary names.',
            gradedById: geoAssign.teacherId,
            gradedAt: new Date(`${geoAssign.due}T16:30:00Z`),
          },
        },
        { upsert: true }
      );
    }
  }

  // 10. Report Cards (draft & approved examples)
  await ReportCard.findOneAndUpdate(
    { institutionId, studentId: maya._id, term: academicYear.term },
    {
      $setOnInsert: {
        institutionId,
        studentId: maya._id,
        term: academicYear.term,
        academicYearId: academicYear._id,
        comment: [
          { from: 'Maths', text: 'Maya has consistently produced outstanding work in Maths this term.' },
          { from: 'Attendance', text: 'Maya arrives prepared and maintains excellent attendance.' },
        ],
        status: 'approved',
        approvedById: mathsTeacher._id,
        approvedByName: mathsTeacher.name,
        approvedAt: new Date(),
      },
    },
    { upsert: true }
  );

  const noah = students[1];
  await ReportCard.findOneAndUpdate(
    { institutionId, studentId: noah._id, term: academicYear.term },
    {
      $setOnInsert: {
        institutionId,
        studentId: noah._id,
        term: academicYear.term,
        academicYearId: academicYear._id,
        comment: [
          { from: 'Maths', text: 'Noah shows steady progress and strong problem-solving skills.' },
        ],
        status: 'draft',
      },
    },
    { upsert: true }
  );

  // 11. Notices & Events
  const noticeSpecs = [
    {
      title: 'Welcome to the Autumn Term',
      body: 'Thank you to all students, families, and staff for a focused start to the semester. Updated timetables are now live.',
      audience: 'everyone' as const,
      classId: null,
      authorId: principal._id,
    },
    {
      title: 'Staff Grading Deadline — Friday',
      body: 'Please finalize draft report card comments for your homeroom classes before 5:00 PM on Friday.',
      audience: 'teachers' as const,
      classId: null,
      authorId: principal._id,
    },
    {
      title: 'Bring Graph Paper Tomorrow',
      body: 'Class 8B will work on coordinate plane transformations during Period 1.',
      audience: 'class' as const,
      classId: class8B!._id,
      authorId: mathsTeacher._id,
    },
  ];

  for (const n of noticeSpecs) {
    await Notice.findOneAndUpdate(
      { institutionId, title: n.title },
      {
        $setOnInsert: {
          institutionId,
          ...n,
        },
      },
      { upsert: true }
    );
  }

  const eventSpecs = [
    { title: 'Parent-Teacher Evening', day: futureWeekday(4), time: '5:30 PM', kind: 'event' as const },
    { title: 'Grade 8 Maths Assessment', day: futureWeekday(7), time: '9:30 AM', kind: 'exam' as const },
    { title: 'Staff Development Day', day: futureWeekday(12), time: '', kind: 'holiday' as const },
    { title: 'Autumn Science Showcase', day: futureWeekday(16), time: '2:00 PM', kind: 'event' as const },
  ];

  for (const e of eventSpecs) {
    await Event.findOneAndUpdate(
      { institutionId, title: e.title, day: e.day },
      {
        $setOnInsert: {
          institutionId,
          ...e,
        },
      },
      { upsert: true }
    );
  }

  return {
    academicYearId: academicYear._id.toString(),
    superAdminEmail: superAdmin.email,
    principalEmail: principal.email,
    teacherEmail: mathsTeacher.email,
    studentEmail: maya.email,
    parentEmail: 'parent@educore.edu',
    accountantEmail: 'accountant@educore.edu',
    librarianEmail: 'librarian@educore.edu',
  };
}
