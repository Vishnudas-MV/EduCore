import mongoose, { Schema, Types } from 'mongoose';

export interface IAuditChange {
  field: string;
  before: unknown;
  after: unknown;
}

export interface IAuditLog {
  _id: Types.ObjectId;
  institutionId: string;
  actorId?: Types.ObjectId | null;
  actorRole?: string;
  action: string;
  resource: string;
  resourceId?: string;
  statusCode: number;
  ip?: string;
  reason?: string;
  changes?: IAuditChange[];
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    institutionId: { type: String, required: true, default: 'default', index: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    actorRole: { type: String },
    action: { type: String, required: true },
    resource: { type: String, required: true },
    resourceId: { type: String },
    statusCode: { type: Number, required: true },
    ip: { type: String },
    reason: { type: String, maxlength: 500 },
    changes: [
      {
        field: { type: String, required: true },
        before: { type: Schema.Types.Mixed },
        after: { type: Schema.Types.Mixed },
      },
    ],
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ institutionId: 1, createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
