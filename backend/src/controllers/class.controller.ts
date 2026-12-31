import type { NextFunction, Request, Response } from 'express';
import { AcademicYear } from '../models/AcademicYear.js';
import { Assignment } from '../models/Assignment.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Lesson } from '../models/Lesson.js';
import { User } from '../models/User.js';
import { assertCanAccessClass, getTeacherClassIds, isAdminRole } from '../policies/accessPolicy.js';
import { conflict, notFound } from '../utils/errors.js';

export async function listClasses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const filter: Record<string, unknown> = { institutionId: user.institutionId };

    if (!isAdminRole(user)) {
      if (user.role === 'teacher') {
        filter._id = { $in: await getTeacherClassIds(user) };
      } else if (user.role === 'student' && user.classId) {
        filter._id = user.classId;
      } else {
        res.json([]);
        return;
      }
    }

    const [classes, counts, lessonTeachers] = await Promise.all([
      ClassGroup.find(filter)
        .populate('homeroomTeacherId', 'name portrait subject')
        .populate('academicYearId', 'name term isCurrent')
        .sort({ name: 1 })
        .lean(),
      User.aggregate<{ _id: string; count: number }>([
        { $match: { institutionId: user.institutionId, role: 'student', isActive: true } },
        { $group: { _id: { $toString: '$classId' }, count: { $sum: 1 } } },
      ]),
      Lesson.aggregate<{ _id: string; teachers: unknown[]; subjects: string[]; count: number }>([
        { $match: { institutionId: user.institutionId } },
        {
          $group: {
            _id: { $toString: '$classId' },
            teachers: { $addToSet: { $toString: '$teacherId' } },
            subjects: { $addToSet: '$subject' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const countMap = new Map(counts.map((c) => [c._id, c.count]));
    const lessonMap = new Map(lessonTeachers.map((l) => [l._id, l]));

    res.json(
      classes.map((c) => {
        const cid = c._id.toString();
        const stats = lessonMap.get(cid);
        const teacherSet = new Set<string>((stats?.teachers as string[]) ?? []);
        const hr = c.homeroomTeacherId as unknown as { _id?: { toString(): string } } | null;
        if (hr?._id) teacherSet.add(hr._id.toString());
        const mergedSubjects = [...new Set([...(c.subjects ?? []), ...(stats?.subjects ?? [])])].sort();
        return {
          id: cid,
          name: c.name,
          code: c.code ?? '',
          section: c.section ?? '',
          room: c.room,
          description: c.description ?? '',
          subjects: mergedSubjects,
          status: c.status ?? 'active',
          capacity: c.capacity ?? 24,
          academicYear: c.academicYearId ?? null,
          homeroom: c.homeroomTeacherId ?? null,
          students: countMap.get(cid) ?? 0,
          teachers: teacherSet.size,
          lessons: stats?.count ?? 0,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}

export async function getClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = String(req.params.id);
    const user = req.user!;
    await assertCanAccessClass(user, classId);

    const cls = await ClassGroup.findOne({ _id: classId, institutionId: user.institutionId })
      .populate('homeroomTeacherId', 'name email portrait subject')
      .populate('academicYearId', 'name term startDate endDate isCurrent')
      .lean();
    if (!cls) throw notFound('Class not found');

    const [students, lessons, assignments] = await Promise.all([
      User.find({ institutionId: user.institutionId, classId: cls._id, role: 'student', isActive: true })
        .select('name email portrait seat guardian')
        .sort({ seat: 1, name: 1 })
        .lean(),
      Lesson.find({ institutionId: user.institutionId, classId: cls._id })
        .populate('teacherId', 'name email portrait subject')
        .sort({ day: 1, period: 1 })
        .lean(),
      Assignment.countDocuments({ institutionId: user.institutionId, classId: cls._id }),
    ]);

    const teacherMap = new Map<
      string,
      { id: string; name: string; email: string; portrait: number; subject: string; lessons: number }
    >();
    const hr = cls.homeroomTeacherId as unknown as {
      _id: { toString(): string };
      name: string;
      email: string;
      portrait: number;
      subject?: string;
    } | null;
    if (hr?._id) {
      teacherMap.set(hr._id.toString(), {
        id: hr._id.toString(),
        name: hr.name,
        email: hr.email,
        portrait: hr.portrait,
        subject: hr.subject ?? '',
        lessons: 0,
      });
    }
    const subjectsSet = new Set<string>(cls.subjects ?? []);
    for (const l of lessons) {
      subjectsSet.add(l.subject);
      const t = l.teacherId as unknown as {
        _id: { toString(): string };
        name: string;
        email: string;
        portrait: number;
        subject?: string;
      } | null;
      if (!t?._id) continue;
      const key = t._id.toString();
      const prev = teacherMap.get(key) ?? {
        id: key,
        name: t.name,
        email: t.email,
        portrait: t.portrait,
        subject: t.subject ?? l.subject,
        lessons: 0,
      };
      prev.lessons += 1;
      teacherMap.set(key, prev);
    }

    res.json({
      id: cls._id.toString(),
      name: cls.name,
      code: cls.code ?? '',
      section: cls.section ?? '',
      room: cls.room,
      description: cls.description ?? '',
      subjects: [...subjectsSet].sort(),
      status: cls.status ?? 'active',
      capacity: cls.capacity ?? 24,
      academicYear: cls.academicYearId ?? null,
      homeroom: cls.homeroomTeacherId ?? null,
      students: students.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        email: s.email,
        portrait: s.portrait,
        seat: s.seat ?? 0,
      })),
      teachers: [...teacherMap.values()],
      lessonsCount: lessons.length,
      assignmentsCount: assignments,
    });
  } catch (err) {
    next(err);
  }
}

export async function createClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const {
      name,
      code,
      section,
      room,
      description,
      subjects,
      status,
      capacity,
      academicYear,
      homeroom,
    } = req.body as {
      name: string;
      code?: string;
      section?: string;
      room?: string;
      description?: string;
      subjects?: string[];
      status?: 'active' | 'archived';
      capacity?: number;
      academicYear?: string | null;
      homeroom?: string | null;
    };
    const institutionId = req.user!.institutionId;

    const existing = await ClassGroup.findOne({ institutionId, name }).lean();
    if (existing) throw conflict(`Class ${name} already exists`);

    if (homeroom) {
      const teacher = await User.findOne({
        _id: homeroom,
        institutionId,
        role: 'teacher',
        isActive: true,
      }).lean();
      if (!teacher) throw notFound('Homeroom teacher not found');
    }

    let resolvedYearId: string | null = academicYear ?? null;
    if (resolvedYearId) {
      const yr = await AcademicYear.findOne({ _id: resolvedYearId, institutionId }).lean();
      if (!yr) throw notFound('Academic year not found');
    } else {
      const currentYr = await AcademicYear.findOne({ institutionId, isCurrent: true }).lean();
      resolvedYearId = currentYr?._id.toString() ?? null;
    }

    const created = await ClassGroup.create({
      institutionId,
      name,
      code: code ?? '',
      section: section ?? '',
      room: room ?? '',
      description: description ?? '',
      subjects: subjects ?? [],
      status: status ?? 'active',
      capacity: capacity ?? 24,
      academicYearId: resolvedYearId,
      homeroomTeacherId: homeroom || null,
    });

    res.status(201).json({
      id: created._id.toString(),
      name: created.name,
      code: created.code,
      section: created.section,
      room: created.room,
      description: created.description,
      subjects: created.subjects,
      status: created.status,
      capacity: created.capacity,
      students: 0,
      teachers: homeroom ? 1 : 0,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id);
    const institutionId = req.user!.institutionId;
    const updates = req.body as {
      name?: string;
      code?: string;
      section?: string;
      room?: string;
      description?: string;
      subjects?: string[];
      status?: 'active' | 'archived';
      capacity?: number;
      academicYear?: string | null;
      homeroom?: string | null;
    };

    const cls = await ClassGroup.findOne({ _id: id, institutionId });
    if (!cls) throw notFound('Class not found');

    if (updates.name !== undefined && updates.name !== cls.name) {
      const taken = await ClassGroup.findOne({
        institutionId,
        name: updates.name,
        _id: { $ne: cls._id },
      }).lean();
      if (taken) throw conflict(`Class ${updates.name} already exists`);
      cls.name = updates.name;
    }

    if (updates.homeroom !== undefined) {
      if (updates.homeroom) {
        const teacher = await User.findOne({
          _id: updates.homeroom,
          institutionId,
          role: 'teacher',
          isActive: true,
        }).lean();
        if (!teacher) throw notFound('Homeroom teacher not found');
        cls.homeroomTeacherId = teacher._id;
      } else {
        cls.homeroomTeacherId = null;
      }
    }

    if (updates.academicYear !== undefined) {
      if (updates.academicYear) {
        const yr = await AcademicYear.findOne({ _id: updates.academicYear, institutionId }).lean();
        if (!yr) throw notFound('Academic year not found');
        cls.academicYearId = yr._id;
      } else {
        cls.academicYearId = null;
      }
    }

    if (updates.code !== undefined) cls.code = updates.code;
    if (updates.section !== undefined) cls.section = updates.section;
    if (updates.room !== undefined) cls.room = updates.room;
    if (updates.description !== undefined) cls.description = updates.description;
    if (updates.subjects !== undefined) cls.subjects = updates.subjects;
    if (updates.status !== undefined) cls.status = updates.status;
    if (updates.capacity !== undefined) cls.capacity = updates.capacity;

    await cls.save();
    res.json({
      id: cls._id.toString(),
      name: cls.name,
      code: cls.code,
      section: cls.section,
      room: cls.room,
      status: cls.status,
      capacity: cls.capacity,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteClass(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id);
    const institutionId = req.user!.institutionId;

    const cls = await ClassGroup.findOne({ _id: id, institutionId }).lean();
    if (!cls) throw notFound('Class not found');

    const [studentCount, lessonCount, assignmentCount, attendanceCount] = await Promise.all([
      User.countDocuments({ institutionId, classId: id, role: 'student' }),
      Lesson.countDocuments({ institutionId, classId: id }),
      Assignment.countDocuments({ institutionId, classId: id }),
      AttendanceRecord.countDocuments({ institutionId, classId: id }),
    ]);

    const deps: string[] = [];
    if (studentCount > 0) deps.push(`${studentCount} student${studentCount === 1 ? '' : 's'}`);
    if (lessonCount > 0) deps.push(`${lessonCount} lesson${lessonCount === 1 ? '' : 's'}`);
    if (assignmentCount > 0) deps.push(`${assignmentCount} assignment${assignmentCount === 1 ? '' : 's'}`);
    if (attendanceCount > 0) deps.push(`${attendanceCount} attendance record${attendanceCount === 1 ? '' : 's'}`);

    if (deps.length > 0) {
      throw conflict(
        `Cannot delete class ${cls.name} because it still has ${deps.join(', ')}. Archive it instead.`
      );
    }

    await ClassGroup.deleteOne({ _id: id, institutionId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function listLessons(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const filter: Record<string, unknown> = { institutionId: user.institutionId };

    if (!isAdminRole(user)) {
      if (user.role === 'teacher') {
        filter.teacherId = user.id;
      } else if (user.role === 'student' && user.classId) {
        filter.classId = user.classId;
      } else {
        res.json([]);
        return;
      }
    }

    const lessons = await Lesson.find(filter)
      .populate('classId', 'name')
      .populate('teacherId', 'name portrait')
      .sort({ day: 1, period: 1 })
      .lean();

    res.json(
      lessons.map((l) => ({
        id: l._id.toString(),
        class: l.classId,
        teacher: l.teacherId,
        subject: l.subject,
        room: l.room,
        day: l.day,
        period: l.period,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { class: classId, teacher: teacherId, subject, room, day, period } = req.body as {
      class: string;
      teacher: string;
      subject: string;
      room: string;
      day: number;
      period: number;
    };
    const institutionId = req.user!.institutionId;

    const [cls, teacher] = await Promise.all([
      ClassGroup.findOne({ _id: classId, institutionId }).lean(),
      User.findOne({ _id: teacherId, institutionId, role: 'teacher' }).lean(),
    ]);
    if (!cls) throw notFound('Class not found');
    if (!teacher) throw notFound('Teacher not found');

    const clash = await Lesson.findOne({
      institutionId,
      day,
      period,
      $or: [{ classId }, { teacherId }],
    }).lean();
    if (clash) {
      throw conflict('Either the class or teacher already has a lesson in this period');
    }

    const created = await Lesson.create({
      institutionId,
      classId,
      teacherId,
      subject,
      room,
      day,
      period,
    });

    res.status(201).json({
      id: created._id.toString(),
      class: { _id: cls._id.toString(), name: cls.name },
      teacher: { _id: teacher._id.toString(), name: teacher.name, portrait: teacher.portrait },
      subject: created.subject,
      room: created.room,
      day: created.day,
      period: created.period,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await Lesson.findOneAndDelete({
      _id: req.params.id,
      institutionId: req.user!.institutionId,
    });
    if (!deleted) throw notFound('Lesson not found');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function updateSeat(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = String(req.params.id);
    const { student: studentId, seat } = req.body as { student: string; seat: number };
    const institutionId = req.user!.institutionId;

    await assertCanAccessClass(req.user!, classId);

    const moving = await User.findOne({
      _id: studentId,
      institutionId,
      classId,
      role: 'student',
    });
    if (!moving) throw notFound('Student not found in this class');

    const oldSeat = moving.seat ?? null;
    const occupant = await User.findOne({
      institutionId,
      classId,
      role: 'student',
      seat,
      _id: { $ne: moving._id },
    });

    if (occupant) {
      occupant.seat = oldSeat;
      await occupant.save();
    }
    moving.seat = seat;
    await moving.save();

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
