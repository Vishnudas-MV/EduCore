import mongoose, { Schema, Types } from 'mongoose';

export interface IExamResult {
  studentId: Types.ObjectId;
  score: number | null;
  grade?: string;
  remarks?: string;
}

export type ExamStatus = 'scheduled' | 'marks_entered' | 'published';

export interface IExam {
  _id: Types.ObjectId;
  institutionId: string;
  title: string;
  academicYearId?: Types.ObjectId | null;
  termId?: Types.ObjectId | null;
  classId: Types.ObjectId;
  subject: string;
  examDate: string;
  maxMarks: number;
  status: ExamStatus;
  results: IExamResult[];
  createdBy: Types.ObjectId;
  publishedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const examSchema = new Schema<IExam>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    termId: { type: Schema.Types.ObjectId, ref: 'Term', default: null },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', required: true, index: true },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    examDate: { type: String, required: true },
    maxMarks: { type: Number, required: true, default: 100, min: 1, max: 1000 },
    status: { type: String, enum: ['scheduled', 'marks_entered', 'published'], default: 'scheduled' },
    results: [
      {
        studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        score: { type: Number, default: null, min: 0 },
        grade: { type: String, trim: true, default: '' },
        remarks: { type: String, trim: true, default: '', maxlength: 400 },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

examSchema.index({ institutionId: 1, classId: 1, examDate: -1 });

export const Exam = mongoose.model<IExam>('Exam', examSchema);

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionType = 'mcq' | 'short' | 'long';

export interface IQuestionBankItem {
  _id: Types.ObjectId;
  institutionId: string;
  subject: string;
  gradeLevel: string;
  topic: string;
  difficulty: QuestionDifficulty;
  type: QuestionType;
  question: string;
  options: string[];
  answer: string;
  marks: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const questionBankSchema = new Schema<IQuestionBankItem>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    gradeLevel: { type: String, required: true, trim: true, maxlength: 40 },
    topic: { type: String, required: true, trim: true, maxlength: 120 },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    type: { type: String, enum: ['mcq', 'short', 'long'], default: 'short' },
    question: { type: String, required: true, trim: true, maxlength: 2000 },
    options: [{ type: String, trim: true, maxlength: 300 }],
    answer: { type: String, trim: true, default: '', maxlength: 2000 },
    marks: { type: Number, default: 2, min: 1, max: 100 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

questionBankSchema.index({ institutionId: 1, subject: 1, difficulty: 1 });

export const QuestionBankItem = mongoose.model<IQuestionBankItem>('QuestionBankItem', questionBankSchema);
