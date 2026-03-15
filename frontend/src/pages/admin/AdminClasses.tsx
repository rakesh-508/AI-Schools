import { useState } from 'react';
import { useAdminClasses } from '../../api/hooks';
import { clsx } from 'clsx';
import { School, Users, BookOpen, ClipboardList, ChevronDown, ChevronUp, GraduationCap } from 'lucide-react';
import type { ClassOverview } from '../../types';

export default function AdminClasses() {
  const { data: classes, isLoading } = useAdminClasses();
  const [expanded, setExpanded] = useState<string | null>(null);

  const toggle = (id: string) => setExpanded(prev => prev === id ? null : id);

  if (isLoading) {
    return <div className="text-center text-gray-400 py-16">Loading classes...</div>;
  }

  const total = classes?.length || 0;
  const totalStudents = classes?.reduce((s, c) => s + c.student_count, 0) || 0;
  const totalTeachers = new Set(classes?.flatMap(c => c.teachers.map(t => t.id)) || []).size;

  return (
    <div>
      <div className="mb-6">
        <h1 className="page-title">Classes</h1>
        <p className="page-subtitle">Overview of all classes, students, and teachers</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="card-flat p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 flex items-center justify-center">
            <School className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-gray-800">{total}</div>
            <div className="text-xs text-gray-500">Total Classes</div>
          </div>
        </div>
        <div className="card-flat p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-gray-800">{totalStudents}</div>
            <div className="text-xs text-gray-500">Total Students</div>
          </div>
        </div>
        <div className="card-flat p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
            <BookOpen className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <div className="text-2xl font-bold text-gray-800">{totalTeachers}</div>
            <div className="text-xs text-gray-500">Total Teachers</div>
          </div>
        </div>
      </div>

      {/* Class cards */}
      {!classes?.length ? (
        <div className="card-flat p-12 text-center">
          <School className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400 text-sm">No classes found. Create students and assign them grades/sections to see classes here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {classes.map((cls) => (
            <ClassCard key={cls.class_id} cls={cls} expanded={expanded === cls.class_id} onToggle={() => toggle(cls.class_id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function ClassCard({ cls, expanded, onToggle }: { cls: ClassOverview; expanded: boolean; onToggle: () => void }) {
  return (
    <div className="card-flat overflow-hidden">
      {/* Header — always visible */}
      <button onClick={onToggle} className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50/60 transition-colors text-left">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-500 flex items-center justify-center shadow-sm">
            <span className="text-white font-bold text-lg">{cls.class_id}</span>
          </div>
          <div>
            <div className="font-semibold text-gray-800">Class {cls.class_id}</div>
            <div className="text-xs text-gray-400">Grade {cls.grade} · Section {cls.section}</div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <Stat icon={Users} label="Students" value={cls.student_count} color="emerald" />
          <Stat icon={BookOpen} label="Teachers" value={cls.teacher_count} color="blue" />
          <Stat icon={ClipboardList} label="Exams" value={cls.assignment_count} color="amber" />
          {expanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
        </div>
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4 bg-gray-50/40">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Teachers */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Teachers ({cls.teachers.length})
              </h4>
              {cls.teachers.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No teachers assigned</p>
              ) : (
                <div className="space-y-2">
                  {cls.teachers.map((t) => (
                    <div key={t.id} className="flex items-center gap-3 bg-white rounded-lg px-3 py-2 border border-gray-100">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xs font-bold">
                        {t.full_name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-700 truncate">{t.full_name}</div>
                        <div className="text-xs text-gray-400 truncate">{t.email}</div>
                      </div>
                      <span className="text-xs bg-blue-50/60 text-blue-500 px-2 py-0.5 rounded-full">{t.subject}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Students */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" /> Students ({cls.students.length})
              </h4>
              {cls.students.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No students enrolled</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {cls.students.map((s) => (
                    <div key={s.id} className="flex items-center gap-3 bg-white rounded-lg px-3 py-2 border border-gray-100">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 text-xs font-bold">
                        {s.full_name.charAt(0)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-gray-700 truncate">{s.full_name}</div>
                        <div className="text-xs text-gray-400 truncate">{s.email}</div>
                      </div>
                      <span className={clsx('text-xs px-2 py-0.5 rounded-full',
                        s.is_active ? 'bg-green-50/60 text-green-500' : 'bg-red-50/60 text-red-500'
                      )}>
                        {s.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value, color }: { icon: typeof Users; label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    emerald: 'text-emerald-600',
    blue: 'text-blue-600',
    amber: 'text-amber-600',
  };
  return (
    <div className="hidden sm:flex items-center gap-1.5 text-sm">
      <Icon className={clsx('w-4 h-4', colors[color] || 'text-gray-500')} />
      <span className="font-semibold text-gray-700">{value}</span>
      <span className="text-gray-400 text-xs">{label}</span>
    </div>
  );
}
