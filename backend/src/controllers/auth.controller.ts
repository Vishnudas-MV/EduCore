import bcrypt from 'bcryptjs';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AUTH_COOKIE_NAME } from '../middlewares/auth.middleware.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Lesson } from '../models/Lesson.js';
import { User } from '../models/User.js';
import { badRequest, conflict, notFound, unauthorized } from '../utils/errors.js';

function signToken(userId: string, institutionId: string, role: string): string {
  return jwt.sign({ sub: userId, institutionId, role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

async function formatAuthUser(userId: string) {
  const user = await User.findById(userId).lean();
  if (!user) return null;

  let cls: { _id: string; name: string; section?: string } | undefined;
  if (user.classId) {
    const found = await ClassGroup.findById(user.classId).select('_id name section').lean();
    if (found) {
      cls = {
        _id: found._id.toString(),
        name: found.name,
        ...(found.section ? { section: found.section } : {}),
      };
    }
  }

  let assignedClasses: { _id: string; name: string }[] = [];
  if (user.role === 'teacher') {
    const [lessonClassIds, homerooms] = await Promise.all([
      Lesson.distinct('classId', { institutionId: user.institutionId, teacherId: user._id }),
      ClassGroup.find({ institutionId: user.institutionId, homeroomTeacherId: user._id })
        .select('_id name')
        .lean(),
    ]);
    const idSet = new Set([
      ...lessonClassIds.map((id) => id.toString()),
      ...homerooms.map((c) => c._id.toString()),
    ]);
    if (idSet.size > 0) {
      const classes = await ClassGroup.find({
        institutionId: user.institutionId,
        _id: { $in: [...idSet] },
      })
        .select('_id name')
        .sort({ name: 1 })
        .lean();
      assignedClasses = classes.map((c) => ({ _id: c._id.toString(), name: c.name }));
    }
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    roles: user.roles?.length ? user.roles : [user.role],
    portrait: user.portrait,
    phone: user.phone ?? '',
    address: user.address ?? '',
    dateOfBirth: user.dateOfBirth ?? '',
    gender: user.gender ?? '',
    ...(user.subject ? { subject: user.subject } : {}),
    ...(user.employeeId ? { employeeId: user.employeeId } : {}),
    ...(user.qualification ? { qualification: user.qualification } : {}),
    ...(user.specialization ? { specialization: user.specialization } : {}),
    ...(user.department ? { department: user.department } : {}),
    ...(user.admissionNo ? { admissionNo: user.admissionNo } : {}),
    ...(user.guardian?.name || user.guardian?.phone ? { guardian: user.guardian } : {}),
    ...(user.emergencyContact?.name || user.emergencyContact?.phone
      ? { emergencyContact: user.emergencyContact }
      : {}),
    ...(cls ? { class: cls } : {}),
    ...(user.role === 'teacher' ? { assignedClasses } : {}),
    createdAt: user.createdAt?.toISOString?.() ?? null,
  };
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const user = await User.findOne({ email: email.toLowerCase(), isActive: true })
      .select('+passwordHash')
      .lean();

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw unauthorized('Wrong email or password');
    }

    const token = signToken(user._id.toString(), user.institutionId, user.role);
    res.cookie(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
      maxAge: env.cookieMaxAgeMs,
    });

    res.json(await formatAuthUser(user._id.toString()));
  } catch (err) {
    next(err);
  }
}

export function logout(_req: Request, res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
  });
  res.json({ ok: true });
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized();
    const formatted = await formatAuthUser(req.user.id);
    if (!formatted) throw unauthorized('Session is no longer valid');
    res.json(formatted);
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw unauthorized();
    const user = await User.findOne({ _id: req.user.id, isActive: true });
    if (!user) throw notFound('User not found');

    const body = req.body as {
      name?: string;
      email?: string;
      phone?: string;
      address?: string;
      dateOfBirth?: string;
      gender?: string;
      portrait?: number;
      qualification?: string;
      specialization?: string;
      department?: string;
      emergencyContact?: { name?: string; phone?: string };
    };

    if (body.name !== undefined) user.name = body.name;
    if (body.email !== undefined && body.email.toLowerCase() !== user.email) {
      const taken = await User.findOne({
        email: body.email.toLowerCase(),
        _id: { $ne: user._id },
      }).lean();
      if (taken) throw conflict('A user with this email already exists');
      user.email = body.email.toLowerCase();
    }
    if (body.phone !== undefined) user.phone = body.phone;
    if (body.address !== undefined) user.address = body.address;
    if (body.dateOfBirth !== undefined) user.dateOfBirth = body.dateOfBirth;
    if (body.gender !== undefined) user.gender = body.gender;
    if (body.portrait !== undefined) user.portrait = body.portrait;
    if (body.emergencyContact !== undefined) {
      user.emergencyContact = {
        name: body.emergencyContact.name ?? '',
        phone: body.emergencyContact.phone ?? '',
      };
    }

    // Teacher-permitted professional fields only
    if (user.role === 'teacher' || user.role === 'admin' || user.role === 'super_admin') {
      if (body.qualification !== undefined) user.qualification = body.qualification;
      if (body.specialization !== undefined) user.specialization = body.specialization;
      if (body.department !== undefined) user.department = body.department;
    }

    await user.save();
    res.json(await formatAuthUser(user._id.toString()));
  } catch (err) {
    next(err);
  }
}

export async function changePassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) throw unauthorized();
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    if (currentPassword === newPassword) {
      throw badRequest('New password must be different from your current password');
    }

    const user = await User.findOne({ _id: req.user.id, isActive: true }).select('+passwordHash');
    if (!user) throw notFound('User not found');

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw unauthorized('Current password is incorrect');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ ok: true, message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
}
