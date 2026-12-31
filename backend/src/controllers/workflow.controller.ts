import type { NextFunction, Request, Response } from 'express';
import { AcademicYear } from '../models/AcademicYear.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Exam } from '../models/Exam.js';
import { User } from '../models/User.js';
import { WorkflowConfig, WorkflowRequest } from '../models/Workflow.js';
import { hasAnyRole } from '../policies/accessPolicy.js';
import { recordAuditEvent } from '../services/audit.service.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';

export async function listWorkflowConfigs(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const configs = await WorkflowConfig.find({ institutionId: req.user!.institutionId }).lean();
    res.json(
      configs.map((c) => ({
        id: c._id.toString(),
        type: c.type,
        enabled: c.enabled,
        approverRoles: c.approverRoles,
        requireReason: c.requireReason,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function upsertWorkflowConfig(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const { type, enabled, approverRoles, requireReason } = req.body;
    const updated = await WorkflowConfig.findOneAndUpdate(
      { institutionId, type },
      { $set: { enabled, approverRoles, requireReason } },
      { upsert: true, new: true }
    );
    res.json({
      id: updated._id.toString(),
      type: updated.type,
      enabled: updated.enabled,
      approverRoles: updated.approverRoles,
      requireReason: updated.requireReason,
    });
  } catch (err) {
    next(err);
  }
}

export async function listWorkflowRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (typeof req.query.status === 'string' && req.query.status) filter.status = req.query.status;
    if (!hasAnyRole(req.user!, 'super_admin', 'admin')) {
      filter.$or = [{ requestedBy: req.user!.id }, { targetStudentId: req.user!.id }];
    }
    const requests = await WorkflowRequest.find(filter)
      .sort({ createdAt: -1 })
      .populate('requestedBy', 'name role')
      .populate('targetStudentId', 'name')
      .lean();

    res.json(
      requests.map((r) => {
        const requester = r.requestedBy as unknown as { _id?: { toString(): string }; name?: string; role?: string } | null;
        const student = r.targetStudentId as unknown as { _id?: { toString(): string }; name?: string } | null;
        return {
          id: r._id.toString(),
          type: r.type,
          requestedBy: requester ? { id: requester._id?.toString(), name: requester.name, role: requester.role } : null,
          targetStudent: student ? { id: student._id?.toString(), name: student.name } : null,
          targetClassId: r.targetClassId?.toString() ?? null,
          payload: r.payload,
          reason: r.reason,
          status: r.status,
          reviewNote: r.reviewNote,
          reviewedAt: r.reviewedAt,
          createdAt: r.createdAt,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}

export async function createWorkflowRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const config = await WorkflowConfig.findOne({ institutionId, type: req.body.type }).lean();
    if (config && !config.enabled) {
      throw badRequest(`Workflow ${req.body.type} is currently disabled`);
    }
    if (config?.requireReason && !req.body.reason?.trim()) {
      throw badRequest('Reason is required for this request');
    }

    const created = await WorkflowRequest.create({
      institutionId,
      requestedBy: req.user!.id,
      ...req.body,
    });
    res.status(201).json({
      id: created._id.toString(),
      type: created.type,
      status: created.status,
      reason: created.reason,
      createdAt: created.createdAt,
    });
  } catch (err) {
    next(err);
  }
}

export async function decideWorkflowRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const wf = await WorkflowRequest.findOne({ _id: req.params.id, institutionId });
    if (!wf) throw notFound('Workflow request not found');
    if (wf.status !== 'pending') throw badRequest('Request has already been decided');

    const config = await WorkflowConfig.findOne({ institutionId, type: wf.type }).lean();
    const approverRoles = config?.approverRoles ?? ['admin'];
    if (!hasAnyRole(req.user!, 'super_admin', ...approverRoles)) {
      throw forbidden('Your role is not authorized to approve this workflow');
    }

    const { decision, reviewNote } = req.body as { decision: 'approved' | 'rejected'; reviewNote: string };
    wf.status = decision;
    wf.reviewedBy = req.user!.id as unknown as typeof wf.reviewedBy;
    wf.reviewNote = reviewNote;
    wf.reviewedAt = new Date();

    if (decision === 'approved') {
      if ((wf.type === 'student_promotion' || wf.type === 'class_transfer') && wf.targetStudentId) {
        const targetClassId = wf.payload?.targetClassId as string | undefined;
        if (targetClassId) {
          await User.updateOne({ _id: wf.targetStudentId, institutionId }, { $set: { classId: targetClassId, seat: null } });
        }
      } else if (wf.type === 'withdrawal' && wf.targetStudentId) {
        await User.updateOne({ _id: wf.targetStudentId, institutionId }, { $set: { isActive: false, classId: null, seat: null } });
      } else if (wf.type === 'mark_publication' && wf.payload?.examId) {
        await Exam.updateOne({ _id: wf.payload.examId, institutionId }, { $set: { status: 'published', publishedAt: new Date() } });
      }
    }

    await wf.save();

    await recordAuditEvent({
      actor: req.user,
      action: `WORKFLOW_${decision.toUpperCase()}`,
      resource: 'workflows',
      resourceId: wf._id.toString(),
      reason: reviewNote || wf.reason,
      metadata: { type: wf.type, targetStudentId: wf.targetStudentId?.toString() },
    });

    res.json({ id: wf._id.toString(), status: wf.status, reviewedAt: wf.reviewedAt });
  } catch (err) {
    next(err);
  }
}

export async function promoteStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const student = await User.findOne({ _id: req.params.id, institutionId, role: 'student' });
    if (!student) throw notFound('Student not found');
    const targetClass = await ClassGroup.findOne({ _id: req.body.targetClassId, institutionId }).lean();
    if (!targetClass) throw notFound('Target class not found');

    const prevClassId = student.classId?.toString() ?? null;
    student.classId = targetClass._id;
    student.seat = null;
    await student.save();

    await recordAuditEvent({
      actor: req.user,
      action: 'PROMOTE_STUDENT',
      resource: 'students',
      resourceId: student._id.toString(),
      reason: req.body.reason,
      changes: [{ field: 'classId', before: prevClassId, after: targetClass._id.toString() }],
    });

    res.json({ id: student._id.toString(), classId: targetClass._id.toString(), className: targetClass.name });
  } catch (err) {
    next(err);
  }
}

export async function withdrawStudent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const student = await User.findOne({ _id: req.params.id, institutionId, role: 'student' });
    if (!student) throw notFound('Student not found');
    student.isActive = false;
    student.classId = null;
    student.seat = null;
    await student.save();

    await recordAuditEvent({
      actor: req.user,
      action: 'WITHDRAW_STUDENT',
      resource: 'students',
      resourceId: student._id.toString(),
      reason: req.body?.reason || 'Student withdrawn',
      changes: [{ field: 'isActive', before: true, after: false }],
    });

    res.json({ id: student._id.toString(), isActive: false });
  } catch (err) {
    next(err);
  }
}

export async function rolloverAcademicYear(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const { newYearName, term, startDate, endDate, classPromotions } = req.body;

    await AcademicYear.updateMany({ institutionId }, { $set: { isCurrent: false } });
    const createdYear = await AcademicYear.create({
      institutionId,
      name: newYearName,
      term,
      startDate,
      endDate,
      isCurrent: true,
    });

    let promotedCount = 0;
    for (const mapping of classPromotions as { fromClassId: string; toClassId: string }[]) {
      const result = await User.updateMany(
        { institutionId, role: 'student', classId: mapping.fromClassId, isActive: true },
        { $set: { classId: mapping.toClassId, seat: null } }
      );
      promotedCount += result.modifiedCount;
    }

    await recordAuditEvent({
      actor: req.user,
      action: 'ACADEMIC_YEAR_ROLLOVER',
      resource: 'academic-years',
      resourceId: createdYear._id.toString(),
      metadata: { newYearName, promotedCount },
    });

    res.status(201).json({
      id: createdYear._id.toString(),
      name: createdYear.name,
      term: createdYear.term,
      isCurrent: createdYear.isCurrent,
      promotedStudents: promotedCount,
    });
  } catch (err) {
    next(err);
  }
}
