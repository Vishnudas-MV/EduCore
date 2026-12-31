import { z } from 'zod';
import { SUBJECTS } from '../utils/school.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const isoDayRegex = /^\d{4}-\d{2}-\d{2}$/;

export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid identifier');

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(120),
  password: z.string().min(1, 'Password is required').max(128),
});

export const createStudentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  class: objectIdSchema,
  guardian: z
    .object({
      name: z.string().trim().max(80).optional().default(''),
      phone: z.string().trim().max(30).optional().default(''),
    })
    .optional(),
});

export const updateStudentSchema = createStudentSchema.partial();

export const createTeacherSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  subject: z.enum(SUBJECTS),
});

export const updateTeacherSchema = createTeacherSchema.partial();

export const createClassSchema = z.object({
  name: z.string().trim().min(1).max(20),
  code: z.string().trim().max(24).optional().default(''),
  section: z.string().trim().max(12).optional().default(''),
  room: z.string().trim().max(30).optional().default(''),
  description: z.string().trim().max(400).optional().default(''),
  subjects: z.array(z.string().trim().min(1).max(40)).optional().default([]),
  status: z.enum(['active', 'archived']).optional().default('active'),
  capacity: z.coerce.number().int().min(1).max(60).optional().default(24),
  academicYear: objectIdSchema.nullable().optional().default(null),
  homeroom: objectIdSchema.nullable().optional().default(null),
});

export const updateClassSchema = createClassSchema.partial();

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email('Valid email is required').max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(240).optional(),
  dateOfBirth: z
    .string()
    .trim()
    .refine((v) => !v || isoDayRegex.test(v), 'Invalid date format (YYYY-MM-DD)')
    .optional(),
  gender: z.string().trim().max(30).optional(),
  portrait: z.coerce.number().int().min(0).max(520).optional(),
  qualification: z.string().trim().max(120).optional(),
  specialization: z.string().trim().max(120).optional(),
  department: z.string().trim().max(80).optional(),
  emergencyContact: z
    .object({
      name: z.string().trim().max(80).optional().default(''),
      phone: z.string().trim().max(30).optional().default(''),
    })
    .optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128),
});

export const createLessonSchema = z.object({
  class: objectIdSchema,
  teacher: objectIdSchema,
  subject: z.string().trim().min(1).max(40),
  room: z.string().trim().min(1).max(30),
  day: z.number().int().min(1).max(5),
  period: z.number().int().min(1).max(6),
});

export const updateSeatSchema = z.object({
  student: objectIdSchema,
  seat: z.number().int().min(0).max(23),
});

export const saveAttendanceSchema = z.object({
  day: z.string().regex(isoDayRegex, 'Invalid date format (YYYY-MM-DD)'),
  marks: z
    .array(
      z.object({
        student: objectIdSchema,
        status: z.enum(['present', 'late', 'absent']),
      })
    )
    .min(1),
});

export const createAssignmentSchema = z.object({
  class: objectIdSchema,
  title: z.string().trim().min(2).max(120),
  details: z.string().trim().max(2000).optional().default(''),
  due: z.string().regex(isoDayRegex, 'Invalid due date'),
  outOf: z.number().int().min(1).max(100).default(100),
});

export const saveMarksSchema = z.object({
  marks: z
    .array(
      z.object({
        student: objectIdSchema,
        score: z.number().min(0).max(100).nullable(),
        feedback: z.string().max(1000).optional().default(''),
      })
    )
    .min(1),
});

export const handInSchema = z.object({
  answer: z.string().trim().min(1, 'Answer cannot be empty').max(5000),
});

export const updateReportSchema = z.object({
  comment: z
    .array(
      z.object({
        from: z.string().trim().min(1).max(50),
        text: z.string().trim().min(1).max(800),
      })
    )
    .default([]),
  status: z.enum(['empty', 'draft', 'approved']),
});

export const generateCommentSchema = z.object({
  tone: z.enum(['warm', 'direct', 'short']).default('warm'),
});

export const createNoticeSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    body: z.string().trim().min(2).max(2000),
    audience: z.enum(['everyone', 'teachers', 'class']),
    class: objectIdSchema.optional(),
  })
  .refine((data) => data.audience !== 'class' || Boolean(data.class), {
    message: 'Class is required when audience is class',
    path: ['class'],
  });

export const createEventSchema = z.object({
  title: z.string().trim().min(2).max(80),
  day: z.string().regex(isoDayRegex, 'Invalid date format'),
  time: z.string().trim().max(20).optional().default(''),
  kind: z.enum(['event', 'exam', 'holiday']).default('event'),
});

export const attendanceQuerySchema = z.object({
  day: z.string().regex(isoDayRegex, 'Invalid date format (YYYY-MM-DD)').optional(),
});

export const auditLogQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
});

export const createAcademicYearSchema = z.object({
  name: z.string().trim().min(4).max(30),
  term: z.string().trim().min(2).max(30).default('Autumn'),
  startDate: z.string().regex(isoDayRegex),
  endDate: z.string().regex(isoDayRegex),
  isCurrent: z.boolean().optional().default(false),
});
