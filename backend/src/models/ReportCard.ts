import mongoose, { Schema, Types } from 'mongoose';

export interface ICommentPiece {
  from: string;
  text: string;
}

export type ReportStatus = 'empty' | 'draft' | 'approved';

export interface IReportCard {
  _id: Types.ObjectId;
  institutionId: string;
  studentId: Types.ObjectId;
  term: string;
  academicYearId?: Types.ObjectId | null;
  comment: ICommentPiece[];
  status: ReportStatus;
  approvedById?: Types.ObjectId | null;
  approvedByName?: string | null;
  approvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const reportCardSchema = new Schema<IReportCard>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    term: { type: String, required: true, default: 'Autumn' },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    comment: [
      {
        _id: false,
        from: { type: String, required: true },
        text: { type: String, required: true, maxlength: 800 },
      },
    ],
    status: { type: String, enum: ['empty', 'draft', 'approved'], default: 'empty' },
    approvedById: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedByName: { type: String, default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

reportCardSchema.index({ institutionId: 1, studentId: 1, term: 1 }, { unique: true });

export const ReportCard = mongoose.model<IReportCard>('ReportCard', reportCardSchema);
