import mongoose, { Schema, Types } from 'mongoose';

export type ClassStatus = 'active' | 'archived';

export interface IClassGroup {
  _id: Types.ObjectId;
  institutionId: string;
  name: string;
  code?: string;
  section?: string;
  room: string;
  description?: string;
  subjects: string[];
  status: ClassStatus;
  homeroomTeacherId?: Types.ObjectId | null;
  academicYearId?: Types.ObjectId | null;
  capacity: number;
  createdAt: Date;
  updatedAt: Date;
}

const classGroupSchema = new Schema<IClassGroup>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    name: { type: String, required: true, trim: true, maxlength: 20 },
    code: { type: String, trim: true, maxlength: 24, default: '' },
    section: { type: String, trim: true, maxlength: 12, default: '' },
    room: { type: String, trim: true, maxlength: 30, default: '' },
    description: { type: String, trim: true, maxlength: 400, default: '' },
    subjects: { type: [String], default: [] },
    status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
    homeroomTeacherId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
    capacity: { type: Number, default: 24, min: 1, max: 60 },
  },
  { timestamps: true }
);

classGroupSchema.index({ institutionId: 1, name: 1 }, { unique: true });

export const ClassGroup = mongoose.model<IClassGroup>('ClassGroup', classGroupSchema);
