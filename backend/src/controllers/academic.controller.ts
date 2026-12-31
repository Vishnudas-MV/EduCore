import type { NextFunction, Request, Response } from 'express';
import { Curriculum } from '../models/Curriculum.js';
import { Exam, QuestionBankItem } from '../models/Exam.js';
import { Institution } from '../models/Institution.js';
import { GradingScheme } from '../models/SchoolConfig.js';
import { WorkflowRequest } from '../models/Workflow.js';
import { assertCanAccessClass } from '../policies/accessPolicy.js';
import { diffFields, recordAuditEvent } from '../services/audit.service.js';
import { badRequest, notFound } from '../utils/errors.js';

export async function listCurricula(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (typeof req.query.subject === 'string' && req.query.subject) filter.subject = req.query.subject;
    if (typeof req.query.gradeLevel === 'string' && req.query.gradeLevel) filter.gradeLevel = req.query.gradeLevel;
    const items = await Curriculum.find(filter).sort({ subject: 1, gradeLevel: 1 }).lean();
    res.json(
      items.map((c) => ({
        id: c._id.toString(),
        subject: c.subject,
        gradeLevel: c.gradeLevel,
        academicYearId: c.academicYearId?.toString() ?? null,
        units: c.units,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createCurriculum(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const created = await Curriculum.create({
      institutionId: req.user!.institutionId,
      createdBy: req.user!.id,
      ...req.body,
    });
    res.status(201).json({
      id: created._id.toString(),
      subject: created.subject,
      gradeLevel: created.gradeLevel,
      academicYearId: created.academicYearId?.toString() ?? null,
      units: created.units,
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleCurriculumUnit(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const curriculum = await Curriculum.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!curriculum) throw notFound('Curriculum not found');
    const unit = curriculum.units.find((u) => u._id?.toString() === req.params.unitId);
    if (!unit) throw notFound('Unit not found');
    unit.completed = !unit.completed;
    await curriculum.save();
    res.json({ id: curriculum._id.toString(), units: curriculum.units });
  } catch (err) {
    next(err);
  }
}

export async function listExams(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (typeof req.query.classId === 'string' && req.query.classId) {
      await assertCanAccessClass(req.user!, req.query.classId);
      filter.classId = req.query.classId;
    } else if (req.user!.role === 'student' && req.user!.classId) {
      filter.classId = req.user!.classId;
      filter.status = 'published';
    }
    const exams = await Exam.find(filter).sort({ examDate: -1 }).lean();
    res.json(
      exams.map((e) => ({
        id: e._id.toString(),
        title: e.title,
        classId: e.classId.toString(),
        subject: e.subject,
        examDate: e.examDate,
        maxMarks: e.maxMarks,
        status: e.status,
        publishedAt: e.publishedAt,
        resultsCount: e.results.length,
        results:
          req.user!.role === 'student'
            ? e.results.filter((r) => r.studentId.toString() === req.user!.id)
            : e.results,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createExam(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await assertCanAccessClass(req.user!, req.body.classId);
    const exam = await Exam.create({
      institutionId: req.user!.institutionId,
      createdBy: req.user!.id,
      ...req.body,
    });
    res.status(201).json({
      id: exam._id.toString(),
      title: exam.title,
      classId: exam.classId.toString(),
      subject: exam.subject,
      examDate: exam.examDate,
      maxMarks: exam.maxMarks,
      status: exam.status,
    });
  } catch (err) {
    next(err);
  }
}

function computeGrade(score: number | null, maxMarks: number, bands: { label: string; minScore: number; maxScore: number }[]): string {
  if (score === null) return '';
  const pct = maxMarks > 0 ? (score / maxMarks) * 100 : 0;
  const match = bands.find((b) => pct >= b.minScore && pct <= b.maxScore);
  return match?.label ?? '';
}

export async function saveExamMarks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const exam = await Exam.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!exam) throw notFound('Exam not found');
    await assertCanAccessClass(req.user!, exam.classId.toString());

    const scheme = await GradingScheme.findOne({ institutionId: req.user!.institutionId, isDefault: true }).lean();
    const bands = scheme?.bands ?? [];
    const prevByStudent = new Map(exam.results.map((r) => [r.studentId.toString(), r.score]));

    const nextResults = (req.body.results as { studentId: string; score: number | null; grade?: string; remarks?: string }[]).map((r) => {
      if (r.score !== null && r.score > exam.maxMarks) {
        throw badRequest(`Score ${r.score} exceeds maxMarks ${exam.maxMarks}`);
      }
      return {
        studentId: r.studentId,
        score: r.score,
        grade: r.grade || computeGrade(r.score, exam.maxMarks, bands),
        remarks: r.remarks || '',
      };
    });

    const changes = nextResults.flatMap((r) => {
      const before = prevByStudent.get(r.studentId) ?? null;
      return before !== r.score ? diffFields({ score: before }, { score: r.score }, ['score']).map((c) => ({ ...c, field: `student:${r.studentId}.score` })) : [];
    });

    exam.set('results', nextResults);
    if (exam.status === 'scheduled') exam.status = 'marks_entered';
    await exam.save();

    await recordAuditEvent({
      actor: req.user,
      action: 'SAVE_EXAM_MARKS',
      resource: 'exams',
      resourceId: exam._id.toString(),
      changes,
    });

    res.json({ id: exam._id.toString(), status: exam.status, results: exam.results });
  } catch (err) {
    next(err);
  }
}

export async function publishExam(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const exam = await Exam.findOne({ _id: req.params.id, institutionId });
    if (!exam) throw notFound('Exam not found');
    await assertCanAccessClass(req.user!, exam.classId.toString());

    const inst = await Institution.findOne({ slug: institutionId }).lean();
    const needsApproval = inst?.settings?.requireApprovalForMarksPublish && req.user!.role === 'teacher';

    if (needsApproval) {
      const wf = await WorkflowRequest.create({
        institutionId,
        type: 'mark_publication',
        requestedBy: req.user!.id,
        targetClassId: exam.classId,
        payload: { examId: exam._id.toString(), title: exam.title },
        reason: `Request to publish exam results for ${exam.title}`,
        status: 'pending',
      });
      res.status(202).json({ pendingApproval: true, workflowRequestId: wf._id.toString(), status: exam.status });
      return;
    }

    exam.status = 'published';
    exam.publishedAt = new Date();
    await exam.save();

    await recordAuditEvent({
      actor: req.user,
      action: 'PUBLISH_EXAM',
      resource: 'exams',
      resourceId: exam._id.toString(),
    });

    res.json({ id: exam._id.toString(), status: exam.status, publishedAt: exam.publishedAt });
  } catch (err) {
    next(err);
  }
}

export async function listQuestionBank(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (typeof req.query.subject === 'string' && req.query.subject) filter.subject = req.query.subject;
    if (typeof req.query.difficulty === 'string' && req.query.difficulty) filter.difficulty = req.query.difficulty;
    const items = await QuestionBankItem.find(filter).sort({ createdAt: -1 }).lean();
    res.json(
      items.map((q) => ({
        id: q._id.toString(),
        subject: q.subject,
        gradeLevel: q.gradeLevel,
        topic: q.topic,
        difficulty: q.difficulty,
        type: q.type,
        question: q.question,
        options: q.options,
        answer: q.answer,
        marks: q.marks,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createQuestionBankItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const created = await QuestionBankItem.create({
      institutionId: req.user!.institutionId,
      createdBy: req.user!.id,
      ...req.body,
    });
    res.status(201).json({
      id: created._id.toString(),
      subject: created.subject,
      gradeLevel: created.gradeLevel,
      topic: created.topic,
      difficulty: created.difficulty,
      type: created.type,
      question: created.question,
      options: created.options,
      answer: created.answer,
      marks: created.marks,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteQuestionBankItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await QuestionBankItem.findOneAndDelete({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!deleted) throw notFound('Question not found');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
