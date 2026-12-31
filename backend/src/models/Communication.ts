import mongoose, { Schema, Types } from 'mongoose';

export interface IMessage {
  _id: Types.ObjectId;
  institutionId: string;
  senderId: Types.ObjectId;
  recipientId: Types.ObjectId;
  studentId?: Types.ObjectId | null;
  subject: string;
  body: string;
  readAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    subject: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Message = mongoose.model<IMessage>('Message', messageSchema);

export interface IMeeting {
  _id: Types.ObjectId;
  institutionId: string;
  organizerId: Types.ObjectId;
  participantIds: Types.ObjectId[];
  studentId?: Types.ObjectId | null;
  title: string;
  scheduledFor: string;
  durationMinutes: number;
  status: 'scheduled' | 'completed' | 'cancelled';
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const meetingSchema = new Schema<IMeeting>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    organizerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    participantIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    studentId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    scheduledFor: { type: String, required: true },
    durationMinutes: { type: Number, default: 30, min: 10, max: 180 },
    status: { type: String, enum: ['scheduled', 'completed', 'cancelled'], default: 'scheduled' },
    notes: { type: String, trim: true, default: '', maxlength: 1000 },
  },
  { timestamps: true }
);

export const Meeting = mongoose.model<IMeeting>('Meeting', meetingSchema);

export interface INotification {
  _id: Types.ObjectId;
  institutionId: string;
  userId: Types.ObjectId;
  channel: 'in_app' | 'email' | 'sms' | 'push';
  title: string;
  body: string;
  category: 'attendance' | 'fee' | 'exam' | 'message' | 'general';
  read: boolean;
  deliveryStatus: 'queued' | 'sent';
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    channel: { type: String, enum: ['in_app', 'email', 'sms', 'push'], default: 'in_app' },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
    category: { type: String, enum: ['attendance', 'fee', 'exam', 'message', 'general'], default: 'general' },
    read: { type: Boolean, default: false },
    deliveryStatus: { type: String, enum: ['queued', 'sent'], default: 'sent' },
  },
  { timestamps: true }
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
