import mongoose, { Schema, Types } from 'mongoose';

export interface IDepartment {
  _id: Types.ObjectId;
  institutionId: string;
  name: string;
  code: string;
  headTeacherId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const departmentSchema = new Schema<IDepartment>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 16 },
    headTeacherId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
departmentSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Department = mongoose.model<IDepartment>('Department', departmentSchema);

export interface ISubject {
  _id: Types.ObjectId;
  institutionId: string;
  name: string;
  code: string;
  departmentId?: Types.ObjectId | null;
  credits: number;
  isElective: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<ISubject>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
    departmentId: { type: Schema.Types.ObjectId, ref: 'Department', default: null },
    credits: { type: Number, default: 1, min: 0, max: 20 },
    isElective: { type: Boolean, default: false },
  },
  { timestamps: true }
);
subjectSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export const Subject = mongoose.model<ISubject>('Subject', subjectSchema);

export interface IGradeBand {
  label: string;
  minScore: number;
  maxScore: number;
  gpa: number;
  remarks?: string;
}

export interface IGradingScheme {
  _id: Types.ObjectId;
  institutionId: string;
  name: string;
  isDefault: boolean;
  bands: IGradeBand[];
  createdAt: Date;
  updatedAt: Date;
}

const gradingSchemeSchema = new Schema<IGradingScheme>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    isDefault: { type: Boolean, default: false },
    bands: [
      {
        label: { type: String, required: true, trim: true, maxlength: 10 },
        minScore: { type: Number, required: true, min: 0, max: 100 },
        maxScore: { type: Number, required: true, min: 0, max: 100 },
        gpa: { type: Number, required: true, min: 0, max: 10 },
        remarks: { type: String, trim: true, default: '' },
      },
    ],
  },
  { timestamps: true }
);
gradingSchemeSchema.index({ institutionId: 1, name: 1 }, { unique: true });

export const GradingScheme = mongoose.model<IGradingScheme>('GradingScheme', gradingSchemeSchema);

export interface ITerm {
  _id: Types.ObjectId;
  institutionId: string;
  academicYearId: Types.ObjectId;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const termSchema = new Schema<ITerm>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    isCurrent: { type: Boolean, default: false },
  },
  { timestamps: true }
);
termSchema.index({ institutionId: 1, academicYearId: 1, name: 1 }, { unique: true });

export const Term = mongoose.model<ITerm>('Term', termSchema);
