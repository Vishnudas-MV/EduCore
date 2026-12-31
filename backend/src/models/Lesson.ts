import mongoose, { Schema, Types } from 'mongoose';

export interface ILesson {
  _id: Types.ObjectId;
  institutionId: string;
  classId: Types.ObjectId;
  teacherId: Types.ObjectId;
  subject: string;
  room: string;
  day: number;
  period: number;
  academicYearId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const lessonSchema = new Schema<ILesson>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', required: true, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    subject: { type: String, required: true, trim: true },
    room: { type: String, required: true, trim: true, maxlength: 30 },
    day: { type: Number, required: true, min: 1, max: 5 },
    period: { type: Number, required: true, min: 1, max: 6 },
    academicYearId: { type: Schema.Types.ObjectId, ref: 'AcademicYear', default: null },
  },
  { timestamps: true }
);

lessonSchema.index({ institutionId: 1, classId: 1, day: 1, period: 1 }, { unique: true });
lessonSchema.index({ institutionId: 1, teacherId: 1, day: 1, period: 1 }, { unique: true });

export const Lesson = mongoose.model<ILesson>('Lesson', lessonSchema);
