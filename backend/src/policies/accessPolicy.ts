import { Types } from 'mongoose';
import type { AuthUserContext } from '../middlewares/auth.middleware.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Lesson } from '../models/Lesson.js';
import { User } from '../models/User.js';
import { forbidden, notFound } from '../utils/errors.js';

export function hasAnyRole(user: AuthUserContext, ...allowed: string[]): boolean {
  const roles = new Set([user.role, ...user.roles]);
  return allowed.some((r) => roles.has(r as AuthUserContext['role']));
}

export function isAdminRole(user: AuthUserContext): boolean {
  return hasAnyRole(user, 'super_admin', 'admin');
}

export async function getTeacherClassIds(user: AuthUserContext): Promise<Types.ObjectId[]> {
  const [lessons, homerooms] = await Promise.all([
    Lesson.distinct('classId', { institutionId: user.institutionId, teacherId: user.id }),
    ClassGroup.find({ institutionId: user.institutionId, homeroomTeacherId: user.id })
      .select('_id')
      .lean(),
  ]);
  const set = new Map<string, Types.ObjectId>();
  for (const id of lessons) {
    set.set(id.toString(), new Types.ObjectId(id.toString()));
  }
  for (const c of homerooms) {
    set.set(c._id.toString(), c._id);
  }
  return [...set.values()];
}

export async function assertCanAccessClass(
  user: AuthUserContext,
  classId: string
): Promise<void> {
  if (isAdminRole(user)) return;
  if (hasAnyRole(user, 'teacher')) {
    const allowed = await getTeacherClassIds(user);
    if (allowed.some((id) => id.toString() === classId)) return;
    throw forbidden('You are not assigned to this class');
  }
  if (hasAnyRole(user, 'student') && user.classId === classId) {
    return;
  }
  throw forbidden('Access to this class is restricted');
}

export async function assertCanAccessStudent(
  user: AuthUserContext,
  studentId: string
): Promise<void> {
  const student = await User.findOne({
    _id: studentId,
    institutionId: user.institutionId,
    role: 'student',
  })
    .select('_id classId')
    .lean();

  if (!student) {
    throw notFound('Student not found');
  }

  if (isAdminRole(user)) return;

  if (hasAnyRole(user, 'teacher')) {
    if (!student.classId) {
      throw forbidden('Student is not assigned to a class');
    }
    const allowed = await getTeacherClassIds(user);
    if (allowed.some((id) => id.toString() === student.classId?.toString())) return;
    throw forbidden('You do not teach this student');
  }

  if (hasAnyRole(user, 'parent') && user.childrenIds?.includes(studentId)) {
    return;
  }

  if (hasAnyRole(user, 'student') && user.id === studentId) {
    return;
  }

  if (hasAnyRole(user, 'student')) {
    throw forbidden('Students can only access their own records');
  }

  if (hasAnyRole(user, 'parent')) {
    throw forbidden('Parents can only access their linked children');
  }

  throw forbidden();
}
