import type { NextFunction, Request, Response } from 'express';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { QuestionBankItem } from '../models/Exam.js';
import { Invoice } from '../models/Finance.js';
import { Lesson } from '../models/Lesson.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { SchoolDocument } from '../models/VirtualClassAndDocs.js';
import { callAiService } from '../services/aiGateway.service.js';

export async function draftAssignmentFeedback(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { studentName, assignmentTitle, score, maxScore, answer } = req.body;
    const aiRes = await callAiService<{ draft: string; requiresTeacherApproval: boolean; provider: string }>(
      '/ai/assignment-feedback',
      { student_name: studentName, assignment_title: assignmentTitle, score, max_score: maxScore, answer }
    );
    const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    res.json(
      aiRes ?? {
        draft: `${studentName} achieved ${score}/${maxScore} (${pct}%) on ${assignmentTitle}. ${
          pct >= 80 ? 'Strong understanding demonstrated.' : 'Recommend reviewing core examples and practicing.'
        }`,
        requiresTeacherApproval: true,
        provider: 'local-fallback',
      }
    );
  } catch (err) {
    next(err);
  }
}

export async function draftLessonPlan(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { subject, gradeLevel, topic, durationMinutes, outcomes } = req.body;
    const aiRes = await callAiService('/ai/lesson-plan', {
      subject,
      grade_level: gradeLevel,
      topic,
      duration_minutes: durationMinutes,
      outcomes,
    });
    res.json(
      aiRes ?? {
        draft: {
          topic,
          subject,
          gradeLevel,
          durationMinutes,
          sections: [
            { phase: 'Warm-up', minutes: 5, activity: `Recap prior knowledge for ${topic}` },
            { phase: 'Instruction', minutes: 15, activity: `Introduce ${topic} with examples` },
            { phase: 'Practice', minutes: 15, activity: 'Guided group problems' },
            { phase: 'Wrap-up', minutes: Math.max(5, durationMinutes - 35), activity: 'Exit check' },
          ],
          outcomes: outcomes?.length ? outcomes : [`Apply ${topic} concepts`],
        },
        requiresTeacherApproval: true,
        provider: 'local-fallback',
      }
    );
  } catch (err) {
    next(err);
  }
}

export async function generateQuestionPaper(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const { subject, gradeLevel, topics, totalMarks } = req.body;

    const bankItems = await QuestionBankItem.find({
      institutionId,
      subject,
      topic: { $in: topics },
    })
      .limit(30)
      .lean();

    const aiRes = await callAiService('/ai/question-paper', {
      subject,
      grade_level: gradeLevel,
      topics,
      total_marks: totalMarks,
    });

    res.json({
      subject,
      gradeLevel,
      totalMarks,
      bankQuestionsMatched: bankItems.map((q) => ({
        id: q._id.toString(),
        topic: q.topic,
        difficulty: q.difficulty,
        question: q.question,
        marks: q.marks,
      })),
      generatedOutline: aiRes ?? {
        sections: [
          { difficulty: 'easy', allocatedMarks: Math.round(totalMarks * 0.3) },
          { difficulty: 'medium', allocatedMarks: Math.round(totalMarks * 0.5) },
          { difficulty: 'hard', allocatedMarks: Math.round(totalMarks * 0.2) },
        ],
      },
      requiresTeacherApproval: true,
    });
  } catch (err) {
    next(err);
  }
}

