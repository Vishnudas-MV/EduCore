import type { NextFunction, Request, Response } from 'express';
import { ClassGroup } from '../models/ClassGroup.js';
import { Notice } from '../models/Notice.js';
import { assertCanAccessClass, isAdminRole } from '../policies/accessPolicy.js';
import { forbidden, notFound } from '../utils/errors.js';

export async function listNotices(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const filter: Record<string, unknown> = { institutionId: user.institutionId };

    if (user.role === 'student') {
      filter.$or = [
        { audience: 'everyone' },
        ...(user.classId ? [{ audience: 'class', classId: user.classId }] : []),
      ];
    } else if (user.role === 'parent' || user.role === 'accountant' || user.role === 'librarian') {
      filter.audience = 'everyone';
    }

    const notices = await Notice.find(filter)
      .populate('classId', 'name')
      .populate('authorId', 'name role portrait')
      .sort({ createdAt: -1 })
      .lean();

    res.json(
      notices.map((n) => {
        const author = n.authorId as unknown as {
          _id: { toString(): string };
          name: string;
          role: string;
          portrait: number;
        } | null;
        return {
          id: n._id.toString(),
          title: n.title,
          body: n.body,
          audience: n.audience,
          ...(n.classId ? { class: n.classId } : {}),
          author: author ?? null,
          at: n.createdAt.toISOString(),
          mine: author ? author._id.toString() === user.id : false,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}

export async function createNotice(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const { title, body, audience, class: classId } = req.body as {
      title: string;
      body: string;
      audience: 'everyone' | 'teachers' | 'class';
      class?: string;
    };

    if (!isAdminRole(user) && audience !== 'class') {
      throw forbidden('Teachers can only publish class notices');
    }

    if (audience === 'class' && classId) {
      await assertCanAccessClass(user, classId);
      const cls = await ClassGroup.findOne({ _id: classId, institutionId: user.institutionId }).lean();
      if (!cls) throw notFound('Class not found');
    }

    const created = await Notice.create({
      institutionId: user.institutionId,
      title,
      body,
      audience,
      classId: audience === 'class' ? classId : null,
      authorId: user.id,
    });

    res.status(201).json({ id: created._id.toString(), title: created.title });
  } catch (err) {
    next(err);
  }
}

export async function deleteNotice(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = req.user!;
    const notice = await Notice.findOne({
      _id: req.params.id,
      institutionId: user.institutionId,
    });
    if (!notice) throw notFound('Notice not found');

    if (!isAdminRole(user) && notice.authorId.toString() !== user.id) {
      throw forbidden('You can only delete your own notices');
    }

    await Notice.deleteOne({ _id: notice._id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
