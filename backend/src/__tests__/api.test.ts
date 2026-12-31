import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { Assignment } from '../models/Assignment.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Event } from '../models/Event.js';
import { Lesson } from '../models/Lesson.js';
import { Notice } from '../models/Notice.js';
import { ReportCard } from '../models/ReportCard.js';
import { Submission } from '../models/Submission.js';
import { User } from '../models/User.js';
import { AcademicYear } from '../models/AcademicYear.js';
import { seedDevelopmentData } from '../scripts/seedData.js';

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
    AcademicYear.deleteMany({}),
    User.deleteMany({}),
    ClassGroup.deleteMany({}),
    Lesson.deleteMany({}),
    AttendanceRecord.deleteMany({}),
    Assignment.deleteMany({}),
    Submission.deleteMany({}),
    ReportCard.deleteMany({}),
    Notice.deleteMany({}),
    Event.deleteMany({}),
  ]);
});

async function setupSchool() {
  const passwordHash = await bcrypt.hash('TestPass123!', 10);

  const admin = await User.create({
    institutionId: 'inst-a',
    name: 'Helen Marsh',
    email: 'admin@inst-a.test',
    passwordHash,
    role: 'admin',
    roles: ['admin'],
  });

  const teacherA = await User.create({
    institutionId: 'inst-a',
    name: 'Daniel Cole',
    email: 'daniel@inst-a.test',
    passwordHash,
    role: 'teacher',
    roles: ['teacher'],
    subject: 'Maths',
  });

  const teacherB = await User.create({
    institutionId: 'inst-a',
    name: 'Rachel Nolan',
    email: 'rachel@inst-a.test',
    passwordHash,
    role: 'teacher',
    roles: ['teacher'],
    subject: 'Science',
  });

  const class8B = await ClassGroup.create({
    institutionId: 'inst-a',
    name: '8B',
    room: 'Room 14',
    homeroomTeacherId: teacherA._id,
  });

  const class7A = await ClassGroup.create({
    institutionId: 'inst-a',
    name: '7A',
    room: 'Room 8',
    homeroomTeacherId: teacherB._id,
  });

  await Lesson.create({
    institutionId: 'inst-a',
    classId: class8B._id,
    teacherId: teacherA._id,
    subject: 'Maths',
    room: 'Room 14',
    day: 1,
    period: 1,
  });

  const student1 = await User.create({
    institutionId: 'inst-a',
    name: 'Emma Wilson',
    email: 'emma@inst-a.test',
    passwordHash,
    role: 'student',
    roles: ['student'],
    classId: class8B._id,
    seat: 0,
  });

  const student2 = await User.create({
    institutionId: 'inst-a',
    name: 'Liam Carter',
    email: 'liam@inst-a.test',
    passwordHash,
    role: 'student',
    roles: ['student'],
    classId: class7A._id,
    seat: 0,
  });

  const otherAdmin = await User.create({
    institutionId: 'inst-b',
    name: 'Other Principal',
    email: 'admin@inst-b.test',
    passwordHash,
    role: 'admin',
    roles: ['admin'],
  });

  return { admin, teacherA, teacherB, class8B, class7A, student1, student2, otherAdmin };
}

async function loginAs(email: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: 'TestPass123!' });
  expect(res.status).toBe(200);
  return agent;
}

