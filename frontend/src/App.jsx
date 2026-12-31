import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import Layout from './components/Layout.jsx';
import { Load } from './components/ui.jsx';
import { useMe } from './lib/session.jsx';
import Academics from './pages/Academics.tsx';
import AiAssistant from './pages/AiAssistant.tsx';
import Assignments from './pages/Assignments.jsx';
import Attendance from './pages/Attendance.jsx';
import Classes from './pages/Classes.jsx';
import Finance from './pages/Finance.tsx';
import Library from './pages/Library.tsx';
import Login from './pages/Login.jsx';
import Marks from './pages/Marks.jsx';
import Messages from './pages/Messages.tsx';
import MyWeek from './pages/MyWeek.jsx';
import MyWork from './pages/MyWork.jsx';
import Notices from './pages/Notices.jsx';
import Profile from './pages/Profile.jsx';
import ReportCard from './pages/ReportCard.jsx';
import Reports from './pages/Reports.jsx';
import RolePortal from './pages/RolePortal.jsx';
import SchoolAdmin from './pages/SchoolAdmin.jsx';
import Student from './pages/Student.jsx';
import Students from './pages/Students.jsx';
import SuperAdmin from './pages/SuperAdmin.tsx';
import Teachers from './pages/Teachers.jsx';
import TeacherToday from './pages/TeacherToday.jsx';
import Timetable from './pages/Timetable.jsx';
import Today from './pages/Today.jsx';
import VirtualClasses from './pages/VirtualClasses.tsx';
import Workflows from './pages/Workflows.tsx';

// Each role gets its own pages. The server checks every request again, this only decides what to show.
const notices = { path: 'notices', element: <Notices /> };
const profile = { path: 'profile', element: <Profile /> };
const staff = [
  { path: 'attendance/:classId?', element: <Attendance /> },
  { path: 'reports/:classId?/:studentId?', element: <Reports /> },
  { path: 'students', element: <Students /> },
  { path: 'students/:id', element: <Student /> },
  notices,
  profile,
];
const adminPages = [
  { index: true, element: <Today /> },
  { path: 'classes', element: <Classes /> },
  { path: 'teachers', element: <Teachers /> },
  { path: 'timetable', element: <Timetable /> },
  { path: 'academics', element: <Academics /> },
  { path: 'virtual-classes', element: <VirtualClasses /> },
  { path: 'ai', element: <AiAssistant /> },
  { path: 'finance', element: <Finance /> },
  { path: 'library', element: <Library /> },
  { path: 'messages', element: <Messages /> },
  { path: 'workflows', element: <Workflows /> },
  { path: 'school', element: <SchoolAdmin /> },
  ...staff,
];
const supportPages = [{ index: true, element: <RolePortal /> }, { path: 'ai', element: <AiAssistant /> }, { path: 'finance', element: <Finance /> }, { path: 'library', element: <Library /> }, { path: 'messages', element: <Messages /> }, { path: 'workflows', element: <Workflows /> }, notices, profile];

const PAGES = {
  super_admin: [{ path: 'platform', element: <SuperAdmin /> }, ...adminPages],
  admin: adminPages,
  teacher: [
    { index: true, element: <TeacherToday /> },
    { path: 'assignments', element: <Assignments /> },
    { path: 'assignments/:id', element: <Marks /> },
    { path: 'academics', element: <Academics /> },
    { path: 'virtual-classes', element: <VirtualClasses /> },
    { path: 'ai', element: <AiAssistant /> },
    { path: 'library', element: <Library /> },
    { path: 'messages', element: <Messages /> },
    { path: 'workflows', element: <Workflows /> },
    ...staff,
  ],
  student: [
    { index: true, element: <MyWeek /> },
    { path: 'assignments', element: <MyWork /> },
    { path: 'academics', element: <Academics /> },
    { path: 'virtual-classes', element: <VirtualClasses /> },
    { path: 'ai', element: <AiAssistant /> },
    { path: 'library', element: <Library /> },
    { path: 'finance', element: <Finance /> },
    { path: 'messages', element: <Messages /> },
    { path: 'report', element: <ReportCard /> },
    { path: 'workflows', element: <Workflows /> },
    notices,
    profile,
  ],
  parent: supportPages,
  accountant: supportPages,
  librarian: supportPages,
};

const router = Object.fromEntries(
  Object.entries(PAGES).map(([role, children]) => [
    role,
    () =>
      createBrowserRouter([
        {
          element: <Layout />,
          children: [...children, { path: '*', element: <Navigate to="/" replace /> }],
        },
      ]),
  ])
);
const made = {};

export default function App() {
  const me = useMe();
  return (
    <Load query={me}>
      {(user) => {
        if (!user) return <Login />;
        const roleKey = router[user.role] ? user.role : 'parent';
        return <RouterProvider key={user.id} router={(made[roleKey] ??= router[roleKey]())} />;
      }}
    </Load>
  );
}
