import mongoose, { Schema, Types } from 'mongoose';

export interface IVirtualAttendanceEvent {
  studentId: Types.ObjectId;
  joinedAt: Date;
  leftAt?: Date | null;
}

export interface IVirtualSession {
  _id: Types.ObjectId;
  institutionId: string;
  classId: Types.ObjectId;
  teacherId: Types.ObjectId;
  title: string;
  subject: string;
  meetingId: string;
  scheduledFor: string;
  status: 'scheduled' | 'live' | 'ended';
  attendanceEvents: IVirtualAttendanceEvent[];
  recordingUrl: string;
  transcript: string;
  createdAt: Date;
  updatedAt: Date;
}

const virtualSessionSchema = new Schema<IVirtualSession>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', required: true, index: true },
    teacherId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    subject: { type: String, required: true, trim: true, maxlength: 80 },
    meetingId: { type: String, required: true, trim: true },
    scheduledFor: { type: String, required: true },
    status: { type: String, enum: ['scheduled', 'live', 'ended'], default: 'scheduled' },
    attendanceEvents: [
      {
        studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        joinedAt: { type: Date, default: Date.now },
        leftAt: { type: Date, default: null },
      },
    ],
    recordingUrl: { type: String, trim: true, default: '' },
    transcript: { type: String, default: '' },
  },
  { timestamps: true }
);
export const VirtualSession = mongoose.model<IVirtualSession>('VirtualSession', virtualSessionSchema);

export interface ISchoolDocument {
  _id: Types.ObjectId;
  institutionId: string;
  uploadedBy: Types.ObjectId;
  studentId?: Types.ObjectId | null;
  documentType: 'certificate' | 'admission_form' | 'policy' | 'curriculum' | 'circular';
  title: string;
  rawText: string;
  extractedFields: Record<string, unknown>;
  verified: boolean;
  ragIndexed: boolean;
  visibility: 'all' | 'staff';
  createdAt: Date;
  updatedAt: Date;
}

const schoolDocumentSchema = new Schema<ISchoolDocument>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    documentType: {
      type: String,
      enum: ['certificate', 'admission_form', 'policy', 'curriculum', 'circular'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    rawText: { type: String, required: true, maxlength: 50000 },
    extractedFields: { type: Schema.Types.Mixed, default: {} },
    verified: { type: Boolean, default: false },
    ragIndexed: { type: Boolean, default: false },
    visibility: { type: String, enum: ['all', 'staff'], default: 'all' },
  },
  { timestamps: true }
);
schoolDocumentSchema.index({ institutionId: 1, documentType: 1 });

export const SchoolDocument = mongoose.model<ISchoolDocument>('SchoolDocument', schoolDocumentSchema);
