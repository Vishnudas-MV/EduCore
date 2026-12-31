import { Types } from 'mongoose';
import { AcademicYear } from '../models/AcademicYear.js';
import { Assignment } from '../models/Assignment.js';
import { AttendanceRecord, type AttendanceStatus } from '../models/AttendanceRecord.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Lesson } from '../models/Lesson.js';
import { ReportCard } from '../models/ReportCard.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { latestSchoolDay, letter } from '../utils/school.js';

export interface SubjectStats {
  subject: string;
  average: number;
  letter: string;
  marks: number[];
  change: number;
}

export interface Concern {
  kind: 'attendance' | 'missing' | 'grade';
  weight: number;
  text: string;
}

export async function getCurrentTerm(institutionId: string): Promise<string> {
  const year = await AcademicYear.findOne({ institutionId, isCurrent: true }).lean();
  return year?.term || 'Autumn';
}

export async function buildStudentMetrics(
  institutionId: string,
  studentIds?: Types.ObjectId[]
) {
  const students = await User.find({
    institutionId,
    role: 'student',
    isActive: true,
    ...(studentIds ? { _id: { $in: studentIds } } : {}),
  })
    .sort({ name: 1 })
    .lean();

  if (students.length === 0) {
    return [];
  }

  const classIdFilter = studentIds
    ? {
        classId: {
          $in: students
            .map((s) => s.classId)
            .filter((id): id is Types.ObjectId => Boolean(id)),
        },
      }
    : {};

  const [classes, assignments, submissions, attendanceDocs] = await Promise.all([
    studentIds
      ? ClassGroup.find({
          institutionId,
          _id: {
            $in: students
              .map((s) => s.classId)
              .filter((id): id is Types.ObjectId => Boolean(id)),
          },
        }).lean()
      : ClassGroup.find({ institutionId }).lean(),
    Assignment.find({ institutionId, ...classIdFilter }).sort({ due: 1 }).lean(),
    Submission.find({
      institutionId,
      ...(studentIds ? { studentId: { $in: studentIds } } : {}),
    }).lean(),
    AttendanceRecord.find({ institutionId, ...classIdFilter }).sort({ day: 1 }).lean(),
  ]);

  const classMap = new Map(classes.map((c) => [c._id.toString(), c]));
  const subByStudent = new Map<string, typeof submissions>();
  for (const s of submissions) {
    const k = s.studentId.toString();
    const list = subByStudent.get(k) ?? [];
    list.push(s);
    subByStudent.set(k, list);
  }

  const today = latestSchoolDay();

  return students.map((student) => {
    const sid = student._id.toString();
    const cid = student.classId?.toString();
    const cls = cid ? classMap.get(cid) : undefined;

    // Attendance history for this student's class
    const days: { day: string; status: AttendanceStatus }[] = [];
    let present = 0;
    let late = 0;
    let absent = 0;

    if (cid) {
      for (const rec of attendanceDocs) {
        if (rec.classId.toString() !== cid) continue;
        const mark = rec.marks.find((m) => m.studentId.toString() === sid);
        if (!mark) continue;
        days.push({ day: rec.day, status: mark.status });
        if (mark.status === 'present') present++;
        else if (mark.status === 'late') late++;
        else absent++;
      }
    }

    // Subject marks
    const classAssignments = cid
      ? assignments.filter((a) => a.classId.toString() === cid)
      : [];
    const studentSubs = new Map(
      (subByStudent.get(sid) ?? []).map((s) => [s.assignmentId.toString(), s])
    );

    const subjectBuckets = new Map<string, number[]>();
    let missing = 0;

    for (const a of classAssignments) {
      const sub = studentSubs.get(a._id.toString());
      if (sub?.score != null) {
        const pct = Math.round((sub.score / a.outOf) * 100);
        const list = subjectBuckets.get(a.subject) ?? [];
        list.push(pct);
        subjectBuckets.set(a.subject, list);
      } else if (!sub?.handedInAt && a.due < today) {
        missing++;
      }
    }

    const subjects: SubjectStats[] = [...subjectBuckets.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([subject, marks]) => {
        const avg = Math.round(marks.reduce((x, y) => x + y, 0) / marks.length);
        const change = marks.length >= 2 ? marks[marks.length - 1] - marks[0] : 0;
        return { subject, average: avg, letter: letter(avg), marks, change };
      });

    const average = subjects.length
      ? Math.round(subjects.reduce((x, s) => x + s.average, 0) / subjects.length)
      : null;

    // Concerns detection
    const concerns: Concern[] = [];
    const recent10 = days.slice(-10);
    const recentAbsent = recent10.filter((d) => d.status === 'absent').length;
    if (recentAbsent >= 3) {
      concerns.push({
        kind: 'attendance',
        weight: recentAbsent * 6,
        text: `Absent ${recentAbsent} of the last ${recent10.length} days`,
      });
    }
    if (missing >= 3) {
      concerns.push({
        kind: 'missing',
        weight: missing * 4,
        text: `${missing} assignments not handed in`,
      });
    }
    if (average != null && average < 65) {
      concerns.push({
        kind: 'grade',
        weight: 70 - average,
        text: `Average dropped to ${average}%`,
      });
    }
    concerns.sort((a, b) => b.weight - a.weight);

    return {
      id: sid,
      name: student.name,
      email: student.email,
      portrait: student.portrait,
      seat: student.seat ?? 0,
      class: cls ? { _id: cls._id.toString(), name: cls.name } : null,
      guardian: student.guardian ?? { name: '', phone: '' },
      average,
      missing,
      concerns,
      attendance: {
        days: recent10,
        allDays: days,
        present,
        late,
        absent,
        total: days.length,
      },
      subjects,
    };
  });
}

