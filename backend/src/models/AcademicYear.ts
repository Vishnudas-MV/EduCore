import mongoose, { Schema, Types } from 'mongoose';

export interface IAcademicYear {
  _id: Types.ObjectId;
  institutionId: string;
  name: string;
  term: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const academicYearSchema = new Schema<IAcademicYear>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    name: { type: String, required: true, trim: true },
    term: { type: String, required: true, default: 'Autumn', trim: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    isCurrent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

academicYearSchema.index({ institutionId: 1, name: 1 }, { unique: true });

export const AcademicYear = mongoose.model<IAcademicYear>('AcademicYear', academicYearSchema);
