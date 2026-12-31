import { z } from 'zod';
import { objectIdSchema } from './schemas.js';

const isoDayRegex = /^\d{4}-\d{2}-\d{2}$/;

// Super Admin: Institutions
export const createInstitutionSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric/hyphens').min(2).max(50),
  name: z.string().trim().min(2).max(120),
  domain: z.string().trim().max(120).optional().default(''),
  email: z.string().trim().email().max(120).optional().or(z.literal('')).default(''),
  phone: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(240).optional().default(''),
  plan: z.enum(['free', 'standard', 'enterprise']).optional().default('standard'),
  subscriptionStatus: z.enum(['active', 'trial', 'suspended']).optional().default('active'),
  maxStudents: z.coerce.number().int().min(1).max(100000).optional().default(1000),
  maxTeachers: z.coerce.number().int().min(1).max(10000).optional().default(100),
  initialAdmin: z
    .object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email().max(120),
    })
    .optional(),
});

export const updateInstitutionSchema = createInstitutionSchema
  .omit({ slug: true, initialAdmin: true })
  .partial()
  .extend({
    isActive: z.boolean().optional(),
    settings: z
      .object({
        timezone: z.string().trim().max(60).optional(),
        attendanceAlertThreshold: z.coerce.number().min(0).max(100).optional(),
        defaultGradingSchemeId: objectIdSchema.nullable().optional(),
        allowParentMessaging: z.boolean().optional(),
        requireApprovalForMarksPublish: z.boolean().optional(),
        requireApprovalForPromotion: z.boolean().optional(),
      })
      .optional(),
  });

export const updateInstitutionSettingsSchema = z.object({
  timezone: z.string().trim().max(60).optional(),
  attendanceAlertThreshold: z.coerce.number().min(0).max(100).optional(),
  defaultGradingSchemeId: objectIdSchema.nullable().optional(),
  allowParentMessaging: z.boolean().optional(),
  requireApprovalForMarksPublish: z.boolean().optional(),
  requireApprovalForPromotion: z.boolean().optional(),
});

// School Config
export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(1).max(16),
  headTeacherId: objectIdSchema.nullable().optional().default(null),
});

export const createSubjectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(1).max(20),
  departmentId: objectIdSchema.nullable().optional().default(null),
  credits: z.coerce.number().min(0).max(20).optional().default(1),
  isElective: z.boolean().optional().default(false),
});

export const createGradingSchemeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  isDefault: z.boolean().optional().default(false),
  bands: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(10),
        minScore: z.coerce.number().min(0).max(100),
        maxScore: z.coerce.number().min(0).max(100),
        gpa: z.coerce.number().min(0).max(10),
        remarks: z.string().trim().max(120).optional().default(''),
      })
    )
    .min(1),
});

export const createTermSchema = z.object({
  academicYearId: objectIdSchema,
  name: z.string().trim().min(2).max(60),
  startDate: z.string().regex(isoDayRegex, 'Invalid date format (YYYY-MM-DD)'),
  endDate: z.string().regex(isoDayRegex, 'Invalid date format (YYYY-MM-DD)'),
  isCurrent: z.boolean().optional().default(false),
});

// Curriculum
export const createCurriculumSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  gradeLevel: z.string().trim().min(1).max(40),
  academicYearId: objectIdSchema.nullable().optional().default(null),
  units: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(140),
        description: z.string().trim().max(1000).optional().default(''),
        outcomes: z.array(z.string().trim().min(1).max(240)).optional().default([]),
        estimatedPeriods: z.coerce.number().int().min(1).max(100).optional().default(4),
        completed: z.boolean().optional().default(false),
      })
    )
    .default([]),
});

// Exams & Question Bank
export const createExamSchema = z.object({
  title: z.string().trim().min(2).max(140),
  academicYearId: objectIdSchema.nullable().optional().default(null),
  termId: objectIdSchema.nullable().optional().default(null),
  classId: objectIdSchema,
  subject: z.string().trim().min(1).max(80),
  examDate: z.string().regex(isoDayRegex, 'Invalid date format (YYYY-MM-DD)'),
  maxMarks: z.coerce.number().min(1).max(1000).default(100),
});

export const saveExamMarksSchema = z.object({
  results: z
    .array(
      z.object({
        studentId: objectIdSchema,
        score: z.number().min(0).max(1000).nullable(),
        grade: z.string().trim().max(10).optional().default(''),
        remarks: z.string().trim().max(400).optional().default(''),
      })
    )
    .min(1),
});

export const createQuestionBankSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  gradeLevel: z.string().trim().min(1).max(40),
  topic: z.string().trim().min(1).max(120),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  type: z.enum(['mcq', 'short', 'long']).default('short'),
  question: z.string().trim().min(5).max(2000),
  options: z.array(z.string().trim().max(300)).optional().default([]),
  answer: z.string().trim().max(2000).optional().default(''),
  marks: z.coerce.number().min(1).max(100).default(2),
});

// Workflows & Student Lifecycle
export const upsertWorkflowConfigSchema = z.object({
  type: z.enum(['leave_request', 'mark_publication', 'student_promotion', 'class_transfer', 'withdrawal']),
  enabled: z.boolean(),
  approverRoles: z.array(z.enum(['super_admin', 'admin', 'teacher', 'student', 'parent', 'accountant', 'librarian'])).min(1),
  requireReason: z.boolean().default(true),
});

export const createWorkflowRequestSchema = z.object({
  type: z.enum(['leave_request', 'mark_publication', 'student_promotion', 'class_transfer', 'withdrawal']),
  targetStudentId: objectIdSchema.nullable().optional().default(null),
  targetClassId: objectIdSchema.nullable().optional().default(null),
  payload: z.record(z.unknown()).optional().default({}),
  reason: z.string().trim().max(1000).optional().default(''),
});

export const decideWorkflowSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reviewNote: z.string().trim().max(1000).optional().default(''),
});

export const promoteStudentSchema = z.object({
  targetClassId: objectIdSchema,
  reason: z.string().trim().max(500).optional().default('Academic promotion'),
});

export const rolloverAcademicYearSchema = z.object({
  newYearName: z.string().trim().min(2).max(40),
  term: z.string().trim().min(2).max(40).default('Autumn'),
  startDate: z.string().regex(isoDayRegex, 'Invalid date format (YYYY-MM-DD)'),
  endDate: z.string().regex(isoDayRegex, 'Invalid date format (YYYY-MM-DD)'),
  classPromotions: z
    .array(
      z.object({
        fromClassId: objectIdSchema,
        toClassId: objectIdSchema,
      })
    )
    .optional()
    .default([]),
});