export async function detectTimetableConflicts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lessons = await Lesson.find({ institutionId: req.user!.institutionId }).lean();
    const conflicts: { type: string; day: number; period: number; detail: string }[] = [];

    const byTeacherSlot = new Map<string, number>();
    const byRoomSlot = new Map<string, number>();
    const byClassSlot = new Map<string, number>();

    for (const l of lessons) {
      const tKey = `${l.teacherId.toString()}:${l.day}:${l.period}`;
      const rKey = `${l.room}:${l.day}:${l.period}`;
      const cKey = `${l.classId.toString()}:${l.day}:${l.period}`;

      if (byTeacherSlot.has(tKey)) {
        conflicts.push({ type: 'teacher_overlap', day: l.day, period: l.period, detail: `Teacher double-booked on day ${l.day} period ${l.period}` });
      }
      if (byRoomSlot.has(rKey)) {
        conflicts.push({ type: 'room_overlap', day: l.day, period: l.period, detail: `Room ${l.room} double-booked on day ${l.day} period ${l.period}` });
      }
      if (byClassSlot.has(cKey)) {
        conflicts.push({ type: 'class_overlap', day: l.day, period: l.period, detail: `Class has overlapping lessons on day ${l.day} period ${l.period}` });
      }
      byTeacherSlot.set(tKey, 1);
      byRoomSlot.set(rKey, 1);
      byClassSlot.set(cKey, 1);
    }

    res.json({ totalLessons: lessons.length, conflictCount: conflicts.length, conflicts });
  } catch (err) {
    next(err);
  }
}

export async function getEarlyWarningIndicators(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const [students, attendance, submissions] = await Promise.all([
      User.find({ institutionId, role: 'student', isActive: true }).select('_id name').lean(),
      AttendanceRecord.find({ institutionId }).lean(),
      Submission.find({ institutionId }).lean(),
    ]);

    const attMap = new Map<string, { attended: number; total: number }>();
    for (const rec of attendance) {
      for (const m of rec.marks) {
        const sid = m.studentId.toString();
        const cur = attMap.get(sid) ?? { attended: 0, total: 0 };
        if (m.status !== 'absent') cur.attended += 1;
        cur.total += 1;
        attMap.set(sid, cur);
      }
    }

    const scoreMap = new Map<string, { sum: number; count: number; missing: number }>();
    for (const s of submissions) {
      const sid = s.studentId.toString();
      const cur = scoreMap.get(sid) ?? { sum: 0, count: 0, missing: 0 };
      if (s.score != null) {
        cur.sum += s.score;
        cur.count += 1;
      } else if (!s.handedInAt) {
        cur.missing += 1;
      }
      scoreMap.set(sid, cur);
    }

    const indicators = students.map((st) => {
      const sid = st._id.toString();
      const att = attMap.get(sid);
      const attRate = att && att.total > 0 ? Math.round((att.attended / att.total) * 100) : 100;
      const sc = scoreMap.get(sid);
      const avgScore = sc && sc.count > 0 ? Math.round(sc.sum / sc.count) : null;
      const missing = sc?.missing ?? 0;

      const riskReasons: string[] = [];
      if (attRate < 75) riskReasons.push(`Low attendance (${attRate}%)`);
      if (avgScore !== null && avgScore < 60) riskReasons.push(`Low average (${avgScore}%)`);
      if (missing >= 2) riskReasons.push(`${missing} missing assignments`);

      const riskLevel = riskReasons.length >= 2 ? 'high' : riskReasons.length === 1 ? 'medium' : 'low';
      return { studentId: sid, name: st.name, attendanceRate: attRate, averageScore: avgScore, missing, riskLevel, riskReasons };
    });

    res.json({
      source: 'structured-database',
      highRiskCount: indicators.filter((i) => i.riskLevel === 'high').length,
      indicators,
    });
  } catch (err) {
    next(err);
  }
}

