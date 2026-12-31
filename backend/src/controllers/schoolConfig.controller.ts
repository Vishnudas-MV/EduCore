import type { NextFunction, Request, Response } from 'express';
import { Institution } from '../models/Institution.js';
import { Department, GradingScheme, Subject, Term } from '../models/SchoolConfig.js';
import { recordAuditEvent } from '../services/audit.service.js';
import { conflict, notFound } from '../utils/errors.js';

export async function listDepartments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await Department.find({ institutionId: req.user!.institutionId }).sort({ name: 1 }).lean();
    res.json(items.map((d) => ({ id: d._id.toString(), name: d.name, code: d.code, headTeacherId: d.headTeacherId?.toString() ?? null })));
  } catch (err) {
    next(err);
  }
}

export async function createDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const exists = await Department.findOne({ institutionId, code: req.body.code.toUpperCase() }).lean();
    if (exists) throw conflict('Department code already exists');
    const created = await Department.create({ institutionId, ...req.body });
    res.status(201).json({ id: created._id.toString(), name: created.name, code: created.code, headTeacherId: created.headTeacherId?.toString() ?? null });
  } catch (err) {
    next(err);
  }
}

export async function deleteDepartment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await Department.findOneAndDelete({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!deleted) throw notFound('Department not found');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function listSubjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await Subject.find({ institutionId: req.user!.institutionId }).sort({ name: 1 }).lean();
    res.json(
      items.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        code: s.code,
        departmentId: s.departmentId?.toString() ?? null,
        credits: s.credits,
        isElective: s.isElective,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const exists = await Subject.findOne({ institutionId, code: req.body.code.toUpperCase() }).lean();
    if (exists) throw conflict('Subject code already exists');
    const created = await Subject.create({ institutionId, ...req.body });
    res.status(201).json({
      id: created._id.toString(),
      name: created.name,
      code: created.code,
      departmentId: created.departmentId?.toString() ?? null,
      credits: created.credits,
      isElective: created.isElective,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteSubject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await Subject.findOneAndDelete({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!deleted) throw notFound('Subject not found');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function listGradingSchemes(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await GradingScheme.find({ institutionId: req.user!.institutionId }).sort({ isDefault: -1, name: 1 }).lean();
    res.json(items.map((g) => ({ id: g._id.toString(), name: g.name, isDefault: g.isDefault, bands: g.bands })));
  } catch (err) {
    next(err);
  }
}

export async function createGradingScheme(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    if (req.body.isDefault) {
      await GradingScheme.updateMany({ institutionId }, { $set: { isDefault: false } });
    }
    const created = await GradingScheme.create({ institutionId, ...req.body });
    res.status(201).json({ id: created._id.toString(), name: created.name, isDefault: created.isDefault, bands: created.bands });
  } catch (err) {
    next(err);
  }
}

export async function listTerms(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await Term.find({ institutionId: req.user!.institutionId }).sort({ startDate: -1 }).lean();
    res.json(
      items.map((t) => ({
        id: t._id.toString(),
        academicYearId: t.academicYearId.toString(),
        name: t.name,
        startDate: t.startDate,
        endDate: t.endDate,
        isCurrent: t.isCurrent,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createTerm(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    if (req.body.isCurrent) {
      await Term.updateMany({ institutionId }, { $set: { isCurrent: false } });
    }
    const created = await Term.create({ institutionId, ...req.body });
    res.status(201).json({
      id: created._id.toString(),
      academicYearId: created.academicYearId.toString(),
      name: created.name,
      startDate: created.startDate,
      endDate: created.endDate,
      isCurrent: created.isCurrent,
    });
  } catch (err) {
    next(err);
  }
}

export async function getInstitutionSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const inst = await Institution.findOne({ slug: req.user!.institutionId }).lean();
    if (!inst) {
      res.json({
        slug: req.user!.institutionId,
        name: 'EduCore',
        settings: {
          timezone: 'UTC',
          attendanceAlertThreshold: 75,
          defaultGradingSchemeId: null,
          allowParentMessaging: true,
          requireApprovalForMarksPublish: false,
          requireApprovalForPromotion: true,
        },
      });
      return;
    }
    res.json({ slug: inst.slug, name: inst.name, settings: inst.settings });
  } catch (err) {
    next(err);
  }
}

export async function updateInstitutionSettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const inst = await Institution.findOneAndUpdate(
      { slug: institutionId },
      {
        $setOnInsert: { slug: institutionId, name: 'EduCore' },
        $set: Object.fromEntries(Object.entries(req.body).map(([k, v]) => [`settings.${k}`, v])),
      },
      { upsert: true, new: true }
    );
    await recordAuditEvent({
      actor: req.user,
      action: 'UPDATE_INSTITUTION_SETTINGS',
      resource: 'institution-settings',
      resourceId: inst._id.toString(),
      metadata: req.body,
    });
    res.json({ slug: inst.slug, name: inst.name, settings: inst.settings });
  } catch (err) {
    next(err);
  }
}
