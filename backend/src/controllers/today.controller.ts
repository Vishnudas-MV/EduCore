import type { NextFunction, Request, Response } from 'express';
import { getPrincipalToday, getTeacherToday } from '../services/analytics.service.js';

export async function principalToday(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getPrincipalToday(req.user!.institutionId);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function teacherToday(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getTeacherToday(
      req.user!.institutionId,
      req.user!.id,
      req.user!.subject
    );
    res.json(data);
  } catch (err) {
    next(err);
  }
}
