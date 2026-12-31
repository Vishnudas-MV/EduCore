import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { AttendanceRecord } from '../models/AttendanceRecord.js';
import { ClassGroup } from '../models/ClassGroup.js';
import { Meeting, Message, Notification } from '../models/Communication.js';
import { FeeStructure, Invoice } from '../models/Finance.js';
import { Book, BookLoan } from '../models/Library.js';
import { User } from '../models/User.js';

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
    FeeStructure.deleteMany({}),
    Invoice.deleteMany({}),
    Book.deleteMany({}),
    BookLoan.deleteMany({}),
    Message.deleteMany({}),
    Meeting.deleteMany({}),
    Notification.deleteMany({}),
    AttendanceRecord.deleteMany({}),
  ]);
});

async function loginAs(email: string) {
  const res = await request(app).post('/api/auth/login').send({ email, password: 'TestPass123!' });
  expect(res.status).toBe(200);
  return res.headers['set-cookie'];
}

describe('Phase 2: Finance, Library, Parent Scoping, Comms & Alerts', () => {
  it('handles fee structures, invoices, partial/full payments, and parent scoping', async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);
    const accountant = await User.create({
      institutionId: 'inst-2',
      name: 'Ada Accountant',
      email: 'acc@inst2.test',
      passwordHash,
      role: 'accountant',
      roles: ['accountant'],
    });
    const student = await User.create({
      institutionId: 'inst-2',
      name: 'Sam Student',
      email: 'sam@inst2.test',
      passwordHash,
      role: 'student',
      roles: ['student'],
    });
    const otherStudent = await User.create({
      institutionId: 'inst-2',
      name: 'Other Student',
      email: 'other@inst2.test',
      passwordHash,
      role: 'student',
      roles: ['student'],
    });
    await User.create({
      institutionId: 'inst-2',
      name: 'Pat Parent',
      email: 'parent@inst2.test',
      passwordHash,
      role: 'parent',
      roles: ['parent'],
      childrenIds: [student._id],
    });
    expect(accountant._id).toBeDefined();

    const accCookie = await loginAs('acc@inst2.test');
    const parentCookie = await loginAs('parent@inst2.test');

    const fsRes = await request(app)
      .post('/api/finance/fee-structures')
      .set('Cookie', accCookie)
      .send({ name: 'Term 1 Tuition', amount: 1000, frequency: 'term' });
    expect(fsRes.status).toBe(201);

    const inv1 = await request(app)
      .post('/api/finance/invoices')
      .set('Cookie', accCookie)
      .send({ studentId: student._id.toString(), title: 'Term 1 Tuition', amount: 1000, concession: 100, dueDate: '2026-11-01' });
    expect(inv1.status).toBe(201);

    await request(app)
      .post('/api/finance/invoices')
      .set('Cookie', accCookie)
      .send({ studentId: otherStudent._id.toString(), title: 'Term 1 Tuition', amount: 1000, dueDate: '2026-11-01' });

    const payRes = await request(app)
      .post(`/api/finance/invoices/${inv1.body.id}/payments`)
      .set('Cookie', accCookie)
      .send({ amount: 400, method: 'card', reference: 'TXN-1' });
    expect(payRes.status).toBe(200);
    expect(payRes.body.status).toBe('partial');
    expect(payRes.body.balance).toBe(500);

    // Parent only sees linked child's invoice
    const parentInv = await request(app).get('/api/finance/invoices').set('Cookie', parentCookie);
    expect(parentInv.status).toBe(200);
    expect(parentInv.body).toHaveLength(1);
    expect(parentInv.body[0].balance).toBe(500);

    const summary = await request(app).get('/api/finance/reports/summary').set('Cookie', accCookie);
    expect(summary.status).toBe(200);
    expect(summary.body.totalCollected).toBe(400);
    expect(summary.body.outstanding).toBe(1500);
  });

  it('handles library catalog, issue/return, messages, and low-attendance alerts', async () => {
    const passwordHash = await bcrypt.hash('TestPass123!', 10);
    await User.create({
      institutionId: 'inst-2',
      name: 'Lib User',
      email: 'lib@inst2.test',
      passwordHash,
      role: 'librarian',
      roles: ['librarian'],
    });
    const teacher = await User.create({
      institutionId: 'inst-2',
      name: 'Teach User',
      email: 'teach@inst2.test',
      passwordHash,
      role: 'teacher',
      roles: ['teacher'],
    });
    const cls = await ClassGroup.create({
      institutionId: 'inst-2',
      name: '7B',
      room: '12',
      homeroomTeacherId: teacher._id,
    });
    const student = await User.create({
      institutionId: 'inst-2',
      name: 'Low Att Student',
      email: 'low@inst2.test',
      passwordHash,
      role: 'student',
      roles: ['student'],
      classId: cls._id,
    });

    const libCookie = await loginAs('lib@inst2.test');
    const teachCookie = await loginAs('teach@inst2.test');
    const stuCookie = await loginAs('low@inst2.test');

    const bookRes = await request(app)
      .post('/api/library/books')
      .set('Cookie', libCookie)
      .send({ title: 'Clean Architecture', author: 'Robert Martin', totalCopies: 2, shelf: 'CS-1' });
    expect(bookRes.status).toBe(201);

    const issueRes = await request(app)
      .post('/api/library/loans/issue')
      .set('Cookie', libCookie)
      .send({ bookId: bookRes.body.id, borrowerId: student._id.toString(), dueDate: '2026-12-01' });
    expect(issueRes.status).toBe(201);
    expect(issueRes.body.availableCopies).toBe(1);

    const returnRes = await request(app)
      .post(`/api/library/loans/${issueRes.body.id}/return`)
      .set('Cookie', libCookie)
      .send({ fineAmount: 5 });
    expect(returnRes.status).toBe(200);
    expect(returnRes.body.status).toBe('returned');

    // Messaging creates notification
    const msgRes = await request(app)
      .post('/api/messages')
      .set('Cookie', teachCookie)
      .send({ recipientId: student._id.toString(), subject: 'Assignment reminder', body: 'Please submit by Friday.' });
    expect(msgRes.status).toBe(201);

    const notifRes = await request(app).get('/api/notifications').set('Cookie', stuCookie);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body).toHaveLength(1);

    // Low attendance alert
    await AttendanceRecord.create({
      institutionId: 'inst-2',
      classId: cls._id,
      day: '2026-10-01',
      savedById: teacher._id,
      savedByName: teacher.name,
      marks: [{ studentId: student._id, status: 'absent' }],
    });
    const alertRes = await request(app).get('/api/attendance/alerts/low?threshold=75').set('Cookie', teachCookie);
    expect(alertRes.status).toBe(200);
    expect(alertRes.body.alerts).toHaveLength(1);
    expect(alertRes.body.alerts[0].rate).toBe(0);
  });
});
