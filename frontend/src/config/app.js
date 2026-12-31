export const APP_NAME = import.meta.env.VITE_APP_NAME || 'EduCore';
export const SCHOOL_NAME = import.meta.env.VITE_SCHOOL_NAME || '';
export const DISPLAY_SCHOOL = SCHOOL_NAME ? `${APP_NAME} · ${SCHOOL_NAME}` : APP_NAME;

export const SHOW_DEMO_ACCOUNTS =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_ACCOUNTS !== 'false';

export const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || 'EduCoreDemo2026!';

export const DEMO_ACCOUNTS = [
  ['Principal', 'principal@educore.edu'],
  ['Teacher', 'marcus.reid@educore.edu'],
  ['Student', 'maya.chen@educore.edu'],
  ['Parent', 'parent@educore.edu'],
];

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin: 'Principal',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
  accountant: 'Accountant',
  librarian: 'Librarian',
};
