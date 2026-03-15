import { useState } from 'react';
import { useDashboard, useTeacherAssignments, useStudentSubmissionDetail, useGenerateInsights } from '../../api/hooks';
import { clsx } from 'clsx';
import { CheckCircle2, XCircle, AlertTriangle, Zap, UserCheck, UserX, Lightbulb } from 'lucide-react';
import Select from '../../components/Select';
import { useQueryClient } from '@tanstack/react-query';

export default function TeacherDashboard() {
  const { data: assignments } = useTeacherAssignments();
  const [selectedAssignment, setSelectedAssignment] = useState('');
  const { data: dashboard, isLoading: dashLoading } = useDashboard(selectedAssignment);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const { data: studentDetail, isLoading: detailLoading } = useStudentSubmissionDetail(selectedAssignment, selectedStudentId);
  const generateInsights = useGenerateInsights(selectedAssignment);
  const queryClient = useQueryClient();

  const statusColor = (s: string) =>
    s === 'Excellent' ? 'bg-green-50 text-green-700'
    : s === 'Good' ? 'bg-blue-50 text-blue-700'
    : s === 'Needs revision' ? 'bg-amber-50 text-amber-700'
    : 'bg-red-50 text-red-700';

  const barColor = (pct: number) =>
    pct >= 80 ? 'bg-green-500' : pct >= 60 ? 'bg-blue-500' : pct >= 40 ? 'bg-amber-500' : 'bg-red-500';

  // ── Student Detail Panel ──────────────────────────────
  if (selectedStudentId && studentDetail) {
    return (
      <div>
        <button
          onClick={() => setSelectedStudentId('')}
          className="btn-ghost text-sm text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 mb-4 flex items-center gap-1"
        >
          ← Back to Dashboard
        </button>

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold">{studentDetail.student_name}'s Submission</h1>
            <p className="text-sm text-gray-500">
              Score: {studentDetail.score}/{studentDetail.total_marks} ({studentDetail.percentage}%)
              {studentDetail.time_taken_min ? ` · ${studentDetail.time_taken_min} min` : ''}
              {studentDetail.submitted_at ? ` · ${new Date(studentDetail.submitted_at).toLocaleString()}` : ''}
            </p>
          </div>
          <div className={clsx(
            'text-lg font-bold px-4 py-2 rounded-xl',
            studentDetail.percentage >= 80 ? 'bg-green-50 text-green-700'
            : studentDetail.percentage >= 50 ? 'bg-blue-50 text-blue-700'
            : 'bg-red-50 text-red-700'
          )}>
            {studentDetail.percentage}%
          </div>
        </div>

        {studentDetail.overall_feedback && (
          <div className="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl p-4 mb-6 border border-indigo-100">
            <h3 className="text-sm font-medium text-indigo-900 mb-1">Overall AI Feedback</h3>
            <p className="text-sm text-indigo-800">{studentDetail.overall_feedback}</p>
          </div>
        )}

        <div className="space-y-4">
          {studentDetail.questions.map((q) => {
            const isCorrect = q.score === q.max_score;
            const isPartial = q.score > 0 && q.score < q.max_score;
            return (
              <div key={q.question_id} className={clsx(
                'bg-white rounded-xl border p-5',
                isCorrect ? 'border-green-200' : isPartial ? 'border-amber-200' : 'border-red-200'
              )}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded font-medium">Q{q.question_num}</span>
                    <span className="text-xs text-gray-400 uppercase">{q.question_type}</span>
                  </div>
                  <span className={clsx(
                    'text-sm font-bold px-2 py-0.5 rounded',
                    isCorrect ? 'bg-green-50 text-green-700' : isPartial ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
                  )}>
                    {q.score}/{q.max_score}
                  </span>
                </div>

                <p className="text-sm text-gray-800 mb-3 font-medium">{q.question_text}</p>

                {q.options && (
                  <div className="mb-3 space-y-1">
                    {q.options.map((opt, oi) => {
                      const isStudentChoice = q.student_answer === opt;
                      const isCorrectOption = q.correct_answer === opt;
                      return (
                        <div key={oi} className={clsx(
                          'text-xs px-3 py-1.5 rounded border',
                          isCorrectOption ? 'bg-green-50 border-green-300 text-green-800 font-medium'
                          : isStudentChoice && !isCorrectOption ? 'bg-red-50 border-red-300 text-red-800'
                          : 'border-gray-100 text-gray-600'
                        )}>
                          {isCorrectOption && <CheckCircle2 className="w-3 h-3 inline -mt-0.5 mr-0.5 text-green-500" />}{isStudentChoice && !isCorrectOption && <XCircle className="w-3 h-3 inline -mt-0.5 mr-0.5 text-red-500" />}{opt}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div className="bg-gray-50 rounded-xl p-3">
                    <div className="text-xs text-gray-500 mb-1 font-medium">Student's Answer</div>
                    <div className={clsx(
                      'text-sm',
                      isCorrect ? 'text-green-700' : 'text-red-700'
                    )}>
                      {q.student_answer || '(not answered)'}
                    </div>
                  </div>
                  <div className="bg-green-50 rounded-xl p-3">
                    <div className="text-xs text-green-600 mb-1 font-medium">Correct Answer</div>
                    <div className="text-sm text-green-800">{q.correct_answer}</div>
                  </div>
                </div>

                {q.feedback && (
                  <div className="mt-3 bg-indigo-50 rounded-xl p-3">
                    <div className="text-xs text-indigo-600 mb-1 font-medium">AI Feedback</div>
                    <p className="text-sm text-indigo-800">{q.feedback}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Loading student detail
  if (selectedStudentId && detailLoading) {
    return (
      <div>
        <button
          onClick={() => setSelectedStudentId('')}
          className="btn-ghost text-sm text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 mb-4 flex items-center gap-1"
        >
          ← Back to Dashboard
        </button>
        <div className="text-center text-gray-400 py-12">Loading student submission...</div>
      </div>
    );
  }

  // ── Main Dashboard ────────────────────────────────────
  return (
    <div>
      <h1 className="page-title">Live Dashboard</h1>
      <p className="page-subtitle mb-6">Real-time results and AI insights after evaluation</p>

      {/* Assignment Selector */}
      <div className="mb-6">
        <Select
          className="w-full max-w-md"
          value={selectedAssignment}
          onChange={(v) => { setSelectedAssignment(v); setSelectedStudentId(''); }}
          placeholder="Select an assignment to view results..."
          options={assignments?.map((a) => ({
            value: a.id,
            label: `${a.title} — Classes ${a.class_ids.join(', ')} — ${new Date(a.created_at).toLocaleDateString()}`,
          })) || []}
        />
      </div>

      {dashLoading && selectedAssignment && (
        <div className="text-center text-gray-400 py-12">Loading dashboard...</div>
      )}

      {dashboard && (
        <>
          {/* Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            {[
              { label: 'Class Average', value: `${dashboard.metrics.class_average}%`, sub: '' },
              { label: 'Submitted', value: `${dashboard.metrics.total_submitted}/${dashboard.metrics.total_students}`, sub: `${dashboard.metrics.pending} pending` },
              { label: 'Top Score', value: `${dashboard.metrics.top_score}%`, sub: dashboard.metrics.top_scorer_name },
              { label: 'Need Help', value: `${dashboard.metrics.need_help_count}`, sub: 'Below 50%' },
              { label: 'Avg Time', value: `${dashboard.metrics.avg_time_min} min`, sub: '' },
              { label: 'AI Graded', value: `${dashboard.metrics.ai_graded_pct}%`, sub: 'Zero manual work' },
            ].map((m) => (
              <div key={m.label} className="card p-4">
                <div className="text-xs text-gray-500 uppercase tracking-wide">{m.label}</div>
                <div className="text-3xl font-bold mt-1 bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">{m.value}</div>
                {m.sub && <div className="text-xs text-gray-400 mt-0.5">{m.sub}</div>}
              </div>
            ))}
          </div>

          {/* AI Insights */}
          {dashboard.ai_insights.length > 0 ? (
            <div className="bg-gradient-to-br from-indigo-50 via-blue-50 to-purple-50 rounded-2xl p-6 mb-6 border border-indigo-100/80 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center">
                  <Lightbulb className="w-4 h-4 text-indigo-600" />
                </div>
                <h3 className="text-sm font-semibold text-indigo-900">AI Insights</h3>
                <button
                  onClick={() => generateInsights.mutate(undefined, { onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dashboard', selectedAssignment] }) })}
                  disabled={generateInsights.isPending}
                  className="ml-auto text-xs text-indigo-600 hover:text-indigo-800 border border-indigo-200 hover:border-indigo-300 rounded-lg px-3 py-1.5 transition-colors disabled:opacity-50"
                >
                  {generateInsights.isPending ? 'Regenerating...' : '↻ Regenerate'}
                </button>
              </div>
              <div className="space-y-2">
                {dashboard.ai_insights.map((insight, i) => (
                  <div key={i} className="flex items-start gap-2.5 bg-white/60 rounded-xl px-4 py-3 border border-indigo-100/50">
                    <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">{i + 1}</span>
                    <p className="text-sm text-gray-700 leading-relaxed">{insight}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-br from-indigo-50 via-blue-50 to-purple-50 rounded-2xl p-8 mb-6 border border-indigo-100/80 text-center">
              <Lightbulb className="w-8 h-8 text-indigo-300 mx-auto mb-3" />
              <p className="text-sm text-gray-600 mb-4">Click the button below to generate AI-powered insights for this test.</p>
              <button
                onClick={() => generateInsights.mutate(undefined, { onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dashboard', selectedAssignment] }) })}
                disabled={generateInsights.isPending}
                className="inline-flex items-center gap-2 bg-indigo-600 text-white text-sm font-medium px-5 py-2.5 rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50"
              >
                <Lightbulb className="w-4 h-4" />
                {generateInsights.isPending ? 'Generating Insights...' : 'Generate AI Insights'}
              </button>
            </div>
          )}

          {/* Submitted Students & Not Submitted */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Submitted */}
            <div className="card p-6">
              <div className="flex items-center gap-2 mb-3">
                <UserCheck className="w-4 h-4 text-green-600" />
                <h3 className="text-sm font-semibold text-gray-700">Submitted ({dashboard.student_scores.length})</h3>
                <span className="text-xs text-gray-400 font-normal ml-auto">click to view answers</span>
              </div>
              <div className="space-y-2">
                {dashboard.student_scores.map((s) => (
                  <div
                    key={s.student_id}
                    onClick={() => setSelectedStudentId(s.student_id)}
                    className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50 rounded-lg px-2 -mx-2 transition-colors"
                  >
                    <div className={clsx(
                      'w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium',
                      s.percentage >= 80 ? 'bg-green-100 text-green-700'
                      : s.percentage >= 60 ? 'bg-blue-100 text-blue-700'
                      : s.percentage >= 40 ? 'bg-amber-100 text-amber-700'
                      : 'bg-red-100 text-red-700'
                    )}>{s.initials}</div>
                    <span className="text-sm font-medium w-28">{s.student_name}</span>
                    <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div className={clsx('h-full rounded-full', barColor(s.percentage))} style={{ width: `${s.percentage}%` }} />
                    </div>
                    <span className="text-sm font-medium w-16 text-right">{s.score}/{s.total_marks}</span>
                    <span className={clsx('text-xs px-2 py-0.5 rounded-full', statusColor(s.status))}>{s.status}</span>
                    <span className="text-gray-400 text-sm">→</span>
                  </div>
                ))}
                {!dashboard.student_scores.length && (
                  <div className="text-center text-gray-400 py-4 text-sm">No submissions yet</div>
                )}
              </div>
            </div>

            {/* Not Submitted */}
            <div className="card p-6">
              <div className="flex items-center gap-2 mb-3">
                <UserX className="w-4 h-4 text-red-500" />
                <h3 className="text-sm font-semibold text-gray-700">Not Submitted ({dashboard.not_submitted_students?.length || 0})</h3>
              </div>
              {dashboard.not_submitted_students && dashboard.not_submitted_students.length > 0 ? (
                <div className="space-y-2">
                  {dashboard.not_submitted_students.map((s) => (
                    <div
                      key={s.student_id}
                      className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0 px-2 -mx-2"
                    >
                      <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center text-xs font-medium">
                        {s.initials}
                      </div>
                      <span className="text-sm font-medium text-gray-700">{s.student_name}</span>
                      <span className="text-xs text-gray-400 ml-auto">{s.class_id}</span>
                      <span className="text-xs bg-red-50 text-red-600 px-2 py-0.5 rounded-full">Pending</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">All students have submitted!</p>
                </div>
              )}
            </div>
          </div>

          {/* Question Analysis */}
          <div className="card p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Question-wise Analysis</h3>
            <div className="space-y-2">
              {dashboard.question_analysis.map((qa) => (
                <div key={qa.question_id} className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 w-8">Q{qa.question_num}</span>
                  <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div className={clsx('h-full rounded-full', barColor(qa.correct_pct))} style={{ width: `${qa.correct_pct}%` }} />
                  </div>
                  <span className="text-xs text-gray-500 w-12">{qa.correct_pct}%</span>
                  <span className={clsx('text-xs', qa.status === 'needs_reteaching' ? 'text-red-600' : qa.status === 'needs_practice' ? 'text-amber-600' : 'text-green-600')}>
                    {qa.status === 'needs_reteaching' ? <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> : qa.status === 'needs_practice' ? <Zap className="w-3.5 h-3.5 text-amber-500" /> : <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />}
                  </span>
                </div>
              ))}
            </div>

            {dashboard.reteach_recommendations.length > 0 && (
              <div className="mt-4 pt-3 border-t border-gray-100">
                <h4 className="text-xs font-medium text-indigo-700 mb-2">Reteach Recommendations</h4>
                {dashboard.reteach_recommendations.map((r, i) => (
                  <div key={i} className="text-xs text-gray-600 mb-1">
                    <strong>{r.topic}:</strong> {r.suggested_activity} ({r.time_needed_min} min)
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
