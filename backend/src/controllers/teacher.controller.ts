import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import { ClassGroup } from '../models/ClassGroup.js';
import { Lesson } from '../models/Lesson.js';
import { User } from '../models/User.js';
import { conflict, notFound } from '../utils/errors.js';
import { generateOneTimePassword } from '../utils/school.js';

export async function listTeachers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const [teachers, classes, lessons] = await Promise.all([
      User.find({ institutionId, role: 'teacher', isActive: true }).sort({ name: 1 }).lean(),
      ClassGroup.find({ institutionId }).lean(),
      Lesson.find({ institutionId }).select('teacherId').lean(),
    ]);

    const homeroomMap = new Map<string, string>();
    for (const c of classes) {
      if (c.homeroomTeacherId) homeroomMap.set(c.homeroomTeacherId.toString(), c.name);
    }

    const lessonCount = new Map<string, number>();
    for (const l of lessons) {
      const k = l.teacherId.toString();
      lessonCount.set(k, (lessonCount.get(k) ?? 0) + 1);
    }

    res.json(
      teachers.map((t) => ({
        id: t._id.toString(),
        name: t.name,
        email: t.email,
        subject: t.subject ?? 'Maths',
        portrait: t.portrait,
        homeroom: homeroomMap.get(t._id.toString()) ?? null,
        lessons: lessonCount.get(t._id.toString()) ?? 0,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createTeacher(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, subject } = req.body as {
      name: string;
      email: string;
      subject: string;
    };
    const institutionId = req.user!.institutionId;

    const existing = await User.findOne({ email: email.toLowerCase() }).lean();
    if (existing) throw conflict('A user with this email already exists');

    const count = await User.countDocuments({ institutionId, role: 'teacher' });
    const password = generateOneTimePassword();
    const passwordHash = await bcrypt.hash(password, 10);

    const created = await User.create({
      institutionId,
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'teacher',
      roles: ['teacher'],
      subject,
      portrait: (count * 5 + 1) % 50,
    });

    res.status(201).json({
      id: created._id.toString(),
      name: created.name,
      email: created.email,
      subject: created.subject,
      portrait: created.portrait,
      password,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateTeacher(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const institutionId = req.user!.institutionId;
    const updates = req.body as { name?: string; email?: string; subject?: string };

    const teacher = await User.findOne({ _id: id, institutionId, role: 'teacher' });
    if (!teacher) throw notFound('Teacher not found');

    if (updates.name !== undefined) teacher.name = updates.name;
    if (updates.email !== undefined && updates.email.toLowerCase() !== teacher.email) {
      const taken = await User.findOne({
        email: updates.email.toLowerCase(),
        _id: { $ne: teacher._id },
      }).lean();
      if (taken) throw conflict('A user with this email already exists');
      teacher.email = updates.email.toLowerCase();
    }
    if (updates.subject !== undefined) teacher.subject = updates.subject;

    await teacher.save();
    res.json({
      id: teacher._id.toString(),
      name: teacher.name,
      email: teacher.email,
      subject: teacher.subject,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteTeacher(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const institutionId = req.user!.institutionId;

    const deleted = await User.findOneAndDelete({ _id: id, institutionId, role: 'teacher' });
    if (!deleted) throw notFound('Teacher not found');

    await Promise.all([
      Lesson.deleteMany({ institutionId, teacherId: id }),
      ClassGroup.updateMany(
        { institutionId, homeroomTeacherId: id },
        { $set: { homeroomTeacherId: null } }
      ),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
