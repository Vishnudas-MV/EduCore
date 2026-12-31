import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { SchoolDocument, VirtualSession } from '../models/VirtualClassAndDocs.js';
import { assertCanAccessClass } from '../policies/accessPolicy.js';
import { callAiService } from '../services/aiGateway.service.js';
import { recordAuditEvent } from '../services/audit.service.js';
import { enqueueJob } from '../services/queue.service.js';
import { notFound } from '../utils/errors.js';

export async function listVirtualSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (req.user!.role === 'student' && req.user!.classId) {
      filter.classId = req.user!.classId;
    }
    const sessions = await VirtualSession.find(filter).sort({ scheduledFor: -1 }).lean();
    res.json(
      sessions.map((s) => ({
        id: s._id.toString(),
        classId: s.classId.toString(),
        title: s.title,
        subject: s.subject,
        meetingId: s.meetingId,
        scheduledFor: s.scheduledFor,
        status: s.status,
        attendanceCount: s.attendanceEvents.length,
        recordingUrl: s.recordingUrl,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function createVirtualSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await assertCanAccessClass(req.user!, req.body.classId);
    const meetingId = `vsdk-${crypto.randomBytes(6).toString('hex')}`;
    const created = await VirtualSession.create({
      institutionId: req.user!.institutionId,
      teacherId: req.user!.id,
      meetingId,
      ...req.body,
    });
    res.status(201).json({
      id: created._id.toString(),
      meetingId: created.meetingId,
      title: created.title,
      status: created.status,
    });
  } catch (err) {
    next(err);
  }
}

export async function joinVirtualSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = await VirtualSession.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!session) throw notFound('Virtual session not found');
    await assertCanAccessClass(req.user!, session.classId.toString());

    if (req.user!.role === 'student') {
      session.attendanceEvents.push({
        studentId: req.user!.id as unknown as typeof session.attendanceEvents[0]['studentId'],
        joinedAt: new Date(),
      });
    }
    if (session.status === 'scheduled') session.status = 'live';
    await session.save();

    const token = env.videosdkApiKey && env.videosdkSecret
      ? jwt.sign({ apikey: env.videosdkApiKey, permissions: ['allow_join'] }, env.videosdkSecret, { expiresIn: '2h' })
      : `dev-videosdk-token-${session.meetingId}`;

    res.json({ meetingId: session.meetingId, token, status: session.status });
  } catch (err) {
    next(err);
  }
}

export async function endVirtualSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const session = await VirtualSession.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!session) throw notFound('Virtual session not found');
    session.status = 'ended';
    if (typeof req.body?.recordingUrl === 'string') session.recordingUrl = req.body.recordingUrl;
    if (typeof req.body?.transcript === 'string') session.transcript = req.body.transcript;
    await session.save();

    await enqueueJob({
      name: 'transcribe_virtual_session',
      institutionId: req.user!.institutionId,
      payload: { sessionId: session._id.toString() },
    });

    res.json({ id: session._id.toString(), status: session.status });
  } catch (err) {
    next(err);
  }
}

function localOcrExtract(rawText: string) {
  const nameMatch = rawText.match(/(?:Name|Student)\s*[:\-]\s*([A-Za-z ]{2,60})/i);
  const dobMatch = rawText.match(/(?:DOB|Birth)\s*[:\-]\s*(\d{4}-\d{2}-\d{2}|\d{2}\/\d{2}\/\d{4})/i);
  const admMatch = rawText.match(/(?:Admission|ID|Reg)\s*(?:No)?\s*[:\-]\s*([A-Z0-9-]+)/i);
  return {
    studentName: nameMatch?.[1]?.trim() ?? '',
    dateOfBirth: dobMatch?.[1]?.trim() ?? '',
    admissionNo: admMatch?.[1]?.trim() ?? '',
  };
}

export async function listDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const filter: Record<string, unknown> = { institutionId: req.user!.institutionId };
    if (['student', 'parent'].includes(req.user!.role)) {
      filter.visibility = 'all';
    }
    const docs = await SchoolDocument.find(filter).sort({ createdAt: -1 }).lean();
    res.json(
      docs.map((d) => ({
        id: d._id.toString(),
        documentType: d.documentType,
        title: d.title,
        extractedFields: d.extractedFields,
        verified: d.verified,
        ragIndexed: d.ragIndexed,
        visibility: d.visibility,
        createdAt: d.createdAt,
      }))
    );
  } catch (err) {
    next(err);
  }
}

export async function uploadAndExtractDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const institutionId = req.user!.institutionId;
    const { documentType, title, rawText, studentId, visibility } = req.body;

    const aiRes = await callAiService<{ extracted?: Record<string, unknown> }>('/ai/ocr/extract', {
      document_type: documentType,
      raw_text: rawText,
    });
    const extractedFields = aiRes?.extracted ?? localOcrExtract(rawText);

    const isKnowledgeDoc = ['policy', 'curriculum', 'circular'].includes(documentType);
    if (isKnowledgeDoc) {
      await callAiService('/ai/rag/ingest', {
        institution_id: institutionId,
        doc_id: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title,
        content: rawText,
        visibility,
      });
    }

    const doc = await SchoolDocument.create({
      institutionId,
      uploadedBy: req.user!.id,
      studentId,
      documentType,
      title,
      rawText,
      extractedFields,
      verified: false,
      ragIndexed: isKnowledgeDoc,
      visibility,
    });

    await enqueueJob({
      name: 'index_document',
      institutionId,
      payload: { documentId: doc._id.toString(), documentType },
    });

    res.status(201).json({
      id: doc._id.toString(),
      title: doc.title,
      documentType: doc.documentType,
      extractedFields: doc.extractedFields,
      verified: doc.verified,
      ragIndexed: doc.ragIndexed,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const doc = await SchoolDocument.findOne({ _id: req.params.id, institutionId: req.user!.institutionId });
    if (!doc) throw notFound('Document not found');
    doc.verified = true;
    if (req.body?.extractedFields) {
      doc.extractedFields = { ...doc.extractedFields, ...req.body.extractedFields };
    }
    await doc.save();

    await recordAuditEvent({
      actor: req.user,
      action: 'VERIFY_DOCUMENT',
      resource: 'documents',
      resourceId: doc._id.toString(),
    });

    res.json({ id: doc._id.toString(), verified: true, extractedFields: doc.extractedFields });
  } catch (err) {
    next(err);
  }
}
