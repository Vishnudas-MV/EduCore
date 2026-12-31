import { AuditLog, type IAuditChange } from '../models/AuditLog.js';
import type { AuthUserContext } from '../middlewares/auth.middleware.js';

export interface AuditEventInput {
  actor?: AuthUserContext;
  institutionId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  statusCode?: number;
  reason?: string;
  changes?: IAuditChange[];
  metadata?: Record<string, unknown>;
}

export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  try {
    await AuditLog.create({
      institutionId: input.institutionId ?? input.actor?.institutionId ?? 'default',
      actorId: input.actor?.id ?? null,
      actorRole: input.actor?.role,
      action: input.action,
      resource: input.resource,
      resourceId: input.resourceId,
      statusCode: input.statusCode ?? 200,
      reason: input.reason,
      changes: input.changes,
      metadata: input.metadata,
    });
  } catch {
    // Audit logging must not break primary business transactions
  }
}

export function diffFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: string[]
): IAuditChange[] {
  const changes: IAuditChange[] = [];
  for (const field of fields) {
    const prev = before[field];
    const next = after[field];
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      changes.push({ field, before: prev ?? null, after: next ?? null });
    }
  }
  return changes;
}