export async function queryKnowledgeAssistant(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const { question } = req.body as { question: string };

    const aiRes = await callAiService<{ answer: string; citations: unknown[] }>('/ai/rag/query', {
      institution_id: institutionId,
      role: req.user!.role,
      question,
    });

    if (aiRes && Array.isArray(aiRes.citations) && aiRes.citations.length > 0) {
      res.json(aiRes);
      return;
    }

    // Tenant- and role-scoped MongoDB fallback search
    const allowedVis = ['student', 'parent'].includes(req.user!.role) ? ['all'] : ['all', 'staff'];
    const docs = await SchoolDocument.find({
      institutionId,
      visibility: { $in: allowedVis },
      documentType: { $in: ['policy', 'curriculum', 'circular'] },
    }).lean();

    const terms = question.toLowerCase().split(/\W+/).filter((t) => t.length > 2);
    const ranked = docs
      .map((d) => {
        const hay = `${d.title} ${d.rawText}`.toLowerCase();
        const hits = terms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
        return { doc: d, hits };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 4);

    const citations = ranked.map((r) => ({
      docId: r.doc._id.toString(),
      title: r.doc.title,
      excerpt: r.doc.rawText.slice(0, 220),
    }));

    res.json({
      answer: citations.length
        ? `From school documents: ${citations[0].excerpt}`
        : 'No matching school policy, circular, or curriculum document found.',
      citations,
    });
  } catch (err) {
    next(err);
  }
}

export async function runNaturalLanguageAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const { question } = req.body as { question: string };
    const q = question.toLowerCase();

    const aiPlan = await callAiService<{ intent: string; parameters: Record<string, unknown>; sqlPreview: string; readOnly: boolean }>(
      '/ai/nl-analytics',
      { institution_id: institutionId, question }
    );

    if (q.includes('attendance') || q.includes('below')) {
      const m = q.match(/(\d{1,3})\s*%?/);
      const threshold = m ? Math.min(100, Math.max(0, Number(m[1]))) : 75;
      const [students, records] = await Promise.all([
        User.find({ institutionId, role: 'student', isActive: true }).select('_id name').lean(),
        AttendanceRecord.find({ institutionId }).lean(),
      ]);
      const stats = new Map<string, { attended: number; total: number }>();
      for (const rec of records) {
        for (const mk of rec.marks) {
          const sid = mk.studentId.toString();
          const cur = stats.get(sid) ?? { attended: 0, total: 0 };
          if (mk.status !== 'absent') cur.attended += 1;
          cur.total += 1;
          stats.set(sid, cur);
        }
      }
      const rows = students
        .map((s) => {
          const st = stats.get(s._id.toString());
          const rate = st && st.total > 0 ? Math.round((st.attended / st.total) * 100) : 100;
          return { studentId: s._id.toString(), name: s.name, attendanceRate: rate, totalDays: st?.total ?? 0 };
        })
        .filter((r) => r.totalDays > 0 && r.attendanceRate < threshold);

      res.json({
        readOnly: true,
        source: 'structured-database',
        intent: 'low_attendance',
        sqlPreview:
          aiPlan?.sqlPreview ??
          'SELECT student_id, student_name, attendance_rate FROM analytics_student_snapshots WHERE institution_id = $1 AND attendance_rate < $2;',
        rows,
      });
      return;
    }

    if (q.includes('fee') || q.includes('unpaid') || q.includes('outstanding')) {
      const invoices = await Invoice.find({ institutionId, status: { $ne: 'paid' } }).populate('studentId', 'name').lean();
      const rows = invoices.map((i) => ({
        invoiceNo: i.invoiceNo,
        student: (i.studentId as unknown as { name?: string } | null)?.name ?? 'Student',
        balance: Math.max(0, i.amount - i.concession - i.paidAmount),
        status: i.status,
      }));
      res.json({
        readOnly: true,
        source: 'structured-database',
        intent: 'outstanding_fees',
        sqlPreview:
          aiPlan?.sqlPreview ?? 'SELECT invoice_no, student_id, balance, status FROM finance_invoices WHERE institution_id = $1 AND status != $2;',
        rows,
      });
      return;
    }

    const totalStudents = await User.countDocuments({ institutionId, role: 'student', isActive: true });
    res.json({
      readOnly: true,
      source: 'structured-database',
      intent: 'school_summary',
      sqlPreview: aiPlan?.sqlPreview ?? 'SELECT COUNT(*) AS active_students FROM users WHERE institution_id = $1 AND role = $2;',
      rows: [{ activeStudents: totalStudents }],
    });
  } catch (err) {
    next(err);
  }
}
