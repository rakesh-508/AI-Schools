import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import TeacherDashboard from './pages/teacher/Dashboard';
import ContentUpload from './pages/teacher/ContentUpload';
import LessonPlanner from './pages/teacher/LessonPlanner';
import QuestionPaper from './pages/teacher/QuestionPaper';
import TeacherPapers from './pages/teacher/TeacherPapers';
import AssignExam from './pages/teacher/AssignExam';
import StudentAssignments from './pages/student/StudentAssignments';
import StudentDashboard from './pages/student/LearningDashboard';
import ExamPortal from './pages/student/ExamPortal';
import ParentHub from './pages/parent/ParentHub';
import AdminUsers from './pages/admin/AdminUsers';
import AdminClasses from './pages/admin/AdminClasses';
import { useAuth } from './context/AuthContext';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading...</div>;
  if (!token) return <Navigate to="/login" />;
  return <>{children}</>;
}

function RoleRoute({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen flex items-center justify-center text-gray-400">Loading...</div>;
  if (!user || !roles.includes(user.role)) return <Navigate to={`/${user?.role || 'login'}`} />;
  return <>{children}</>;
}

function DefaultRedirect() {
  const { user } = useAuth();
  const role = user?.role || 'student';
  const defaults: Record<string, string> = {
    teacher: '/teacher/dashboard',
    student: '/student/dashboard',
    parent: '/parent',
    admin: '/admin/users',
  };
  return <Navigate to={defaults[role] || '/login'} />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        {/* Teacher routes */}
        <Route path="/teacher" element={<RoleRoute roles={['teacher']}><Navigate to="/teacher/dashboard" /></RoleRoute>} />
        <Route path="/teacher/dashboard" element={<RoleRoute roles={['teacher']}><TeacherDashboard /></RoleRoute>} />
        <Route path="/teacher/upload" element={<RoleRoute roles={['teacher']}><ContentUpload /></RoleRoute>} />
        <Route path="/teacher/lessons" element={<RoleRoute roles={['teacher']}><LessonPlanner /></RoleRoute>} />
        <Route path="/teacher/question-paper" element={<RoleRoute roles={['teacher']}><QuestionPaper /></RoleRoute>} />
        <Route path="/teacher/papers" element={<RoleRoute roles={['teacher']}><TeacherPapers /></RoleRoute>} />
        <Route path="/teacher/assign" element={<RoleRoute roles={['teacher']}><AssignExam /></RoleRoute>} />

        {/* Student routes */}
        <Route path="/student" element={<RoleRoute roles={['student']}><Navigate to="/student/dashboard" /></RoleRoute>} />
        <Route path="/student/dashboard" element={<RoleRoute roles={['student']}><StudentDashboard /></RoleRoute>} />
        <Route path="/student/assignments" element={<RoleRoute roles={['student']}><StudentAssignments /></RoleRoute>} />
        <Route path="/student/exam/:assignmentId" element={<RoleRoute roles={['student']}><ExamPortal /></RoleRoute>} />

        {/* Parent routes */}
        <Route path="/parent" element={<RoleRoute roles={['parent']}><ParentHub /></RoleRoute>} />

        {/* Admin routes */}
        <Route path="/admin" element={<RoleRoute roles={['admin']}><Navigate to="/admin/users" /></RoleRoute>} />
        <Route path="/admin/users" element={<RoleRoute roles={['admin']}><AdminUsers /></RoleRoute>} />
        <Route path="/admin/classes" element={<RoleRoute roles={['admin']}><AdminClasses /></RoleRoute>} />

        <Route path="/" element={<DefaultRedirect />} />
      </Route>
    </Routes>
  );
}
