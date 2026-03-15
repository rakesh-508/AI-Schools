import { useState } from 'react';
import { useParentBrief } from '../../api/hooks';
import { ClipboardList, Trophy, BookOpen, Users, Check } from 'lucide-react';

export default function ParentHub() {
  const [studentId, setStudentId] = useState('');
  const { data: brief } = useParentBrief(studentId);

  return (
    <div>
      <h1 className="page-title">Parent Hub</h1>
      <p className="page-subtitle mb-6">Stay connected with your child's learning journey</p>

      <div className="mb-6">
        <input
          className="input max-w-md"
          placeholder="Enter student ID to view daily brief"
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
        />
      </div>

      {brief && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Daily Summary */}
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><ClipboardList className="w-4 h-4" /> Daily Smart Brief</h2>
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl p-5 border-l-4 border-indigo-400">
              <div className="text-sm font-medium text-blue-900">Today's summary for {brief.student_name}</div>
              <p className="text-sm text-blue-800 mt-2">{brief.summary}</p>
            </div>
            <div className={`mt-3 text-sm font-medium ${
              brief.overall_mood.includes('Great') ? 'text-green-600'
              : brief.overall_mood.includes('Good') ? 'text-blue-600'
              : 'text-amber-600'
            }`}>
              {brief.overall_mood}
            </div>
          </div>

          {/* Achievements */}
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><Trophy className="w-4 h-4" /> Today&apos;s Achievements</h2>
            <div className="space-y-2">
              {brief.achievements.map((a, i) => (
                <div key={i} className="flex items-center gap-2 text-sm text-gray-700">
                  <span className="text-emerald-500 font-bold"><Check className="w-4 h-4" /></span> {a}
                </div>
              ))}
              {!brief.achievements.length && <p className="text-sm text-gray-400 italic">No new achievements today</p>}
            </div>
          </div>

          {/* Struggles */}
          {brief.struggles.length > 0 && (
            <div className="card p-6">
              <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><BookOpen className="w-4 h-4" /> Areas to Practice</h2>
              <div className="space-y-3">
                {brief.struggles.map((s, i) => (
                  <div key={i} className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-xl p-4 border-l-4 border-amber-400">
                    <div className="text-sm font-medium text-amber-900">{s.topic}</div>
                    <div className="text-xs text-amber-700 mt-1">{s.suggestion}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action for Parent */}
          <div className="card p-6">
            <h2 className="text-sm font-medium mb-3 inline-flex items-center gap-1.5"><Users className="w-4 h-4" /> What You Can Do Tonight</h2>
            <div className="bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl p-5 border-l-4 border-emerald-400">
              <p className="text-sm text-green-800">{brief.action_for_parent}</p>
            </div>
          </div>
        </div>
      )}

      {!brief && !studentId && (
        <div className="text-center text-gray-400 py-12">
          <div className="mb-4 animate-bounce"><Users className="w-12 h-12 mx-auto text-gray-300" /></div>
          <p>Enter your child's student ID to view their daily brief</p>
        </div>
      )}
    </div>
  );
}
