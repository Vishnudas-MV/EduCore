import type { NextFunction, Request, Response } from 'express';
import { AttendanceRecord, type AttendanceStatus } from '../models/AttendanceRecord.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { User } from '../models/User.js';
import { assertCanAccessClass } from '../policies/accessPolicy.js';
import { badRequest, notFound } from '../utils/errors.js';
import { latestSchoolDay } from '../utils/school.js';

export async function getAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = String(req.params.classId);
    const institutionId = req.user!.institutionId;
    await assertCanAccessClass(req.user!, classId);

    const cls = await ClassGroup.findOne({ _id: classId, institutionId }).lean();
    if (!cls) throw notFound('Class not found');

    const latestDay = latestSchoolDay();
    const requestedDay =
      typeof req.query.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.day)
        ? req.query.day
        : latestDay;

    const [students, record, recentRecords] = await Promise.all([
      User.find({ institutionId, classId, role: 'student', isActive: true })
        .sort({ seat: 1, name: 1 })
        .lean(),
      AttendanceRecord.findOne({ institutionId, classId, day: requestedDay }).lean(),
      AttendanceRecord.find({ institutionId, classId, day: { $lte: requestedDay } })
        .sort({ day: -1 })
        .limit(5)
        .lean(),
    ]);

    const markMap = new Map(
      (record?.marks ?? []).map((m) => [m.studentId.toString(), m.status])
    );

    const orderedRecent = [...recentRecords].reverse();

    res.json({
      class: { id: cls._id.toString(), name: cls.name, room: cls.room },
      day: requestedDay,
      today: requestedDay === latestDay,
      savedBy: record?.savedByName ?? null,
      savedAt: record?.savedAt ? record.savedAt.toISOString() : null,
      students: students.map((s) => {
        const sid = s._id.toString();
        const week: AttendanceStatus[] = orderedRecent
          .map((rec) => rec.marks.find((m) => m.studentId.toString() === sid)?.status)
          .filter((v): v is AttendanceStatus => Boolean(v));
        return {
          id: sid,
          name: s.name,
          portrait: s.portrait,
          seat: s.seat ?? 0,
          status: markMap.get(sid) ?? null,
          week,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function saveAttendance(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = String(req.params.classId);
    const { day, marks } = req.body as {
      day: string;
      marks: { student: string; status: AttendanceStatus }[];
    };
    const user = req.user!;
    await assertCanAccessClass(user, classId);

    const cls = await ClassGroup.findOne({
      _id: classId,
      institutionId: user.institutionId,
    }).lean();
    if (!cls) throw notFound('Class not found');

    const classStudentIds = new Set(
      (
        await User.find({
          institutionId: user.institutionId,
          classId,
          role: 'student',
          isActive: true,
        })
          .select('_id')
          .lean()
      ).map((s) => s._id.toString())
    );

    for (const m of marks) {
      if (!classStudentIds.has(m.student)) {
        throw badRequest('Attendance contains a student not enrolled in this class');
      }
    }

    const updated = await AttendanceRecord.findOneAndUpdate(
      { institutionId: user.institutionId, classId, day },
      {
        $set: {
          savedById: user.id,
          savedByName: user.name,
          savedAt: new Date(),
          marks: marks.map((m) => ({ studentId: m.student, status: m.status })),
        },
      },
      { upsert: true, new: true }
    );

    res.json({ ok: true, savedAt: updated.savedAt.toISOString(), savedBy: updated.savedByName });
  } catch (err) {
    next(err);
  }
}
