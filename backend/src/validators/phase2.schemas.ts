import { z } from 'zod';
import { objectIdSchema } from './schemas.js';

const isoDayRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createFeeStructureSchema = z.object({
  name: z.string().trim().min(2).max(120),
  classId: objectIdSchema.nullable().optional().default(null),
  amount: z.coerce.number().min(0),
  frequency: z.enum(['monthly', 'term', 'annual', 'one_time']).default('term'),
  dueDate: z.string().optional().default(''),
});

export const createInvoiceSchema = z.object({
  studentId: objectIdSchema,
  feeStructureId: objectIdSchema.nullable().optional().default(null),
  title: z.string().trim().min(2).max(140),
  amount: z.coerce.number().min(0),
  concession: z.coerce.number().min(0).optional().default(0),
  dueDate: z.string().regex(isoDayRegex, 'Invalid due date (YYYY-MM-DD)'),
});

export const recordPaymentSchema = z.object({
  amount: z.coerce.number().positive(),
  method: z.enum(['cash', 'card', 'bank_transfer', 'online']).default('bank_transfer'),
  reference: z.string().trim().max(100).optional().default(''),
});

export const createBookSchema = z.object({
  title: z.string().trim().min(1).max(160),
  author: z.string().trim().min(1).max(120),
  isbn: z.string().trim().max(32).optional().default(''),
  category: z.string().trim().max(60).optional().default('General'),
  totalCopies: z.coerce.number().int().min(1).max(500).default(1),
  shelf: z.string().trim().max(40).optional().default(''),
});

export const issueBookSchema = z.object({
  bookId: objectIdSchema,
  borrowerId: objectIdSchema,
  dueDate: z.string().regex(isoDayRegex, 'Invalid due date (YYYY-MM-DD)'),
});

export const returnBookSchema = z.object({
  fineAmount: z.coerce.number().min(0).optional().default(0),
});

export const sendMessageSchema = z.object({
  recipientId: objectIdSchema,
  studentId: objectIdSchema.nullable().optional().default(null),
  subject: z.string().trim().min(1).max(140),
  body: z.string().trim().min(1).max(4000),
});

export const createMeetingSchema = z.object({
  participantIds: z.array(objectIdSchema).min(1),
  studentId: objectIdSchema.nullable().optional().default(null),
  title: z.string().trim().min(2).max(140),
  scheduledFor: z.string().min(4).max(40),
  durationMinutes: z.coerce.number().int().min(10).max(180).default(30),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const sendNotificationSchema = z.object({
  userId: objectIdSchema,
  channel: z.enum(['in_app', 'email', 'sms', 'push']).default('in_app'),
  title: z.string().trim().min(1).max(140),
  body: z.string().trim().min(1).max(1000),
  category: z.enum(['attendance', 'fee', 'exam', 'message', 'general']).default('general'),
});
