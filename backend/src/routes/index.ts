import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import * as academicCtrl from '../controllers/academic.controller.js';
import * as adminCtrl from '../controllers/admin.controller.js';
import * as aiCtrl from '../controllers/ai.controller.js';
import * as assignmentCtrl from '../controllers/assignment.controller.js';
import * as attendanceCtrl from '../controllers/attendance.controller.js';
import * as authCtrl from '../controllers/auth.controller.js';
import * as classCtrl from '../controllers/class.controller.js';
import * as commCtrl from '../controllers/communication.controller.js';
import * as eventCtrl from '../controllers/event.controller.js';
import * as financeCtrl from '../controllers/finance.controller.js';
import * as libraryCtrl from '../controllers/library.controller.js';
import * as noticeCtrl from '../controllers/notice.controller.js';
import * as phase4Ctrl from '../controllers/phase4.controller.js';
import * as reportCtrl from '../controllers/report.controller.js';
import * as schoolConfigCtrl from '../controllers/schoolConfig.controller.js';
import * as studentCtrl from '../controllers/student.controller.js';
import * as superAdminCtrl from '../controllers/superAdmin.controller.js';
import * as teacherCtrl from '../controllers/teacher.controller.js';
import * as todayCtrl from '../controllers/today.controller.js';
import * as workflowCtrl from '../controllers/workflow.controller.js';
import { authenticate, requireRole } from '../middlewares/auth.middleware.js';
import { authRateLimiter } from '../middlewares/rateLimit.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware.js';
import {
  aiFeedbackSchema,
  aiLessonPlanSchema,
  aiQuestionPaperSchema,
  createVirtualSessionSchema,
  nlAnalyticsSchema,
  ragQuerySchema,
  uploadDocumentSchema,
} from '../validators/phase3_5.schemas.js';
import {
  createBookSchema,
  createFeeStructureSchema,
  createInvoiceSchema,
  createMeetingSchema,
  issueBookSchema,
  recordPaymentSchema,
  returnBookSchema,
  sendMessageSchema,
  sendNotificationSchema,
} from '../validators/phase2.schemas.js';
import {
  createCurriculumSchema,
  createDepartmentSchema,
  createExamSchema,
  createGradingSchemeSchema,
  createInstitutionSchema,
  createQuestionBankSchema,
  createSubjectSchema,
  createTermSchema,
  createWorkflowRequestSchema,
  decideWorkflowSchema,
  promoteStudentSchema,
  rolloverAcademicYearSchema,
  saveExamMarksSchema,
  updateInstitutionSchema,
  updateInstitutionSettingsSchema,
  upsertWorkflowConfigSchema,
} from '../validators/phase1.schemas.js';
import {
  attendanceQuerySchema,
  auditLogQuerySchema,
  changePasswordSchema,
  createAcademicYearSchema,
  createAssignmentSchema,
  createClassSchema,
  createEventSchema,
  createLessonSchema,
  createNoticeSchema,
  createStudentSchema,
  createTeacherSchema,
  generateCommentSchema,
  handInSchema,
  loginSchema,
  objectIdSchema,
  saveAttendanceSchema,
  saveMarksSchema,
  updateClassSchema,
  updateProfileSchema,
  updateReportSchema,
  updateSeatSchema,
  updateStudentSchema,
  updateTeacherSchema,
} from '../validators/schemas.js';

const router = Router();
const idParam = validateParams(z.object({ id: objectIdSchema }));
const classIdParam = validateParams(z.object({ classId: objectIdSchema }));
const studentIdParam = validateParams(z.object({ studentId: objectIdSchema }));

router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'educore-backend', timestamp: new Date().toISOString() });
});

