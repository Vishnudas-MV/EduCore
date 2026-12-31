import mongoose, { Schema, Types } from 'mongoose';

export type NoticeAudience = 'everyone' | 'teachers' | 'class';

export interface INotice {
  _id: Types.ObjectId;
  institutionId: string;
  title: string;
  body: string;
  audience: NoticeAudience;
  classId?: Types.ObjectId | null;
  authorId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const noticeSchema = new Schema<INotice>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    audience: { type: String, enum: ['everyone', 'teachers', 'class'], required: true },
    classId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', default: null },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

noticeSchema.index({ institutionId: 1, createdAt: -1 });

export const Notice = mongoose.model<INotice>('Notice', noticeSchema);
