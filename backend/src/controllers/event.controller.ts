import type { NextFunction, Request, Response } from 'express';
import { Event } from '../models/Event.js';
import { notFound } from '../utils/errors.js';

export async function listEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const events = await Event.find({ institutionId: req.user!.institutionId })
      .sort({ day: 1 })
      .lean();
    res.json(
      events.map((e) => ({
        id: e._id.toString(),
        title: e.title,
        day: e.day,
        ...(e.time ? { time: e.time } : {}),
        kind: e.kind,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { title, day, time, kind } = req.body as {
      title: string;
      day: string;
      time?: string;
      kind: 'event' | 'exam' | 'holiday';
    };

    const created = await Event.create({
      institutionId: req.user!.institutionId,
      title,
      day,
      time: time ?? '',
      kind,
    });

    res.status(201).json({
      id: created._id.toString(),
      title: created.title,
      day: created.day,
      time: created.time,
      kind: created.kind,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const deleted = await Event.findOneAndDelete({
      _id: req.params.id,
      institutionId: req.user!.institutionId,
    });
    if (!deleted) throw notFound('Event not found');
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
