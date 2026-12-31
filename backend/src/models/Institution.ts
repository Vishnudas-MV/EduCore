import mongoose, { Schema, Types } from 'mongoose';

export type SubscriptionPlan = 'free' | 'standard' | 'enterprise';
export type SubscriptionStatus = 'active' | 'trial' | 'suspended';

export interface IInstitution {
  _id: Types.ObjectId;
  slug: string; // matches User.institutionId
  name: string;
  domain?: string;
  email?: string;
  phone?: string;
  address?: string;
  plan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  maxStudents: number;
  maxTeachers: number;
  settings: {
    timezone: string;
    attendanceAlertThreshold: number;
    defaultGradingSchemeId?: Types.ObjectId | null;
    allowParentMessaging: boolean;
    requireApprovalForMarksPublish: boolean;
    requireApprovalForPromotion: boolean;
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const institutionSchema = new Schema<IInstitution>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    domain: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    plan: { type: String, enum: ['free', 'standard', 'enterprise'], default: 'standard' },
    subscriptionStatus: { type: String, enum: ['active', 'trial', 'suspended'], default: 'active' },
    maxStudents: { type: Number, default: 1000, min: 1 },
    maxTeachers: { type: Number, default: 100, min: 1 },
    settings: {
      timezone: { type: String, default: 'UTC' },
      attendanceAlertThreshold: { type: Number, default: 75, min: 0, max: 100 },
      defaultGradingSchemeId: { type: Schema.Types.ObjectId, ref: 'GradingScheme', default: null },
      allowParentMessaging: { type: Boolean, default: true },
      requireApprovalForMarksPublish: { type: Boolean, default: false },
      requireApprovalForPromotion: { type: Boolean, default: true },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Institution = mongoose.model<IInstitution>('Institution', institutionSchema);
