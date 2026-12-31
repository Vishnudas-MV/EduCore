import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { AuditLog } from '../models/AuditLog.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Curriculum } from '../models/Curriculum.js';
import { Exam, QuestionBankItem } from '../models/Exam.js';
import { Institution } from '../models/Institution.js';
import { Department, GradingScheme, Subject, Term } from '../models/SchoolConfig.js';
import { User } from '../models/User.js';
import { WorkflowConfig, WorkflowRequest } from '../models/Workflow.js';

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
    Institution.deleteMany({}),
    User.deleteMany({}),
    ClassGroup.deleteMany({}),
    AcademicYear.deleteMany({}),
    Department.deleteMany({}),
    Subject.deleteMany({}),
    GradingScheme.deleteMany({}),
    Term.deleteMany({}),
    Curriculum.deleteMany({}),
    Exam.deleteMany({}),
    QuestionBankItem.deleteMany({}),
    WorkflowConfig.deleteMany({}),
    WorkflowRequest.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);
});

async function loginAs(email: string, password = 'TestPass123!') {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return res.headers['set-cookie'];
}

describe('Phase 1: Super Admin, School Config, Academics, Exams & Workflows', () => {
  it('supports super_admin institution onboarding while blocking regular admin', async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);
    await User.create({
      institutionId: 'platform',
      name: 'Super User',
      email: 'super@educore.test',
      passwordHash,
      role: 'super_admin',
      roles: ['super_admin'],
    });
    await User.create({
      institutionId: 'inst-1',
      name: 'School Admin',
      email: 'admin@inst1.test',
      passwordHash,
      role: 'admin',
      roles: ['admin'],
    });

    const adminCookie = await loginAs('admin@inst1.test');
    const forbiddenRes = await request(app)
      .post('/api/super-admin/institutions')
      .set('Cookie', adminCookie)
      .send({ slug: 'new-school', name: 'New School' });
    expect(forbiddenRes.status).toBe(403);

    const superCookie = await loginAs('super@educore.test');
    const createRes = await request(app)
      .post('/api/super-admin/institutions')
      .set('Cookie', superCookie)
      .send({
        slug: 'oakridge-high',
        name: 'Oakridge High',
        plan: 'enterprise',
        initialAdmin: { name: 'Principal Oak', email: 'principal@oakridge.test' },
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.slug).toBe('oakridge-high');
    expect(createRes.body.initialAdmin.oneTimePassword).toBeTruthy();

    const listRes = await request(app).get('/api/super-admin/institutions').set('Cookie', superCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(1);

    const logsRes = await request(app).get('/api/super-admin/audit-logs').set('Cookie', superCookie);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.some((l: { action: string }) => l.action === 'CREATE_INSTITUTION')).toBe(true);
  });

  it('manages school config, curriculum, exams with auto-grading, and approval workflows', async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);
    await Institution.create({
      slug: 'inst-1',
      name: 'Inst One',
      settings: { requireApprovalForMarksPublish: true },
    });

    await User.create({
      institutionId: 'inst-1',
      name: 'Principal One',
      email: 'admin@inst1.test',
      passwordHash,
      role: 'admin',
      roles: ['admin'],
    });
    const teacher = await User.create({
      institutionId: 'inst-1',
      name: 'Teacher One',
      email: 'teacher@inst1.test',
      passwordHash,
      role: 'teacher',
      roles: ['teacher'],
      subject: 'Maths',
    });
    const class8A = await ClassGroup.create({
      institutionId: 'inst-1',
      name: '8A',
      room: '101',
      homeroomTeacherId: teacher._id,
    });
    const class9A = await ClassGroup.create({
      institutionId: 'inst-1',
      name: '9A',
      room: '201',
      homeroomTeacherId: teacher._id,
    });
    const student = await User.create({
      institutionId: 'inst-1',
      name: 'Student One',
      email: 'student@inst1.test',
      passwordHash,
      role: 'student',
      roles: ['student'],
      classId: class8A._id,
    });

    const adminCookie = await loginAs('admin@inst1.test');
    const teacherCookie = await loginAs('teacher@inst1.test');

    // Grading scheme + Department + Subject
    const deptRes = await request(app)
      .post('/api/admin/departments')
      .set('Cookie', adminCookie)
      .send({ name: 'Mathematics', code: 'MATH' });
    expect(deptRes.status).toBe(201);

    const subjRes = await request(app)
      .post('/api/admin/subjects')
      .set('Cookie', adminCookie)
      .send({ name: 'Algebra', code: 'ALG101', departmentId: deptRes.body.id });
    expect(subjRes.status).toBe(201);

    const schemeRes = await request(app)
      .post('/api/admin/grading-schemes')
      .set('Cookie', adminCookie)
      .send({
        name: 'Standard',
        isDefault: true,
        bands: [
          { label: 'A', minScore: 80, maxScore: 100, gpa: 4.0 },
          { label: 'B', minScore: 60, maxScore: 79, gpa: 3.0 },
        ],
      });
    expect(schemeRes.status).toBe(201);

    // Curriculum & Question Bank
    const currRes = await request(app)
      .post('/api/curriculum')
      .set('Cookie', teacherCookie)
      .send({
        subject: 'Maths',
        gradeLevel: '8',
        units: [{ title: 'Linear Equations', outcomes: ['Solve 1-variable equations'], estimatedPeriods: 5 }],
      });
    expect(currRes.status).toBe(201);
    const unitId = currRes.body.units[0].id || currRes.body.units[0]._id;
    const toggleRes = await request(app)
      .put(`/api/curriculum/${currRes.body.id}/units/${unitId}/toggle`)
      .set('Cookie', teacherCookie);
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.units[0].completed).toBe(true);

    const qbRes = await request(app)
      .post('/api/question-bank')
      .set('Cookie', teacherCookie)
      .send({
        subject: 'Maths',
        gradeLevel: '8',
        topic: 'Linear Equations',
        difficulty: 'easy',
        type: 'short',
        question: 'Solve 2x + 4 = 10',
        answer: 'x = 3',
        marks: 2,
      });
    expect(qbRes.status).toBe(201);

    // Exam + Marks + Approval Workflow
    const examRes = await request(app)
      .post('/api/exams')
      .set('Cookie', teacherCookie)
      .send({
        title: 'Midterm Algebra',
        classId: class8A._id.toString(),
        subject: 'Maths',
        examDate: '2026-10-15',
        maxMarks: 100,
      });
    expect(examRes.status).toBe(201);

    const marksRes = await request(app)
      .put(`/api/exams/${examRes.body.id}/marks`)
      .set('Cookie', teacherCookie)
      .send({ results: [{ studentId: student._id.toString(), score: 88, remarks: 'Great work' }] });
    expect(marksRes.status).toBe(200);
    expect(marksRes.body.results[0].grade).toBe('A');

    // Teacher publish triggers approval workflow
    const pubRes = await request(app).post(`/api/exams/${examRes.body.id}/publish`).set('Cookie', teacherCookie);
    expect(pubRes.status).toBe(202);
    expect(pubRes.body.pendingApproval).toBe(true);

    // Admin approves workflow -> exam becomes published
    const decideRes = await request(app)
      .post(`/api/workflows/requests/${pubRes.body.workflowRequestId}/decide`)
      .set('Cookie', adminCookie)
      .send({ decision: 'approved', reviewNote: 'Verified' });
    expect(decideRes.status).toBe(200);

    const updatedExam = await Exam.findById(examRes.body.id).lean();
    expect(updatedExam?.status).toBe('published');

    // Student lifecycle: rollover + promote
    const rolloverRes = await request(app)
      .post('/api/academic-years/rollover')
      .set('Cookie', adminCookie)
      .send({
        newYearName: '2027-2028',
        term: 'Autumn',
        startDate: '2027-09-01',
        endDate: '2028-06-30',
        classPromotions: [{ fromClassId: class8A._id.toString(), toClassId: class9A._id.toString() }],
      });
    expect(rolloverRes.status).toBe(201);
    expect(rolloverRes.body.promotedStudents).toBe(1);
  });
});
