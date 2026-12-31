import mongoose, { Schema, Types } from 'mongoose';

export type EventKind = 'event' | 'exam' | 'holiday';

export interface IEvent {
  _id: Types.ObjectId;
  institutionId: string;
  title: string;
  day: string;
  time?: string;
  kind: EventKind;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    title: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    time: { type: String, trim: true, maxlength: 20, default: '' },
    kind: { type: String, enum: ['event', 'exam', 'holiday'], required: true, default: 'event' },
  },
  { timestamps: true }
);

eventSchema.index({ institutionId: 1, day: 1 });

export const Event = mongoose.model<IEvent>('Event', eventSchema);
