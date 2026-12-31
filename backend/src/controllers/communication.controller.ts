import type { NextFunction, Request, Response } from 'express';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { Meeting, Message, Notification } from '../models/Communication.js';
import { Exam } from '../models/Exam.js';
import { Institution } from '../models/Institution.js';
import { ReportCard } from '../models/ReportCard.js';
import { User } from '../models/User.js';
import { assertCanAccessStudent } from '../policies/accessPolicy.js';
import { notFound } from '../utils/errors.js';

export async function listMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const msgs = await Message.find({
      institutionId: req.user!.institutionId,
      $or: [{ senderId: userId }, { recipientId: userId }],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('senderId', 'name role')
      .populate('recipientId', 'name role')
      .lean();

    res.json(
      msgs.map((m) => {
        const sender = m.senderId as unknown as { _id?: { toString(): string }; name?: string; role?: string } | null;
        const recipient = m.recipientId as unknown as { _id?: { toString(): string }; name?: string; role?: string } | null;
        return {
          id: m._id.toString(),
          sender: sender ? { id: sender._id?.toString(), name: sender.name, role: sender.role } : null,
          recipient: recipient ? { id: recipient._id?.toString(), name: recipient.name, role: recipient.role } : null,
          subject: m.subject,
          body: m.body,
          readAt: m.readAt,
          createdAt: m.createdAt,
        };
      })
    );
  } catch (err) {
    next(err);
  }
}

export async function sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const recipient = await User.findOne({ _id: req.body.recipientId, institutionId }).lean();
    if (!recipient) throw notFound('Recipient not found');

    const msg = await Message.create({
      institutionId,
      senderId: req.user!.id,
      ...req.body,
    });

    await Notification.create({
      institutionId,
      userId: recipient._id,
      channel: 'in_app',
      title: `New message from ${req.user!.name}`,
      body: req.body.subject,
      category: 'message',
    });

    res.status(201).json({ id: msg._id.toString(), subject: msg.subject, createdAt: msg.createdAt });
  } catch (err) {
    next(err);
  }
}

export async function listMeetings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;
    const meetings = await Meeting.find({
      institutionId: req.user!.institutionId,
      $or: [{ organizerId: userId }, { participantIds: userId }],
    })
      .sort({ scheduledFor: 1 })
      .lean();
    res.json(
      meetings.map((m) => ({
        id: m._id.toString(),
        title: m.title,
        scheduledFor: m.scheduledFor,
        durationMinutes: m.durationMinutes,
        status: m.status,
        notes: m.notes,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createMeeting(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const created = await Meeting.create({
      institutionId: req.user!.institutionId,
      organizerId: req.user!.id,
      ...req.body,
    });
    res.status(201).json({ id: created._id.toString(), title: created.title, scheduledFor: created.scheduledFor, status: created.status });
  } catch (err) {
    next(err);
  }
}

export async function listNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await Notification.find({ institutionId: req.user!.institutionId, userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json(
      items.map((n) => ({
        id: n._id.toString(),
        channel: n.channel,
        title: n.title,
        body: n.body,
        category: n.category,
        read: n.read,
        deliveryStatus: n.deliveryStatus,
        createdAt: n.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function sendNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const created = await Notification.create({
      institutionId: req.user!.institutionId,
      deliveryStatus: req.body.channel === 'in_app' ? 'sent' : 'queued',
      ...req.body,
    });
    res.status(201).json({ id: created._id.toString(), channel: created.channel, deliveryStatus: created.deliveryStatus });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, institutionId: req.user!.institutionId, userId: req.user!.id },
      { $set: { read: true } },
      { new: true }
    );
    if (!updated) throw notFound('Notification not found');
    res.json({ id: updated._id.toString(), read: true });
  } catch (err) {
    next(err);
  }
}

export async function getLowAttendanceAlerts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const inst = await Institution.findOne({ slug: institutionId }).lean();
    const threshold = Number(req.query.threshold ?? inst?.settings?.attendanceAlertThreshold ?? 75);

    const students = await User.find({ institutionId, role: 'student', isActive: true }).select('_id name classId').lean();
    const records = await AttendanceRecord.find({ institutionId }).lean();

    const stats = new Map<string, { present: number; late: number; absent: number; total: number }>();
    for (const rec of records) {
      for (const entry of rec.marks) {
        const sid = entry.studentId.toString();
        const cur = stats.get(sid) ?? { present: 0, late: 0, absent: 0, total: 0 };
        cur[entry.status] += 1;
        cur.total += 1;
        stats.set(sid, cur);
      }
    }

    const alerts = students
      .map((s) => {
        const st = stats.get(s._id.toString()) ?? { present: 0, late: 0, absent: 0, total: 0 };
        const rate = st.total > 0 ? Math.round(((st.present + st.late) / st.total) * 100) : 100;
        return { studentId: s._id.toString(), name: s.name, rate, ...st };
      })
      .filter((item) => item.total > 0 && item.rate < threshold);

    res.json({ threshold, alerts });
  } catch (err) {
    next(err);
  }
}

export async function getStudentLearningProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const studentId = String(req.params.id);
    await assertCanAccessStudent(req.user!, studentId);
    const institutionId = req.user!.institutionId;

    const [reports, exams] = await Promise.all([
      ReportCard.find({ institutionId, studentId }).sort({ createdAt: 1 }).lean(),
      Exam.find({ institutionId, status: 'published', 'results.studentId': studentId }).sort({ examDate: 1 }).lean(),
    ]);

    const examHistory = exams.map((e) => {
      const r = e.results.find((x) => x.studentId.toString() === studentId);
      return {
        examId: e._id.toString(),
        title: e.title,
        subject: e.subject,
        examDate: e.examDate,
        score: r?.score ?? null,
        maxMarks: e.maxMarks,
        percentage: r?.score != null && e.maxMarks > 0 ? Math.round((r.score / e.maxMarks) * 100) : null,
        grade: r?.grade ?? '',
      };
    });

    res.json({
      studentId,
      reportCards: reports.map((r) => ({ id: r._id.toString(), term: r.term, status: r.status, comment: r.comment })),
      examHistory,
    });
  } catch (err) {
    next(err);
  }
}