router.get('/health/ready', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    ok: dbReady,
    service: 'educore-backend',
    database: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// Auth
router.post('/auth/login', authRateLimiter, validateBody(loginSchema), authCtrl.login);
router.post('/auth/logout', authCtrl.logout);
router.get('/auth/me', authenticate, authCtrl.me);
router.put('/auth/profile', authenticate, validateBody(updateProfileSchema), authCtrl.updateProfile);
router.post('/auth/change-password', authenticate, validateBody(changePasswordSchema), authCtrl.changePassword);

// All remaining routes require authentication
router.use(authenticate);

// Today dashboards
router.get('/today', requireRole('admin'), todayCtrl.principalToday);
router.get('/today/teacher', requireRole('teacher', 'admin'), todayCtrl.teacherToday);

// Students
router.get('/students', requireRole('admin', 'teacher', 'parent', 'student'), studentCtrl.listStudents);
router.get('/students/:id', idParam, requireRole('admin', 'teacher', 'parent', 'student'), studentCtrl.getStudent);
router.post('/students', requireRole('admin'), validateBody(createStudentSchema), studentCtrl.createStudent);
router.put('/students/:id', idParam, requireRole('admin'), validateBody(updateStudentSchema), studentCtrl.updateStudent);
router.delete('/students/:id', idParam, requireRole('admin'), studentCtrl.deleteStudent);

// Teachers
router.get('/teachers', requireRole('admin'), teacherCtrl.listTeachers);
router.post('/teachers', requireRole('admin'), validateBody(createTeacherSchema), teacherCtrl.createTeacher);
router.put('/teachers/:id', idParam, requireRole('admin'), validateBody(updateTeacherSchema), teacherCtrl.updateTeacher);
router.delete('/teachers/:id', idParam, requireRole('admin'), teacherCtrl.deleteTeacher);

// Classes & Timetable
router.get('/classes', requireRole('admin', 'teacher', 'student'), classCtrl.listClasses);
router.get('/classes/lessons', requireRole('admin', 'teacher', 'student'), classCtrl.listLessons);
router.post('/classes/lessons', requireRole('admin'), validateBody(createLessonSchema), classCtrl.createLesson);
router.delete('/classes/lessons/:id', idParam, requireRole('admin'), classCtrl.deleteLesson);
router.get('/classes/:id', idParam, requireRole('admin', 'teacher', 'student'), classCtrl.getClass);
router.post('/classes', requireRole('admin'), validateBody(createClassSchema), classCtrl.createClass);
router.put('/classes/:id', idParam, requireRole('admin'), validateBody(updateClassSchema), classCtrl.updateClass);
router.delete('/classes/:id', idParam, requireRole('admin'), classCtrl.deleteClass);
router.put('/classes/:id/seats', idParam, requireRole('admin', 'teacher'), validateBody(updateSeatSchema), classCtrl.updateSeat);

// Attendance
router.get('/attendance/:classId', classIdParam, validateQuery(attendanceQuerySchema), requireRole('admin', 'teacher'), attendanceCtrl.getAttendance);
router.put('/attendance/:classId', classIdParam, requireRole('admin', 'teacher'), validateBody(saveAttendanceSchema), attendanceCtrl.saveAttendance);

// Assignments & Marks
router.get('/assignments', requireRole('admin', 'teacher', 'student'), assignmentCtrl.listAssignments);
router.post('/assignments', requireRole('admin', 'teacher'), validateBody(createAssignmentSchema), assignmentCtrl.createAssignment);
router.delete('/assignments/:id', idParam, requireRole('admin', 'teacher'), assignmentCtrl.deleteAssignment);
router.get('/assignments/:id/marks', idParam, requireRole('admin', 'teacher'), assignmentCtrl.getAssignmentMarks);
router.put('/assignments/:id/marks', idParam, requireRole('admin', 'teacher'), validateBody(saveMarksSchema), assignmentCtrl.saveAssignmentMarks);
router.post('/assignments/:id/hand-in', idParam, requireRole('student'), validateBody(handInSchema), assignmentCtrl.handInAssignment);

// Reports
router.get('/reports/class/:classId', classIdParam, requireRole('admin', 'teacher'), reportCtrl.listClassReports);
router.get('/reports/:studentId', studentIdParam, requireRole('admin', 'teacher', 'parent', 'student'), reportCtrl.getStudentReport);
router.put('/reports/:studentId', studentIdParam, requireRole('admin', 'teacher'), validateBody(updateReportSchema), reportCtrl.updateStudentReport);
router.post('/reports/:studentId/comment', studentIdParam, requireRole('admin', 'teacher'), validateBody(generateCommentSchema), reportCtrl.streamReportComment);

// Notices
router.get('/notices', requireRole('admin', 'teacher', 'student', 'parent', 'accountant', 'librarian'), noticeCtrl.listNotices);
router.post('/notices', requireRole('admin', 'teacher'), validateBody(createNoticeSchema), noticeCtrl.createNotice);
router.delete('/notices/:id', idParam, requireRole('admin', 'teacher'), noticeCtrl.deleteNotice);

// Events
router.get('/events', requireRole('admin', 'teacher', 'student', 'parent', 'accountant', 'librarian'), eventCtrl.listEvents);
router.post('/events', requireRole('admin'), validateBody(createEventSchema), eventCtrl.createEvent);
router.delete('/events/:id', idParam, requireRole('admin'), eventCtrl.deleteEvent);

// Academic years & Audit logs
router.get('/academic-years', requireRole('admin', 'teacher'), adminCtrl.listAcademicYears);
router.post('/academic-years', requireRole('admin'), validateBody(createAcademicYearSchema), adminCtrl.createAcademicYear);
router.put('/academic-years/:id/activate', idParam, requireRole('admin'), adminCtrl.activateAcademicYear);
router.post('/academic-years/rollover', requireRole('admin'), validateBody(rolloverAcademicYearSchema), workflowCtrl.rolloverAcademicYear);
router.get('/audit-logs', requireRole('admin'), validateQuery(auditLogQuerySchema), adminCtrl.listAuditLogs);

// Super Admin: Institutions & Platform Audit Logs
router.get('/super-admin/institutions', requireRole('super_admin'), superAdminCtrl.listInstitutions);
router.post('/super-admin/institutions', requireRole('super_admin'), validateBody(createInstitutionSchema), superAdminCtrl.createInstitution);
router.put('/super-admin/institutions/:id', idParam, requireRole('super_admin'), validateBody(updateInstitutionSchema), superAdminCtrl.updateInstitution);
router.get('/super-admin/audit-logs', requireRole('super_admin'), superAdminCtrl.listPlatformAuditLogs);

// School Configuration (Departments, Subjects, Grading Schemes, Terms, Settings)
router.get('/admin/departments', requireRole('admin', 'teacher'), schoolConfigCtrl.listDepartments);
router.post('/admin/departments', requireRole('admin'), validateBody(createDepartmentSchema), schoolConfigCtrl.createDepartment);
router.delete('/admin/departments/:id', idParam, requireRole('admin'), schoolConfigCtrl.deleteDepartment);
router.get('/admin/subjects', requireRole('admin', 'teacher', 'student'), schoolConfigCtrl.listSubjects);
router.post('/admin/subjects', requireRole('admin'), validateBody(createSubjectSchema), schoolConfigCtrl.createSubject);
router.delete('/admin/subjects/:id', idParam, requireRole('admin'), schoolConfigCtrl.deleteSubject);
router.get('/admin/grading-schemes', requireRole('admin', 'teacher'), schoolConfigCtrl.listGradingSchemes);
router.post('/admin/grading-schemes', requireRole('admin'), validateBody(createGradingSchemeSchema), schoolConfigCtrl.createGradingScheme);
router.get('/admin/terms', requireRole('admin', 'teacher'), schoolConfigCtrl.listTerms);
router.post('/admin/terms', requireRole('admin'), validateBody(createTermSchema), schoolConfigCtrl.createTerm);
router.get('/admin/settings', requireRole('admin'), schoolConfigCtrl.getInstitutionSettings);
router.put('/admin/settings', requireRole('admin'), validateBody(updateInstitutionSettingsSchema), schoolConfigCtrl.updateInstitutionSettings);

// Academic Management: Curriculum, Exams & Question Bank
router.get('/curriculum', requireRole('admin', 'teacher', 'student', 'parent'), academicCtrl.listCurricula);
router.post('/curriculum', requireRole('admin', 'teacher'), validateBody(createCurriculumSchema), academicCtrl.createCurriculum);
router.put('/curriculum/:id/units/:unitId/toggle', validateParams(z.object({ id: objectIdSchema, unitId: objectIdSchema })), requireRole('admin', 'teacher'), academicCtrl.toggleCurriculumUnit);

router.get('/exams', requireRole('admin', 'teacher', 'student', 'parent'), academicCtrl.listExams);
router.post('/exams', requireRole('admin', 'teacher'), validateBody(createExamSchema), academicCtrl.createExam);
router.put('/exams/:id/marks', idParam, requireRole('admin', 'teacher'), validateBody(saveExamMarksSchema), academicCtrl.saveExamMarks);
router.post('/exams/:id/publish', idParam, requireRole('admin', 'teacher'), academicCtrl.publishExam);

router.get('/question-bank', requireRole('admin', 'teacher'), academicCtrl.listQuestionBank);
router.post('/question-bank', requireRole('admin', 'teacher'), validateBody(createQuestionBankSchema), academicCtrl.createQuestionBankItem);
router.delete('/question-bank/:id', idParam, requireRole('admin', 'teacher'), academicCtrl.deleteQuestionBankItem);

// Student Lifecycle & Configurable Approval Workflows
router.post('/students/:id/promote', idParam, requireRole('admin'), validateBody(promoteStudentSchema), workflowCtrl.promoteStudent);
router.post('/students/:id/withdraw', idParam, requireRole('admin'), workflowCtrl.withdrawStudent);
router.get('/workflows/configs', requireRole('admin', 'teacher'), workflowCtrl.listWorkflowConfigs);
router.put('/workflows/configs', requireRole('admin'), validateBody(upsertWorkflowConfigSchema), workflowCtrl.upsertWorkflowConfig);
router.get('/workflows/requests', requireRole('admin', 'teacher', 'student', 'parent', 'accountant', 'librarian'), workflowCtrl.listWorkflowRequests);
router.post('/workflows/requests', requireRole('admin', 'teacher', 'student', 'parent', 'accountant', 'librarian'), validateBody(createWorkflowRequestSchema), workflowCtrl.createWorkflowRequest);
router.post('/workflows/requests/:id/decide', idParam, requireRole('admin', 'teacher'), validateBody(decideWorkflowSchema), workflowCtrl.decideWorkflowRequest);

// Phase 2: Finance / Accountant Module
router.get('/finance/fee-structures', requireRole('admin', 'accountant'), financeCtrl.listFeeStructures);
router.post('/finance/fee-structures', requireRole('admin', 'accountant'), validateBody(createFeeStructureSchema), financeCtrl.createFeeStructure);
router.get('/finance/invoices', requireRole('admin', 'accountant', 'parent', 'student'), financeCtrl.listInvoices);
router.post('/finance/invoices', requireRole('admin', 'accountant'), validateBody(createInvoiceSchema), financeCtrl.createInvoice);
router.post('/finance/invoices/:id/payments', idParam, requireRole('admin', 'accountant'), validateBody(recordPaymentSchema), financeCtrl.recordPayment);
router.get('/finance/reports/summary', requireRole('admin', 'accountant'), financeCtrl.getFinanceSummary);

// Phase 2: Library / Librarian Module
router.get('/library/books', requireRole('admin', 'librarian', 'teacher', 'student', 'parent'), libraryCtrl.listBooks);
router.post('/library/books', requireRole('admin', 'librarian'), validateBody(createBookSchema), libraryCtrl.createBook);
router.get('/library/loans', requireRole('admin', 'librarian', 'teacher', 'student'), libraryCtrl.listLoans);
router.post('/library/loans/issue', requireRole('admin', 'librarian'), validateBody(issueBookSchema), libraryCtrl.issueBook);
router.post('/library/loans/:id/return', idParam, requireRole('admin', 'librarian'), validateBody(returnBookSchema), libraryCtrl.returnBook);
router.post('/library/books/:id/reserve', idParam, requireRole('admin', 'librarian', 'teacher', 'student'), libraryCtrl.reserveBook);

// Phase 2: Communication, Notifications, Attendance Alerts & Multi-Year Progress
router.get('/messages', requireRole('admin', 'teacher', 'parent', 'student', 'accountant', 'librarian'), commCtrl.listMessages);
router.post('/messages', requireRole('admin', 'teacher', 'parent', 'student'), validateBody(sendMessageSchema), commCtrl.sendMessage);
router.get('/meetings', requireRole('admin', 'teacher', 'parent', 'student'), commCtrl.listMeetings);
router.post('/meetings', requireRole('admin', 'teacher', 'parent'), validateBody(createMeetingSchema), commCtrl.createMeeting);
router.get('/notifications', requireRole('admin', 'teacher', 'parent', 'student', 'accountant', 'librarian'), commCtrl.listNotifications);
router.post('/notifications', requireRole('admin', 'teacher', 'accountant', 'librarian'), validateBody(sendNotificationSchema), commCtrl.sendNotification);
router.put('/notifications/:id/read', idParam, requireRole('admin', 'teacher', 'parent', 'student', 'accountant', 'librarian'), commCtrl.markNotificationRead);
router.get('/attendance/alerts/low', requireRole('admin', 'teacher'), commCtrl.getLowAttendanceAlerts);
router.get('/students/:id/progress', idParam, requireRole('admin', 'teacher', 'parent', 'student'), commCtrl.getStudentLearningProgress);

// Phase 3 & 5: AI Academic Assistance, Early Warning, RAG & NL Analytics
router.post('/ai/assignment-feedback', requireRole('admin', 'teacher'), validateBody(aiFeedbackSchema), aiCtrl.draftAssignmentFeedback);
router.post('/ai/lesson-plan', requireRole('admin', 'teacher'), validateBody(aiLessonPlanSchema), aiCtrl.draftLessonPlan);
router.post('/ai/question-paper', requireRole('admin', 'teacher'), validateBody(aiQuestionPaperSchema), aiCtrl.generateQuestionPaper);
router.get('/ai/timetable-conflicts', requireRole('admin', 'teacher'), aiCtrl.detectTimetableConflicts);
router.get('/analytics/early-warning', requireRole('admin', 'teacher'), aiCtrl.getEarlyWarningIndicators);
router.post('/ai/rag/query', requireRole('admin', 'teacher', 'student', 'parent', 'accountant', 'librarian'), validateBody(ragQuerySchema), aiCtrl.queryKnowledgeAssistant);
router.post('/ai/nl-analytics', requireRole('admin', 'teacher', 'accountant'), validateBody(nlAnalyticsSchema), aiCtrl.runNaturalLanguageAnalytics);

// Phase 4: Virtual Classroom (VideoSDK) & Document Intelligence (OCR)
router.get('/virtual-classes', requireRole('admin', 'teacher', 'student'), phase4Ctrl.listVirtualSessions);
router.post('/virtual-classes', requireRole('admin', 'teacher'), validateBody(createVirtualSessionSchema), phase4Ctrl.createVirtualSession);
router.post('/virtual-classes/:id/join', idParam, requireRole('admin', 'teacher', 'student'), phase4Ctrl.joinVirtualSession);
router.post('/virtual-classes/:id/end', idParam, requireRole('admin', 'teacher'), phase4Ctrl.endVirtualSession);
router.get('/documents', requireRole('admin', 'teacher', 'student', 'parent'), phase4Ctrl.listDocuments);
router.post('/documents', requireRole('admin', 'teacher'), validateBody(uploadDocumentSchema), phase4Ctrl.uploadAndExtractDocument);
router.post('/documents/:id/verify', idParam, requireRole('admin', 'teacher'), phase4Ctrl.verifyDocument);

export default router;
