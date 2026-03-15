import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';
import {
  BarChart3, Upload, Brain, FileText, ClipboardList, School,
  Target, BookOpen, Users, GraduationCap, Menu, X, LogOut, ChevronRight,
} from 'lucide-react';

const teacherNav = [
  { path: '/teacher/dashboard', label: 'Dashboard', icon: BarChart3 },
  { path: '/teacher/upload', label: 'Upload Content', icon: Upload },
  { path: '/teacher/lessons', label: 'Lesson Planner', icon: Brain },
  { path: '/teacher/question-paper', label: 'Question Paper', icon: FileText },
  { path: '/teacher/papers', label: 'My Papers', icon: ClipboardList },
  { path: '/teacher/assign', label: 'Assign Exam', icon: School },
];

const studentNav = [
  { path: '/student/dashboard', label: 'My Learning', icon: Target },
  { path: '/student/assignments', label: 'My Exams', icon: BookOpen },
];

const parentNav = [
  { path: '/parent', label: 'Parent Hub', icon: Users },
];

const adminNav = [
  { path: '/admin/users', label: 'Manage Users', icon: Users },
  { path: '/admin/classes', label: 'Classes', icon: School },
];

function getNavForRole(role: string) {
  switch (role) {
    case 'teacher': return teacherNav;
    case 'student': return studentNav;
    case 'parent': return parentNav;
    case 'admin': return adminNav;
    default: return [];
  }
}

const roleColors: Record<string, string> = {
  teacher: 'from-indigo-600 to-blue-500',
  student: 'from-emerald-600 to-teal-500',
  parent: 'from-purple-600 to-violet-500',
  admin: 'from-rose-600 to-pink-500',
};

const roleBg: Record<string, string> = {
  teacher: 'bg-indigo-50 text-indigo-700',
  student: 'bg-emerald-50 text-emerald-700',
  parent: 'bg-purple-50 text-purple-700',
  admin: 'bg-rose-50 text-rose-700',
};

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = user?.role || 'student';
  const nav = getNavForRole(role);
  const gradient = roleColors[role] || roleColors.student;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <>
      {/* Brand */}
      <div className="px-5 pt-6 pb-5">
        <div className="flex items-center gap-3">
          <div className={clsx('w-10 h-10 rounded-xl bg-gradient-to-br flex items-center justify-center shadow-lg', gradient)}>
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-bold text-gray-900 text-lg leading-tight">AI School</div>
            <div className={clsx('badge mt-0.5', roleBg[role])}>
              {role.charAt(0).toUpperCase() + role.slice(1)}
            </div>
          </div>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 mt-2 space-y-1">
        {nav.map((item) => {
          const active = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={clsx(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group',
                active
                  ? 'bg-gradient-to-r from-indigo-50 to-blue-50 text-indigo-700 shadow-sm'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              )}
            >
              <Icon className={clsx('w-[18px] h-[18px] transition-colors', active ? 'text-indigo-600' : 'text-gray-400 group-hover:text-gray-600')} />
              <span>{item.label}</span>
              {active && <ChevronRight className="w-4 h-4 ml-auto text-indigo-400" />}
            </Link>
          );
        })}
      </nav>

      {/* User footer */}
      <div className="p-4 border-t border-gray-100 mt-auto">
        {user && (
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className={clsx('w-9 h-9 rounded-full bg-gradient-to-br flex items-center justify-center text-white text-sm font-bold', gradient)}>
              {user.full_name?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-gray-800 truncate">{user.full_name}</div>
              <div className="text-xs text-gray-400 truncate">{user.email}</div>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 lg:hidden backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Mobile sidebar */}
      <aside className={clsx(
        'fixed inset-y-0 left-0 w-72 bg-white border-r border-gray-100 z-50 flex flex-col transition-transform duration-300 lg:hidden shadow-2xl',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <button onClick={() => setSidebarOpen(false)} className="absolute top-4 right-4 p-1 rounded-lg hover:bg-gray-100 text-gray-400">
          <X className="w-5 h-5" />
        </button>
        <SidebarContent />
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-white border-r border-gray-100 flex-col z-30">
        <SidebarContent />
      </aside>

      {/* Main area */}
      <div className="lg:pl-64">
        {/* Top bar (mobile) */}
        <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-xl border-b border-gray-100 px-4 py-3 lg:px-8 lg:py-4 flex items-center justify-between">
          <button onClick={() => setSidebarOpen(true)} className="p-2 rounded-xl hover:bg-gray-100 lg:hidden text-gray-500">
            <Menu className="w-5 h-5" />
          </button>
          <div className="hidden lg:block">
            <h2 className="text-lg font-semibold text-gray-800">
              {nav.find(n => n.path === location.pathname)?.label || 'Dashboard'}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {user && (
              <span className="hidden sm:block text-sm text-gray-500">
                {user.full_name}
              </span>
            )}
            <div className={clsx('w-8 h-8 rounded-full bg-gradient-to-br flex items-center justify-center text-white text-xs font-bold lg:hidden', gradient)}>
              {user?.full_name?.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
