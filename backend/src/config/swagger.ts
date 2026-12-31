export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'EduCore School Management ERP API',
    version: '1.0.0',
    description:
      'REST API for EduCore (School Management ERP) supporting role-based access control, institution isolation, attendance, timetable, assignments, grading, report cards, notices, events, and audit logging.',
  },
  servers: [{ url: '/api', description: 'Primary API base path' }],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'educore_token' },
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  paths: {
    '/health': {
      get: { summary: 'Health check', responses: { '200': { description: 'Service healthy' } } },
    },
    '/auth/login': {
      post: { summary: 'Sign in with email & password', responses: { '200': { description: 'Authenticated user' }, '401': { description: 'Invalid credentials' } } },
    },
    '/auth/logout': {
      post: { summary: 'Sign out and clear session cookie', responses: { '200': { description: 'Signed out' } } },
    },
    '/auth/me': {
      get: { summary: 'Get current authenticated user', responses: { '200': { description: 'Current user profile' }, '401': { description: 'Unauthorized' } } },
    },
    '/today': {
      get: { summary: 'Principal/Admin daily school overview', responses: { '200': { description: 'Dashboard metrics' } } },
    },
    '/today/teacher': {
      get: { summary: 'Teacher daily overview', responses: { '200': { description: 'Teacher class averages & attention list' } } },
    },
    '/students': {
      get: { summary: 'List students (scoped by role & institution)', responses: { '200': { description: 'Student list' } } },
      post: { summary: 'Create a student (Admin)', responses: { '201': { description: 'Created student with one-time password' } } },
    },
    '/students/{id}': {
      get: { summary: 'Get student detail', responses: { '200': { description: 'Student profile, marks & attendance' } } },
      put: { summary: 'Update student (Admin)', responses: { '200': { description: 'Updated' } } },
      delete: { summary: 'Delete student (Admin)', responses: { '200': { description: 'Deleted' } } },
    },
    '/teachers': {
      get: { summary: 'List teachers (Admin)', responses: { '200': { description: 'Teacher list' } } },
      post: { summary: 'Create teacher (Admin)', responses: { '201': { description: 'Created teacher with one-time password' } } },
    },
    '/teachers/{id}': {
      put: { summary: 'Update teacher (Admin)', responses: { '200': { description: 'Updated' } } },
      delete: { summary: 'Delete teacher (Admin)', responses: { '200': { description: 'Deleted' } } },
    },
    '/classes': {
      get: { summary: 'List classes', responses: { '200': { description: 'Class list' } } },
      post: { summary: 'Create class (Admin)', responses: { '201': { description: 'Created class' } } },
    },
    '/classes/lessons': {
      get: { summary: 'List timetable lessons (scoped by role)', responses: { '200': { description: 'Lesson list' } } },
      post: { summary: 'Schedule lesson (Admin)', responses: { '201': { description: 'Lesson created' } } },
    },
    '/classes/lessons/{id}': {
      delete: { summary: 'Remove lesson (Admin)', responses: { '200': { description: 'Deleted' } } },
    },
    '/classes/{id}/seats': {
      put: { summary: 'Swap or move student seat', responses: { '200': { description: 'Seat updated' } } },
    },
    '/attendance/{classId}': {
      get: { summary: 'Get class attendance & seating plan for a day', responses: { '200': { description: 'Attendance sheet' } } },
      put: { summary: 'Save class attendance for a day', responses: { '200': { description: 'Attendance saved' } } },
    },
    '/assignments': {
      get: { summary: 'List assignments (scoped by teacher or student class)', responses: { '200': { description: 'Assignments' } } },
      post: { summary: 'Create assignment (Teacher/Admin)', responses: { '201': { description: 'Created' } } },
    },
    '/assignments/{id}': {
      delete: { summary: 'Delete assignment', responses: { '200': { description: 'Deleted' } } },
    },
    '/assignments/{id}/marks': {
      get: { summary: 'Get submissions & marks for assignment', responses: { '200': { description: 'Marks sheet' } } },
      put: { summary: 'Save student marks & feedback', responses: { '200': { description: 'Marks saved' } } },
    },
    '/assignments/{id}/hand-in': {
      post: { summary: 'Submit student answer', responses: { '200': { description: 'Submitted' } } },
    },
    '/reports/class/{classId}': {
      get: { summary: 'List report card statuses for a class', responses: { '200': { description: 'Student report statuses' } } },
    },
    '/reports/{studentId}': {
      get: { summary: 'Get student report card', responses: { '200': { description: 'Report card' } } },
      put: { summary: 'Update or approve report card', responses: { '200': { description: 'Updated report card' } } },
    },
    '/reports/{studentId}/comment': {
      post: { summary: 'Stream AI/grounded report card comment', responses: { '200': { description: 'NDJSON stream of { from, text } pieces' } } },
    },
    '/notices': {
      get: { summary: 'List notices visible to user', responses: { '200': { description: 'Notices' } } },
      post: { summary: 'Publish notice', responses: { '201': { description: 'Created' } } },
    },
    '/notices/{id}': {
      delete: { summary: 'Delete notice', responses: { '200': { description: 'Deleted' } } },
    },
    '/events': {
      get: { summary: 'List calendar events', responses: { '200': { description: 'Events' } } },
      post: { summary: 'Create event (Admin)', responses: { '201': { description: 'Created' } } },
    },
    '/events/{id}': {
      delete: { summary: 'Delete event (Admin)', responses: { '200': { description: 'Deleted' } } },
    },
    '/academic-years': {
      get: { summary: 'List academic years', responses: { '200': { description: 'Academic years' } } },
      post: { summary: 'Create academic year (Admin)', responses: { '201': { description: 'Created' } } },
    },
    '/audit-logs': {
      get: { summary: 'List audit logs (Admin)', responses: { '200': { description: 'Audit logs' } } },
    },
  },
};
