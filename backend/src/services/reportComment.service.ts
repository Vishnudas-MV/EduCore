import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import type { ICommentPiece } from '../models/ReportCard.js';

export type CommentTone = 'warm' | 'direct' | 'short';

interface ReportContext {
  studentName: string;
  subjects: { subject: string; average: number; change: number }[];
  attendance: { present: number; late: number; absent: number; total: number };
  missing: number;
}

export async function generateGroundedReportComment(
  ctx: ReportContext,
  tone: CommentTone
): Promise<ICommentPiece[]> {
  const firstName = ctx.studentName.split(' ')[0];
  const sorted = [...ctx.subjects].sort((a, b) => b.average - a.average);
  const best = sorted[0];
  const weakest = sorted.at(-1);

  if (env.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
      const prompt = `Write a concise, factual school report card comment for ${ctx.studentName} in a ${tone} tone.
Return a JSON array of objects with keys "from" (one of the subject names, "Attendance", or "Homework") and "text" (1 short sentence grounded ONLY in the data below).
Data:
- Subjects: ${JSON.stringify(ctx.subjects)}
- Attendance: ${ctx.attendance.present} present, ${ctx.attendance.late} late, ${ctx.attendance.absent} absent out of ${ctx.attendance.total} days
- Missing assignments: ${ctx.missing}`;

      const response = await ai.models.generateContent({
        model: env.geminiModel,
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });

      const parsed = JSON.parse(response.text || '[]');
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter(
            (p): p is ICommentPiece =>
              typeof p?.from === 'string' && typeof p?.text === 'string' && p.text.trim().length > 0
          )
          .slice(0, 5);
      }
    } catch {
      // Fall back to deterministic grounded comment if Gemini is unavailable
    }
  }

  const pieces: ICommentPiece[] = [];
  if (best) {
    pieces.push({
      from: best.subject,
      text:
        tone === 'short'
          ? `${firstName} achieved ${best.average}% in ${best.subject}.`
          : tone === 'direct'
            ? `${firstName} performed strongly in ${best.subject} with an average of ${best.average}%.`
            : `${firstName} has done wonderful work in ${best.subject} this term, averaging ${best.average}%.`,
    });
  }

  if (weakest && weakest.subject !== best?.subject && weakest.average < 75) {
    pieces.push({
      from: weakest.subject,
      text:
        tone === 'short'
          ? `${weakest.subject} needs more practice (${weakest.average}%).`
          : `${firstName} can build confidence in ${weakest.subject} (${weakest.average}%) with regular review.`,
    });
  }

  const presentRate = ctx.attendance.total
    ? Math.round(((ctx.attendance.present + ctx.attendance.late) / ctx.attendance.total) * 100)
    : 100;
  pieces.push({
    from: 'Attendance',
    text:
      presentRate >= 95
        ? `${firstName} has been in class reliably (${ctx.attendance.present + ctx.attendance.late} of ${ctx.attendance.total} days).`
        : `${firstName} attended ${ctx.attendance.present + ctx.attendance.late} of ${ctx.attendance.total} days with ${ctx.attendance.absent} absences.`,
  });

  if (ctx.missing > 0) {
    pieces.push({
      from: 'Homework',
      text: `${ctx.missing} ${ctx.missing === 1 ? 'assignment remains' : 'assignments remain'} outstanding this term.`,
    });
  } else if (tone !== 'short') {
    pieces.push({
      from: 'Homework',
      text: `${firstName} has kept up with all homework deadlines.`,
    });
  }

  return pieces;
}
