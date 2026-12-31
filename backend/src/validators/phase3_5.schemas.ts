import { z } from 'zod';
import { objectIdSchema } from './schemas.js';

export const createVirtualSessionSchema = z.object({
  classId: objectIdSchema,
  title: z.string().trim().min(2).max(140),
  subject: z.string().trim().min(1).max(80),
  scheduledFor: z.string().min(4).max(40),
});

export const uploadDocumentSchema = z.object({
  documentType: z.enum(['certificate', 'admission_form', 'policy', 'curriculum', 'circular']),
  title: z.string().trim().min(2).max(160),
  rawText: z.string().trim().min(5).max(50000),
  studentId: objectIdSchema.nullable().optional().default(null),
  visibility: z.enum(['all', 'staff']).optional().default('all'),
});

export const aiFeedbackSchema = z.object({
  studentName: z.string().trim().min(1).max(100),
  assignmentTitle: z.string().trim().min(1).max(140),
  score: z.coerce.number().min(0),
  maxScore: z.coerce.number().positive().default(100),
  answer: z.string().max(5000).optional().default(''),
});

export const aiLessonPlanSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  gradeLevel: z.string().trim().min(1).max(40),
  topic: z.string().trim().min(2).max(140),
  durationMinutes: z.coerce.number().int().min(15).max(180).default(45),
  outcomes: z.array(z.string().trim().max(240)).optional().default([]),
});

export const aiQuestionPaperSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  gradeLevel: z.string().trim().min(1).max(40),
  topics: z.array(z.string().trim().min(1).max(120)).min(1),
  totalMarks: z.coerce.number().int().min(10).max(200).default(50),
});

export const ragQuerySchema = z.object({
  question: z.string().trim().min(2).max(1000),
});

export const nlAnalyticsSchema = z.object({
  question: z.string().trim().min(3).max(500),
});
