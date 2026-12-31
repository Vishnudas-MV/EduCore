import type { NextFunction, Request, Response } from 'express';
import { AcademicYear } from '../models/AcademicYear.js';
import { AuditLog } from '../models/AuditLog.js';
import { notFound } from '../utils/errors.js';

export async function listAcademicYears(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const years = await AcademicYear.find({ institutionId: req.user!.institutionId })
      .sort({ startDate: -1 })
      .lean();
    res.json(
      years.map((y) => ({
        id: y._id.toString(),
        name: y.name,
        term: y.term,
        startDate: y.startDate,
        endDate: y.endDate,
        isCurrent: y.isCurrent,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const { name, term, startDate, endDate, isCurrent } = req.body as {
      name: string;
      term: string;
      startDate: string;
      endDate: string;
      isCurrent: boolean;
    };

    if (isCurrent) {
      await AcademicYear.updateMany({ institutionId }, { $set: { isCurrent: false } });
    }

    const created = await AcademicYear.create({
      institutionId,
      name,
      term,
      startDate,
      endDate,
      isCurrent,
    });

    res.status(201).json({
      id: created._id.toString(),
      name: created.name,
      term: created.term,
      startDate: created.startDate,
      endDate: created.endDate,
      isCurrent: created.isCurrent,
    });
  } catch (err) {
    next(err);
  }
}

export async function activateAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const year = await AcademicYear.findOne({ _id: req.params.id, institutionId });
    if (!year) throw notFound('Academic year not found');

    await AcademicYear.updateMany({ institutionId }, { $set: { isCurrent: false } });
    year.isCurrent = true;
    await year.save();

    res.json({ ok: true, id: year._id.toString(), name: year.name });
  } catch (err) {
    next(err);
  }
}

export async function listAuditLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const limit = typeof req.query.limit === 'number' ? req.query.limit : Number(req.query.limit) || 50;
    const logs = await AuditLog.find({ institutionId: req.user!.institutionId })
      .populate('actorId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(Math.min(200, Math.max(1, limit)))
      .lean();
    res.json(logs);
  } catch (err) {
    next(err);
  }
}
