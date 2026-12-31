import mongoose, { Schema, Types } from 'mongoose';

export interface IAssignment {
  _id: Types.ObjectId;
  institutionId: string;
  classId: Types.ObjectId;
  teacherId: Types.ObjectId;
  subject: string;
  title: string;
  details: string;
  due: string;
  outOf: number;
  academicYearId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const assignmentSchema = new Schema<IAssignment>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', required: true, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    details: { type: String, default: '', maxlength: 2000 },
    due: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    outOf: { type: Number, required: true, min: 1, max: 100, default: 100 },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
  },
  { timestamps: true }
);

assignmentSchema.index({ institutionId: 1, teacherId: 1, due: -1 });
assignmentSchema.index({ institutionId: 1, classId: 1, due: -1 });

export const Assignment = mongoose.model<IAssignment>('Assignment', assignmentSchema);
