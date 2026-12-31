import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, type UserRole } from '../models/User.js';
import { forbidden, unauthorized } from '../utils/errors.js';

export interface AuthUserContext {
  id: string;
  institutionId: string;
  name: string;
  email: string;
  role: UserRole;
  roles: UserRole[];
  customPermissions: string[];
  portrait: number;
  subject?: string;
  classId?: string | null;
  childrenIds?: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUserContext;
    }
  }
}

export const AUTH_COOKIE_NAME = 'educore_token';

interface JwtPayload {
  sub: string;
  institutionId: string;
  role: UserRole;
}

export function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw unauthorized('Please sign in');
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const user = await User.findById(decoded.sub).lean();
    if (!user || !user.isActive) {
      throw unauthorized('Session is no longer valid');
    }

    req.user = {
      id: user._id.toString(),
      institutionId: user.institutionId,
      name: user.name,
      email: user.email,
      role: user.role,
      roles: user.roles?.length ? user.roles : [user.role],
      customPermissions: user.customPermissions ?? [],
      portrait: user.portrait,
      subject: user.subject,
      classId: user.classId ? user.classId.toString() : null,
      childrenIds: (user.childrenIds ?? []).map((c) => c.toString()),
    };

    next();
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.TokenExpiredError) {
      next(unauthorized('Invalid or expired session'));
      return;
    }
    next(err);
  }
}

export function requireRole(...allowed: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const userRoles = new Set<UserRole>([req.user.role, ...req.user.roles]);
    if (userRoles.has('super_admin')) {
      next();
      return;
    }
    const hasRole = allowed.some((r) => userRoles.has(r));
    if (!hasRole) {
      next(forbidden('Insufficient role permissions'));
      return;
    }
    next();
  };
}
