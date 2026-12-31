import mongoose, { Schema, Types } from 'mongoose';
import type { UserRole } from './User.js';

export type WorkflowType =
  | 'leave_request'
  | 'mark_publication'
  | 'student_promotion'
  | 'class_transfer'
  | 'withdrawal';

export interface IWorkflowConfig {
  _id: Types.ObjectId;
  institutionId: string;
  type: WorkflowType;
  enabled: boolean;
  approverRoles: UserRole[];
  requireReason: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const workflowConfigSchema = new Schema<IWorkflowConfig>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    type: {
      type: String,
      required: true,
      enum: ['leave_request', 'mark_publication', 'student_promotion', 'class_transfer', 'withdrawal'],
    },
    enabled: { type: Boolean, default: true },
    approverRoles: {
      type: [String],
      default: ['admin'],
    },
    requireReason: { type: Boolean, default: true },
  },
  { timestamps: true }
);
workflowConfigSchema.index({ institutionId: 1, type: 1 }, { unique: true });

export const WorkflowConfig = mongoose.model<IWorkflowConfig>('WorkflowConfig', workflowConfigSchema);

export type WorkflowStatus = 'pending' | 'approved' | 'rejected';

export interface IWorkflowRequest {
  _id: Types.ObjectId;
  institutionId: string;
  type: WorkflowType;
  requestedBy: Types.ObjectId;
  targetStudentId?: Types.ObjectId | null;
  targetClassId?: Types.ObjectId | null;
  payload: Record<string, unknown>;
  reason: string;
  status: WorkflowStatus;
  reviewedBy?: Types.ObjectId | null;
  reviewNote?: string;
  reviewedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const workflowRequestSchema = new Schema<IWorkflowRequest>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    type: {
      type: String,
      required: true,
      enum: ['leave_request', 'mark_publication', 'student_promotion', 'class_transfer', 'withdrawal'],
      index: true,
    },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetStudentId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    targetClassId: { type: Schema.Types.ObjectId, ref: 'ClassGroup', default: null },
    payload: { type: Schema.Types.Mixed, default: {} },
    reason: { type: String, trim: true, default: '', maxlength: 1000 },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewNote: { type: String, trim: true, default: '', maxlength: 1000 },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);
workflowRequestSchema.index({ institutionId: 1, status: 1, createdAt: -1 });

export const WorkflowRequest = mongoose.model<IWorkflowRequest>('WorkflowRequest', workflowRequestSchema);