describe('EduCore Backend API', () => {
  it('returns health check and blocks unauthenticated requests', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.ok).toBe(true);

    const meRes = await request(app).get('/api/auth/me');
    expect(meRes.status).toBe(401);

    const studentsRes = await request(app).get('/api/students');
    expect(studentsRes.status).toBe(401);
  });

  it('rejects invalid login credentials and validates input', async () => {
    await setupSchool();
    const badEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: 'x' });
    expect(badEmail.status).toBe(400);

    const wrongPass = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@inst-a.test', password: 'wrong' });
    expect(wrongPass.status).toBe(401);
  });

  it('enforces RBAC: students and teachers cannot perform admin-only actions', async () => {
    const { class8B, student1, student2 } = await setupSchool();

    const studentAgent = await loginAs('emma@inst-a.test');
    const createAttempt = await studentAgent.post('/api/students').send({
      name: 'New Kid',
      email: 'new@inst-a.test',
      class: class8B._id.toString(),
    });
    expect(createAttempt.status).toBe(403);

    // Student cannot access another student's profile or report
    const otherProfile = await studentAgent.get(`/api/students/${student2._id}`);
    expect(otherProfile.status).toBe(403);

    const ownProfile = await studentAgent.get(`/api/students/${student1._id}`);
    expect(ownProfile.status).toBe(200);
    expect(ownProfile.body.name).toBe('Emma Wilson');

    // Teacher cannot access teachers management or unassigned class attendance
    const teacherAgent = await loginAs('daniel@inst-a.test');
    const teachersList = await teacherAgent.get('/api/teachers');
    expect(teachersList.status).toBe(403);
  });

  it('enforces cross-institution tenant isolation', async () => {
    const { student1 } = await setupSchool();
    const otherAdminAgent = await loginAs('admin@inst-b.test');

    const list = await otherAdminAgent.get('/api/students');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(0);

    const directGet = await otherAdminAgent.get(`/api/students/${student1._id}`);
    expect(directGet.status).toBe(404);
  });

  it('supports student CRUD, duplicate detection, and invalid ID handling', async () => {
    const { class8B } = await setupSchool();
    const adminAgent = await loginAs('admin@inst-a.test');

    const created = await adminAgent.post('/api/students').send({
      name: 'Noah Patel',
      email: 'noah@inst-a.test',
      class: class8B._id.toString(),
      guardian: { name: 'Priya Patel', phone: '+1 512 555 0199' },
    });
    expect(created.status).toBe(201);
    expect(created.body.password).toBeTruthy();

    const dup = await adminAgent.post('/api/students').send({
      name: 'Noah Duplicate',
      email: 'noah@inst-a.test',
      class: class8B._id.toString(),
    });
    expect(dup.status).toBe(409);

    const badId = await adminAgent.get('/api/students/invalid-id');
    expect(badId.status).toBe(400);

    const del = await adminAgent.delete(`/api/students/${created.body.id}`);
    expect(del.status).toBe(200);
  });

  it('supports attendance, assignments, hand-in, grading, and report card streaming', async () => {
    const { class8B, student1 } = await setupSchool();
    const teacherAgent = await loginAs('daniel@inst-a.test');
    const studentAgent = await loginAs('emma@inst-a.test');

    // Save attendance
    const attSave = await teacherAgent.put(`/api/attendance/${class8B._id}`).send({
      day: '2026-12-22',
      marks: [{ student: student1._id.toString(), status: 'present' }],
    });
    expect(attSave.status).toBe(200);

    const attGet = await teacherAgent.get(`/api/attendance/${class8B._id}?day=2026-12-22`);
    expect(attGet.status).toBe(200);
    expect(attGet.body.students[0].status).toBe('present');

    // Create assignment
    const assignRes = await teacherAgent.post('/api/assignments').send({
      class: class8B._id.toString(),
      title: 'Algebra Practice',
      details: 'Complete exercises 1-5',
      due: '2026-12-30',
      outOf: 100,
    });
    expect(assignRes.status).toBe(201);

    // Student hands in
    const handIn = await studentAgent
      .post(`/api/assignments/${assignRes.body.id}/hand-in`)
      .send({ answer: 'x = 42' });
    expect(handIn.status).toBe(200);

    // Teacher grades
    const gradeRes = await teacherAgent
      .put(`/api/assignments/${assignRes.body.id}/marks`)
      .send({ marks: [{ student: student1._id.toString(), score: 94, feedback: 'Great work' }] });
    expect(gradeRes.status).toBe(200);

    // Stream AI/grounded report comment
    const streamRes = await teacherAgent
      .post(`/api/reports/${student1._id}/comment`)
      .send({ tone: 'warm' });
    expect(streamRes.status).toBe(200);
    expect(streamRes.text).toContain('Maths');

    // Approve report card
    const reportGet = await teacherAgent.get(`/api/reports/${student1._id}`);
    expect(reportGet.status).toBe(200);
    expect(reportGet.body.average).toBe(94);

    const approve = await teacherAgent
      .put(`/api/reports/${student1._id}`)
      .send({ comment: reportGet.body.comment, status: 'approved' });
    expect(approve.status).toBe(200);
    expect(approve.body.status).toBe('approved');
  });

  it('reports database readiness on /api/health/ready', async () => {
    const ready = await request(app).get('/api/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.ok).toBe(true);
    expect(ready.body.database).toBe('connected');
  });

  it('blocks cross-class grading, unauthorized class notices, invalid homerooms, and empty report approval', async () => {
    const { class8B, class7A, student1, student2 } = await setupSchool();
    const adminAgent = await loginAs('admin@inst-a.test');
    const teacherAgent = await loginAs('daniel@inst-a.test');

    // Invalid homeroom teacher on class creation
    const badClass = await adminAgent.post('/api/classes').send({
      name: '9C',
      room: 'Room 9',
      homeroom: student1._id.toString(),
    });
    expect(badClass.status).toBe(404);

    // Teacher cannot post notice to unassigned class 7A
    const badNotice = await teacherAgent.post('/api/notices').send({
      title: 'Unauthorized Notice',
      body: 'Should be blocked',
      audience: 'class',
      class: class7A._id.toString(),
    });
    expect(badNotice.status).toBe(403);

    // Teacher cannot grade a student from another class
    const assignRes = await teacherAgent.post('/api/assignments').send({
      class: class8B._id.toString(),
      title: 'Geometry Quiz',
      details: 'Chapter 3',
      due: '2026-12-30',
      outOf: 100,
    });
    expect(assignRes.status).toBe(201);

    const crossGrade = await teacherAgent
      .put(`/api/assignments/${assignRes.body.id}/marks`)
      .send({ marks: [{ student: student2._id.toString(), score: 80 }] });
    expect(crossGrade.status).toBe(400);

    // Cannot approve report card with empty comment
    const emptyApprove = await teacherAgent
      .put(`/api/reports/${student1._id}`)
      .send({ comment: [], status: 'approved' });
    expect(emptyApprove.status).toBe(400);

    // Duplicate email rejected on student update
    const dupEmailUpdate = await adminAgent
      .put(`/api/students/${student1._id}`)
      .send({ email: student2.email });
    expect(dupEmailUpdate.status).toBe(409);

    // Invalid query parameters rejected
    const badAuditLimit = await adminAgent.get('/api/audit-logs?limit=not-a-number');
    expect(badAuditLimit.status).toBe(400);

    const badAttDay = await teacherAgent.get(`/api/attendance/${class8B._id}?day=invalid`);
    expect(badAttDay.status).toBe(400);
  });

  it('seeds all 7 roles idempotently and enforces parent child scoping', async () => {
    const firstRun = await seedDevelopmentData({ demoPassword: 'SeedTestPassword1!' });
    const userCount1 = await User.countDocuments();
    const lessonCount1 = await Lesson.countDocuments();
    const reportCount1 = await ReportCard.countDocuments();

    // Run seed a second time — counts must not change
    await seedDevelopmentData({ demoPassword: 'SeedTestPassword1!' });
    expect(await User.countDocuments()).toBe(userCount1);
    expect(await Lesson.countDocuments()).toBe(lessonCount1);
    expect(await ReportCard.countDocuments()).toBe(reportCount1);

    // Super admin can access admin routes
    const superAgent = request.agent(app);
    const superLogin = await superAgent
      .post('/api/auth/login')
      .send({ email: firstRun.superAdminEmail, password: 'SeedTestPassword1!' });
    expect(superLogin.status).toBe(200);
    expect((await superAgent.get('/api/teachers')).status).toBe(200);

    // Parent only sees linked child(ren)
    const parentAgent = request.agent(app);
    const parentLogin = await parentAgent
      .post('/api/auth/login')
      .send({ email: firstRun.parentEmail, password: 'SeedTestPassword1!' });
    expect(parentLogin.status).toBe(200);

    const visibleChildren = await parentAgent.get('/api/students');
    expect(visibleChildren.status).toBe(200);
    expect(visibleChildren.body).toHaveLength(1);
    expect(visibleChildren.body[0].email).toBe(firstRun.studentEmail);

    const otherStudent = await User.findOne({ email: 'noah.alvarez@educore.edu' }).lean();
    expect(otherStudent).toBeTruthy();
    const blockedProfile = await parentAgent.get(`/api/students/${otherStudent!._id}`);
    expect(blockedProfile.status).toBe(403);
  });
});
