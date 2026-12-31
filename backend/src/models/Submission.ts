import mongoose, { Schema, Types } from 'mongoose';

export interface ISubmission {
  _id: Types.ObjectId;
  institutionId: string;
  assignmentId: Types.ObjectId;
  studentId: Types.ObjectId;
  handedInAt?: Date | null;
  answer?: string;
  score?: number | null;
  feedback?: string;
  gradedById?: Types.ObjectId | null;
  gradedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const submissionSchema = new Schema<ISubmission>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    assignmentId: { type: Schema.Types.ObjectId, ref: 'Assignment', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    handedInAt: { type: Date, default: null },
    answer: { type: String, maxlength: 5000, default: '' },
    score: { type: Number, min: 0, max: 100, default: null },
    feedback: { type: String, maxlength: 1000, default: '' },
    gradedById: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    gradedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

export const Submission = mongoose.model<ISubmission>('Submission', submissionSchema);
