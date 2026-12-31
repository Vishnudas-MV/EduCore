import type { NextFunction, Request, Response } from 'express';
import { AuditLog } from '../models/AuditLog.js';

export function auditMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }

  res.on('finish', () => {
    if (
      !req.user ||
      req.path === '/auth/login' ||
      req.path === '/auth/logout' ||
      req.path.startsWith('/health')
    ) {
      return;
    }
    const cleanPath = req.originalUrl.split('?')[0].replace(/^\/api\/?/, '');
    const segments = cleanPath.split('/').filter(Boolean);
    const resource = segments[0] || 'unknown';
    const resourceId =
      typeof req.params?.id === 'string'
        ? req.params.id
        : typeof req.params?.classId === 'string'
          ? req.params.classId
          : typeof req.params?.studentId === 'string'
            ? req.params.studentId
            : segments[1];
    AuditLog.create({
      institutionId: req.user.institutionId,
      actorId: req.user.id,
      actorRole: req.user.role,
      action: req.method,
      resource,
      resourceId,
      statusCode: res.statusCode,
      ip: req.ip,
    }).catch(() => {
      // Never fail user requests because audit logging encountered a transient error
    });
  });

  next();
}
