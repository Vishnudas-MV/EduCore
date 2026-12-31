import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Lesson } from '../models/Lesson.js';
import { User } from '../models/User.js';
import { SchoolDocument, VirtualSession } from '../models/VirtualClassAndDocs.js';

let mongod: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
}, 600000);

afterAll(async () => {
  await disconnectDatabase();
  await mongod?.stop();
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    ClassGroup.deleteMany({}),
    Lesson.deleteMany({}),
    AttendanceRecord.deleteMany({}),
    VirtualSession.deleteMany({}),
    SchoolDocument.deleteMany({}),
  ]);
});

async function loginAs(email: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password: 'TestPass123!' });
  expect(res.status).toBe(200);
  return res.headers['set-cookie'];
}

describe('Phases 3–5: AI Assistance, Virtual Classes, OCR, RAG & NL Analytics', () => {
  it('supports virtual classes, OCR extraction with verification, RAG scoping, and read-only NL analytics', async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);
    const teacher = await User.create({
      institutionId: 'inst-3',
      name: 'Dr. Reed',
      email: 'reed@inst3.test',
      passwordHash,
      role: 'teacher',
      roles: ['teacher'],
      subject: 'Science',
    });
    const cls = await ClassGroup.create({
      institutionId: 'inst-3',
      name: '10A',
      room: 'Lab 1',
      homeroomTeacherId: teacher._id,
    });
    const student = await User.create({
      institutionId: 'inst-3',
      name: 'Maya Lin',
      email: 'maya@inst3.test',
      passwordHash,
      role: 'student',
      roles: ['student'],
      classId: cls._id,
    });

    const teachCookie = await loginAs('reed@inst3.test');
    const stuCookie = await loginAs('maya@inst3.test');

    // Phase 3: AI Drafts (require teacher approval) + Timetable Conflict Detection
    const fbRes = await request(app)
      .post('/api/ai/assignment-feedback')
      .set('Cookie', teachCookie)
      .send({ studentName: 'Maya Lin', assignmentTitle: 'Lab 1', score: 92, maxScore: 100 });
    expect(fbRes.status).toBe(200);
    expect(fbRes.body.requiresTeacherApproval).toBe(true);

    await Lesson.create({ institutionId: 'inst-3', classId: cls._id, teacherId: teacher._id, subject: 'Science', room: 'Lab 1', day: 1, period: 1 });
    await Lesson.create({ institutionId: 'inst-3', classId: cls._id, teacherId: teacher._id, subject: 'Science', room: 'Lab 1', day: 1, period: 1 });
    const conflictRes = await request(app).get('/api/ai/timetable-conflicts').set('Cookie', teachCookie);
    expect(conflictRes.status).toBe(200);
    expect(conflictRes.body.conflictCount).toBeGreaterThan(0);

    // Phase 4: Virtual Classrooms + Attendance Events
    const vcRes = await request(app)
      .post('/api/virtual-classes')
      .set('Cookie', teachCookie)
      .send({ classId: cls._id.toString(), title: 'Physics Live', subject: 'Science', scheduledFor: '2026-11-05T10:00' });
    expect(vcRes.status).toBe(201);

    const joinRes = await request(app).post(`/api/virtual-classes/${vcRes.body.id}/join`).set('Cookie', stuCookie);
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.status).toBe('live');

    // Phase 4: OCR Document Extraction & Human Verification
    const docRes = await request(app)
      .post('/api/documents')
      .set('Cookie', teachCookie)
      .send({
        documentType: 'certificate',
        title: 'Transfer Certificate - Maya',
        rawText: 'Name: Maya Lin\nDOB: 2010-05-14\nAdmission No: ADM-2026-09',
        studentId: student._id.toString(),
      });
    expect(docRes.status).toBe(201);
    expect(docRes.body.verified).toBe(false);
    expect(docRes.body.extractedFields.admissionNo).toBe('ADM-2026-09');

    const verifyRes = await request(app).post(`/api/documents/${docRes.body.id}/verify`).set('Cookie', teachCookie).send({});
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.verified).toBe(true);

    // Phase 5: RAG Policy Query + Read-Only NL Analytics
    await request(app)
      .post('/api/documents')
      .set('Cookie', teachCookie)
      .send({
        documentType: 'policy',
        title: 'Attendance Policy 2026',
        rawText: 'All students must maintain 75% minimum attendance each term.',
        visibility: 'all',
      });

    const ragRes = await request(app).post('/api/ai/rag/query').set('Cookie', stuCookie).send({ question: 'minimum attendance' });
    expect(ragRes.status).toBe(200);
    expect(ragRes.body.citations.length).toBeGreaterThan(0);

    await AttendanceRecord.create({
      institutionId: 'inst-3',
      classId: cls._id,
      day: '2026-10-02',
      savedById: teacher._id,
      savedByName: teacher.name,
      marks: [{ studentId: student._id, status: 'absent' }],
    });

    const nlRes = await request(app)
      .post('/api/ai/nl-analytics')
      .set('Cookie', teachCookie)
      .send({ question: 'Which students have attendance below 75%?' });
    expect(nlRes.status).toBe(200);
    expect(nlRes.body.readOnly).toBe(true);
    expect(nlRes.body.rows).toHaveLength(1);
    expect(nlRes.body.rows[0].name).toBe('Maya Lin');
  });
});