export async function getPrincipalToday(institutionId: string) {
  const day = latestSchoolDay();
  const [term, studentMetrics, teachers, classes, lessons, todayAtt, allAtt, approvedCount] =
    await Promise.all([
      getCurrentTerm(institutionId),
      buildStudentMetrics(institutionId),
      User.countDocuments({ institutionId, role: 'teacher', isActive: true }),
      ClassGroup.find({ institutionId }).sort({ name: 1 }).lean(),
      Lesson.find({ institutionId, day: new Date(`${day}T12:00:00`).getDay() || 5 })
        .populate('teacherId', 'name portrait')
        .lean(),
      AttendanceRecord.find({ institutionId, day }).lean(),
      AttendanceRecord.find({ institutionId }).sort({ day: -1 }).lean(),
      ReportCard.countDocuments({ institutionId, status: 'approved' }),
    ]);

  const attByClass = new Map(todayAtt.map((a) => [a.classId.toString(), a]));

  let present = 0;
  let late = 0;
  let absent = 0;
  for (const rec of todayAtt) {
    for (const m of rec.marks) {
      if (m.status === 'present') present++;
      else if (m.status === 'late') late++;
      else absent++;
    }
  }

  // Subject averages across school
  const subjectTotals = new Map<string, number[]>();
  for (const s of studentMetrics) {
    for (const sub of s.subjects) {
      const list = subjectTotals.get(sub.subject) ?? [];
      list.push(sub.average);
      subjectTotals.set(sub.subject, list);
    }
  }
  const subjects = [...subjectTotals.entries()].map(([subject, vals]) => ({
    subject,
    average: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
  }));

  const attention = studentMetrics
    .filter((s) => s.concerns.length > 0 && s.class)
    .sort((a, b) => b.concerns[0].weight - a.concerns[0].weight)
    .slice(0, 6)
    .map((s) => ({
      id: s.id,
      name: s.name,
      portrait: s.portrait,
      class: s.class!,
      concern: s.concerns[0],
      days: s.attendance.days.map((d) => d.status),
      marks: s.subjects[0]?.marks ?? [],
    }));

  // Last 10 school days absent counts
  const dayBuckets = new Map<string, { present: number; late: number; absent: number }>();
  for (const rec of allAtt) {
    const b = dayBuckets.get(rec.day) ?? { present: 0, late: 0, absent: 0 };
    for (const m of rec.marks) {
      b[m.status]++;
    }
    dayBuckets.set(rec.day, b);
  }
  const attendance = [...dayBuckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-10)
    .map(([d, counts]) => ({ day: d, ...counts }));

  const classRows = classes.map((c) => {
    const cid = c._id.toString();
    const classStudents = studentMetrics.filter((s) => s.class?._id === cid);
    const classLessons = lessons
      .filter((l) => l.classId.toString() === cid)
      .map((l) => ({
        id: l._id.toString(),
        period: l.period,
        subject: l.subject,
        room: l.room,
        teacher: l.teacherId,
      }));
    return {
      id: cid,
      name: c.name,
      registered: attByClass.has(cid),
      faces: classStudents.slice(0, 12).map((s) => s.portrait),
      lessons: classLessons,
    };
  });

  return {
    day,
    term,
    students: studentMetrics.length,
    teachers,
    approved: approvedCount,
    subjects,
    attention,
    present,
    late,
    absent,
    classes: classRows,
    attendance,
  };
}

