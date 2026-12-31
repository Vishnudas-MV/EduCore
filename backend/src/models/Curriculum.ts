import mongoose, { Schema, Types } from 'mongoose';

export interface ICurriculumUnit {
  _id?: Types.ObjectId;
  title: string;
  description: string;
  outcomes: string[];
  estimatedPeriods: number;
  completed: boolean;
}

export interface ICurriculum {
  _id: Types.ObjectId;
  institutionId: string;
  subject: string;
  gradeLevel: string;
  academicYearId?: Types.ObjectId | null;
  units: ICurriculumUnit[];
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const curriculumSchema = new Schema<ICurriculum>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    gradeLevel: { type: String, required: true, trim: true, maxlength: 40 },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    units: [
      {
        title: { type: String, required: true, trim: true, maxlength: 140 },
        description: { type: String, trim: true, default: '', maxlength: 1000 },
        outcomes: [{ type: String, trim: true, maxlength: 240 }],
        estimatedPeriods: { type: Number, default: 4, min: 1, max: 100 },
        completed: { type: Boolean, default: false },
      },
    ],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

curriculumSchema.index({ institutionId: 1, subject: 1, gradeLevel: 1 });

export const Curriculum = mongoose.model<ICurriculum>('Curriculum', curriculumSchema);
