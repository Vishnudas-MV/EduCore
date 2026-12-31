import type { NextFunction, Request, Response } from 'express';
import { ReportCard } from '../models/ReportCard.js';
import { User } from '../models/User.js';
import { assertCanAccessClass, assertCanAccessStudent } from '../policies/accessPolicy.js';
import { getCurrentTerm, getStudentReportData } from '../services/analytics.service.js';
import { generateGroundedReportComment, type CommentTone } from '../services/reportComment.service.js';
import { badRequest, notFound } from '../utils/errors.js';

export async function listClassReports(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const classId = String(req.params.classId);
    const institutionId = req.user!.institutionId;
    await assertCanAccessClass(req.user!, classId);

    const term = await getCurrentTerm(institutionId);
    const students = await User.find({
      institutionId,
      classId,
      role: 'student',
      isActive: true,
    })
      .sort({ name: 1 })
      .lean();

    const reports = await ReportCard.find({
      institutionId,
      studentId: { $in: students.map((s) => s._id) },
      term,
    }).lean();

    const reportMap = new Map(reports.map((r) => [r.studentId.toString(), r]));

    res.json(
      students.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        portrait: s.portrait,
        status: reportMap.get(s._id.toString())?.status ?? 'empty',
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function getStudentReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = String(req.params.studentId);
    await assertCanAccessStudent(req.user!, studentId);
    const data = await getStudentReportData(req.user!.institutionId, studentId);
    if (!data) throw notFound('Student report not found');
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function updateStudentReport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = String(req.params.studentId);
    const user = req.user!;
    await assertCanAccessStudent(user, studentId);

    const { comment, status } = req.body as {
      comment: { from: string; text: string }[];
      status: 'empty' | 'draft' | 'approved';
    };
    if (status === 'approved' && comment.length === 0) {
      throw badRequest('Add a report comment before approving');
    }
    const term = await getCurrentTerm(user.institutionId);

    const updated = await ReportCard.findOneAndUpdate(
      { institutionId: user.institutionId, studentId, term },
      {
        $set: {
          comment,
          status,
          ...(status === 'approved'
            ? { approvedById: user.id, approvedByName: user.name, approvedAt: new Date() }
            : { approvedById: null, approvedByName: null, approvedAt: null }),
        },
      },
      { upsert: true, new: true }
    );

    res.json({
      status: updated.status,
      comment: updated.comment,
      approvedBy: updated.approvedByName,
      approvedAt: updated.approvedAt?.toISOString() ?? null,
    });
  } catch (err) {
    next(err);
  }
}

export async function streamReportComment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = String(req.params.studentId);
    const user = req.user!;
    await assertCanAccessStudent(user, studentId);

    const data = await getStudentReportData(user.institutionId, studentId);
    if (!data) throw notFound('Student report not found');

    const { tone } = req.body as { tone: CommentTone };
    const pieces = await generateGroundedReportComment(
      {
        studentName: data.student.name,
        subjects: data.subjects,
        attendance: data.attendance,
        missing: data.missing,
      },
      tone
    );

    await ReportCard.findOneAndUpdate(
      { institutionId: user.institutionId, studentId, term: data.term },
      {
        $set: {
          comment: pieces,
          status: 'draft',
          approvedById: null,
          approvedByName: null,
          approvedAt: null,
        },
      },
      { upsert: true }
    );

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');

    for (const piece of pieces) {
      const words = piece.text.match(/\S+\s*/g) ?? [piece.text];
      for (const word of words) {
        if (res.writableEnded) return;
        res.write(`${JSON.stringify({ from: piece.from, text: word })}\n`);
      }
    }
    res.end();
  } catch (err) {
    next(err);
  }
}
