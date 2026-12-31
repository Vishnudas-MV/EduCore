import mongoose, { Schema, Types } from 'mongoose';

export type AttendanceStatus = 'present' | 'late' | 'absent';

export interface IAttendanceMark {
  studentId: Types.ObjectId;
  status: AttendanceStatus;
}

export interface IAttendanceRecord {
  _id: Types.ObjectId;
  institutionId: string;
  classId: Types.ObjectId;
  day: string;
  savedById: Types.ObjectId;
  savedByName: string;
  savedAt: Date;
  marks: IAttendanceMark[];
  createdAt: Date;
  updatedAt: Date;
}

const attendanceRecordSchema = new Schema<IAttendanceRecord>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', required: true, index: true },
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    savedById: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    savedByName: { type: String, required: true },
    savedAt: { type: Date, default: Date.now },
    marks: [
      {
        _id: false,
        studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        status: { type: String, enum: ['present', 'late', 'absent'], required: true },
      },
    ],
  },
  { timestamps: true }
);

attendanceRecordSchema.index({ institutionId: 1, classId: 1, day: 1 }, { unique: true });
attendanceRecordSchema.index({ institutionId: 1, day: -1 });

export const AttendanceRecord = mongoose.model<IAttendanceRecord>(
  'AttendanceRecord',
  attendanceRecordSchema
);
