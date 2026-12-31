import type { NextFunction, Request, Response } from 'express';
import { Assignment } from '../models/Assignment.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { assertCanAccessClass, isAdminRole } from '../policies/accessPolicy.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { latestSchoolDay } from '../utils/school.js';

export async function listAssignments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const today = latestSchoolDay();

    if (user.role === 'student') {
      if (!user.classId) {
        res.json([]);
        return;
      }
      const [assignments, subs] = await Promise.all([
        Assignment.find({ institutionId: user.institutionId, classId: user.classId })
          .populate('classId', 'name')
          .populate('teacherId', 'name')
          .sort({ due: 1 })
          .lean(),
        Submission.find({ institutionId: user.institutionId, studentId: user.id }).lean(),
      ]);
      const subMap = new Map(subs.map((s) => [s.assignmentId.toString(), s]));
      res.json(
        assignments.map((a) => {
          const sub = subMap.get(a._id.toString());
          return {
            id: a._id.toString(),
            title: a.title,
            details: a.details,
            subject: a.subject,
            due: a.due,
            outOf: a.outOf,
            class: a.classId,
            teacher: a.teacherId,
            overdue: a.due < today,
            mine: sub
              ? {
                  handedInAt: sub.handedInAt ? sub.handedInAt.toISOString() : null,
                  answer: sub.answer ?? '',
                  score: sub.score ?? null,
                  feedback: sub.feedback ?? '',
                }
              : null,
          };
        })
      );
      return;
    }

    const filter: Record<string, unknown> = { institutionId: user.institutionId };
    if (!isAdminRole(user)) {
      filter.teacherId = user.id;
    }

    const assignments = await Assignment.find(filter)
      .populate('classId', 'name')
      .populate('teacherId', 'name')
      .sort({ due: 1 })
      .lean();

    const assignmentIds = assignments.map((a) => a._id);
    const classIds = [...new Set(assignments.map((a) => a.classId._id.toString()))];

    const [subs, studentCounts] = await Promise.all([
      Submission.find({ institutionId: user.institutionId, assignmentId: { $in: assignmentIds } }).lean(),
      User.aggregate<{ _id: string; count: number }>([
        {
          $match: {
            institutionId: user.institutionId,
            role: 'student',
            isActive: true,
          },
        },
        { $group: { _id: { $toString: '$classId' }, count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(
      studentCounts.filter((c) => classIds.includes(c._id)).map((c) => [c._id, c.count])
    );

    res.json(
      assignments.map((a) => {
        const aSubs = subs.filter((s) => s.assignmentId.toString() === a._id.toString());
        const cid = (a.classId as unknown as { _id: { toString(): string } })._id.toString();
        return {
          id: a._id.toString(),
          title: a.title,
          details: a.details,
          subject: a.subject,
          due: a.due,
          outOf: a.outOf,
          class: a.classId,
          teacher: a.teacherId,
          overdue: a.due < today,
          handedIn: aSubs.filter((s) => Boolean(s.handedInAt)).length,
          marked: aSubs.filter((s) => s.score != null).length,
          students: countMap.get(cid) ?? 0,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}

export async function createAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const { class: classId, title, details, due, outOf } = req.body as {
      class: string;
      title: string;
      details: string;
      due: string;
      outOf: number;
    };

    await assertCanAccessClass(user, classId);
    const cls = await ClassGroup.findOne({ _id: classId, institutionId: user.institutionId }).lean();
    if (!cls) throw notFound('Class not found');

    const created = await Assignment.create({
      institutionId: user.institutionId,
      classId,
      teacherId: user.id,
      subject: user.subject || 'Maths',
      title,
      details,
      due,
      outOf,
    });

    res.status(201).json({
      id: created._id.toString(),
      title: created.title,
      due: created.due,
      outOf: created.outOf,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      institutionId: user.institutionId,
    });
    if (!assignment) throw notFound('Assignment not found');

    if (!isAdminRole(user) && assignment.teacherId.toString() !== user.id) {
      throw forbidden('You can only delete your own assignments');
    }

    await Promise.all([
      Assignment.deleteOne({ _id: assignment._id }),
      Submission.deleteMany({ institutionId: user.institutionId, assignmentId: assignment._id }),
    ]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function getAssignmentMarks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      institutionId: user.institutionId,
    })
      .populate('classId', 'name')
      .lean();
    if (!assignment) throw notFound('Assignment not found');

    if (!isAdminRole(user) && assignment.teacherId.toString() !== user.id) {
      throw forbidden('You can only view marks for your own assignments');
    }

    const cid = (assignment.classId as unknown as { _id: { toString(): string } })._id.toString();
    const [students, subs] = await Promise.all([
      User.find({ institutionId: user.institutionId, classId: cid, role: 'student', isActive: true })
        .sort({ name: 1 })
        .lean(),
      Submission.find({ institutionId: user.institutionId, assignmentId: assignment._id }).lean(),
    ]);

    const subMap = new Map(subs.map((s) => [s.studentId.toString(), s]));

    res.json({
      id: assignment._id.toString(),
      title: assignment.title,
      due: assignment.due,
      outOf: assignment.outOf,
      class: assignment.classId,
      students: students.map((s) => {
        const sub = subMap.get(s._id.toString());
        return {
          id: s._id.toString(),
          name: s.name,
          portrait: s.portrait,
          handedInAt: sub?.handedInAt ? sub.handedInAt.toISOString() : null,
          answer: sub?.answer ?? '',
          score: sub?.score ?? null,
          feedback: sub?.feedback ?? '',
        };
      }),
    });
  } catch (err) {
    next(err);
  }
}

export async function saveAssignmentMarks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      institutionId: user.institutionId,
    }).lean();
    if (!assignment) throw notFound('Assignment not found');

    if (!isAdminRole(user) && assignment.teacherId.toString() !== user.id) {
      throw forbidden('You can only grade your own assignments');
    }

    const { marks } = req.body as {
      marks: { student: string; score: number | null; feedback?: string }[];
    };

    const classStudentIds = new Set(
      (
        await User.find({
          institutionId: user.institutionId,
          classId: assignment.classId,
          role: 'student',
          isActive: true,
        })
          .select('_id')
          .lean()
      ).map((s) => s._id.toString())
    );

    for (const m of marks) {
      if (!classStudentIds.has(m.student)) {
        throw badRequest('Marks contain a student not enrolled in this class');
      }
      if (m.score != null && (m.score < 0 || m.score > assignment.outOf)) {
        throw badRequest(`Score must be between 0 and ${assignment.outOf}`);
      }
    }

    await Promise.all(
      marks.map((m) =>
        Submission.findOneAndUpdate(
          { institutionId: user.institutionId, assignmentId: assignment._id, studentId: m.student },
          {
            $set: {
              score: m.score,
              feedback: m.feedback ?? '',
              gradedById: user.id,
              gradedAt: new Date(),
            },
          },
          { upsert: true }
        )
      )
    );

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function handInAssignment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      institutionId: user.institutionId,
    }).lean();
    if (!assignment) throw notFound('Assignment not found');

    if (!user.classId || assignment.classId.toString() !== user.classId) {
      throw forbidden('You are not enrolled in the class for this assignment');
    }

    const { answer } = req.body as { answer: string };

    await Submission.findOneAndUpdate(
      { institutionId: user.institutionId, assignmentId: assignment._id, studentId: user.id },
      {
        $set: {
          answer,
          handedInAt: new Date(),
        },
      },
      { upsert: true }
    );

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
