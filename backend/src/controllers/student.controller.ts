import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';
import { ClassGroup } from '../models/ClassGroup.js';
import { ReportCard } from '../models/ReportCard.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { assertCanAccessStudent, getTeacherClassIds, isAdminRole } from '../policies/accessPolicy.js';
import { buildStudentMetrics } from '../services/analytics.service.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { generateOneTimePassword } from '../utils/school.js';

export async function listStudents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    let metrics = await buildStudentMetrics(user.institutionId);

    if (!isAdminRole(user)) {
      if (user.role === 'teacher') {
        const classIds = new Set((await getTeacherClassIds(user)).map((id) => id.toString()));
        metrics = metrics.filter((s) => s.class && classIds.has(s.class._id));
      } else if (user.role === 'parent') {
        const childSet = new Set(user.childrenIds ?? []);
        metrics = metrics.filter((s) => childSet.has(s.id));
      } else if (user.role === 'student') {
        metrics = metrics.filter((s) => s.id === user.id);
      } else {
        metrics = [];
      }
    }

    res.json(metrics);
  } catch (err) {
    next(err);
  }
}

export async function getStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const id = String(req.params.id);
    await assertCanAccessStudent(req.user!, id);
    const [student] = await buildStudentMetrics(req.user!.institutionId, [new Types.ObjectId(id)]);
    if (!student) throw notFound('Student not found');
    res.json(student);
  } catch (err) {
    next(err);
  }
}

export async function createStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, class: classId, guardian } = req.body as {
      name: string;
      email: string;
      class: string;
      guardian?: { name?: string; phone?: string };
    };
    const institutionId = req.user!.institutionId;

    const cls = await ClassGroup.findOne({ _id: classId, institutionId }).lean();
    if (!cls) throw notFound('Class not found');

    const existing = await User.findOne({ email: email.toLowerCase() }).lean();
    if (existing) throw conflict('A user with this email already exists');

    const occupied = await User.find({ institutionId, classId, role: 'student', isActive: true })
      .select('seat')
      .lean();
    const usedSeats = new Set(occupied.map((s) => s.seat).filter((s): s is number => s != null));
    let freeSeat: number | null = null;
    for (let i = 0; i < cls.capacity; i++) {
      if (!usedSeats.has(i)) {
        freeSeat = i;
        break;
      }
    }
    if (freeSeat === null) {
      throw badRequest(`Class ${cls.name} is full (${cls.capacity} students)`);
    }

    const password = generateOneTimePassword();
    const passwordHash = await bcrypt.hash(password, 10);
    const portrait = (occupied.length * 7 + 3) % 520;

    const created = await User.create({
      institutionId,
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'student',
      roles: ['student'],
      portrait,
      classId: cls._id,
      seat: freeSeat,
      guardian: guardian ?? { name: '', phone: '' },
    });

    res.status(201).json({
      id: created._id.toString(),
      name: created.name,
      email: created.email,
      class: { _id: cls._id.toString(), name: cls.name },
      seat: created.seat,
      guardian: created.guardian,
      password,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const institutionId = req.user!.institutionId;
    const updates = req.body as {
      name?: string;
      email?: string;
      class?: string;
      guardian?: { name?: string; phone?: string };
    };

    const student = await User.findOne({ _id: id, institutionId, role: 'student' });
    if (!student) throw notFound('Student not found');

    if (updates.name !== undefined) student.name = updates.name;
    if (updates.email !== undefined && updates.email.toLowerCase() !== student.email) {
      const taken = await User.findOne({
        email: updates.email.toLowerCase(),
        _id: { $ne: student._id },
      }).lean();
      if (taken) throw conflict('A user with this email already exists');
      student.email = updates.email.toLowerCase();
    }
    if (updates.guardian !== undefined) student.guardian = updates.guardian;
    if (updates.class !== undefined && updates.class !== student.classId?.toString()) {
      const cls = await ClassGroup.findOne({ _id: updates.class, institutionId }).lean();
      if (!cls) throw notFound('Target class not found');
      const occupied = await User.find({ institutionId, classId: cls._id, role: 'student' })
        .select('seat')
        .lean();
      const usedSeats = new Set(occupied.map((s) => s.seat).filter((s): s is number => s != null));
      let freeSeat: number | null = null;
      for (let i = 0; i < cls.capacity; i++) {
        if (!usedSeats.has(i)) {
          freeSeat = i;
          break;
        }
      }
      if (freeSeat === null) throw badRequest(`Class ${cls.name} is full`);
      student.classId = cls._id;
      student.seat = freeSeat;
    }

    await student.save();
    res.json({ id: student._id.toString(), name: student.name, email: student.email });
  } catch (err) {
    next(err);
  }
}

export async function deleteStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const institutionId = req.user!.institutionId;

    const deleted = await User.findOneAndDelete({ _id: id, institutionId, role: 'student' });
    if (!deleted) throw notFound('Student not found');

    await Promise.all([
      Submission.deleteMany({ institutionId, studentId: id }),
      ReportCard.deleteMany({ institutionId, studentId: id }),
      User.updateMany(
        { institutionId, childrenIds: deleted._id },
        { $pull: { childrenIds: deleted._id } }
      ),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