export async function getTeacherToday(
  institutionId: string,
  teacherId: string,
  subject?: string
) {
  const [lessons, homerooms] = await Promise.all([
    Lesson.distinct('classId', { institutionId, teacherId }),
    ClassGroup.find({ institutionId, homeroomTeacherId: teacherId }).select('_id').lean(),
  ]);
  const classIdSet = new Set([
    ...lessons.map((id) => id.toString()),
    ...homerooms.map((h) => h._id.toString()),
  ]);

  const classes = await ClassGroup.find({
    institutionId,
    _id: { $in: [...classIdSet] },
  })
    .sort({ name: 1 })
    .lean();

  const studentMetrics = await buildStudentMetrics(institutionId);
  const myStudents = studentMetrics.filter((s) => s.class && classIdSet.has(s.class._id));

  const classSummaries = classes.map((c) => {
    const cid = c._id.toString();
    const list = myStudents.filter((s) => s.class?._id === cid);
    const subjAvgs = list
      .map((s) => s.subjects.find((sub) => !subject || sub.subject === subject)?.average)
      .filter((v): v is number => v != null);
    return {
      id: cid,
      name: c.name,
      faces: list.map((s) => s.portrait),
      average: subjAvgs.length
        ? Math.round(subjAvgs.reduce((a, b) => a + b, 0) / subjAvgs.length)
        : null,
    };
  });

  const attention = myStudents
    .filter((s) => s.concerns.length > 0 && s.class)
    .sort((a, b) => b.concerns[0].weight - a.concerns[0].weight)
    .slice(0, 6)
    .map((s) => ({
      id: s.id,
      name: s.name,
      portrait: s.portrait,
      class: s.class!,
      concern: s.concerns[0],
    }));

  return { classes: classSummaries, attention };
}

export async function getStudentReportData(institutionId: string, studentId: string) {
  const [metrics] = await buildStudentMetrics(institutionId, [new Types.ObjectId(studentId)]);
  if (!metrics) return null;

  const term = await getCurrentTerm(institutionId);
  const report = await ReportCard.findOne({ institutionId, studentId, term }).lean();

  return {
    student: {
      id: metrics.id,
      name: metrics.name,
      portrait: metrics.portrait,
      class: metrics.class ?? { _id: '', name: 'Unassigned' },
    },
    term,
    subjects: metrics.subjects,
    average: metrics.average,
    missing: metrics.missing,
    attendance: {
      present: metrics.attendance.present,
      late: metrics.attendance.late,
      absent: metrics.attendance.absent,
      total: metrics.attendance.total,
    },
    comment: report?.comment ?? [],
    status: report?.status ?? 'empty',
    approvedBy: report?.approvedByName ?? null,
    approvedAt: report?.approvedAt ? report.approvedAt.toISOString() : null,
  };
}
