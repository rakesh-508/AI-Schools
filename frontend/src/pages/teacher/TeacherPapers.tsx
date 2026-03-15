import { useState } from 'react';
import { useTeacherPapers, useUpdatePaper, useDeletePaper, useVerifyPaper, usePublishPaper, useUpdateQuestion } from '../../api/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { clsx } from 'clsx';
import type { QuestionPaper, Question } from '../../types';
import { Pencil, Trash2, ShieldCheck, Send, RefreshCw, Save, Check } from 'lucide-react';
import { useToast } from '../../components/Toast';
import Select from '../../components/Select';

export default function TeacherPapers() {
  const { data: papers, isLoading } = useTeacherPapers();
  const updatePaper = useUpdatePaper();
  const deletePaper = useDeletePaper();
  const verifyPaper = useVerifyPaper();
  const publishPaper = usePublishPaper();
  const updateQuestion = useUpdateQuestion();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editQuestions, setEditQuestions] = useState<Question[]>([]);
  const [editTitle, setEditTitle] = useState('');
  const [editMarks, setEditMarks] = useState(0);
  const [editTimeLimit, setEditTimeLimit] = useState(0);
  const [editingQIdx, setEditingQIdx] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Toast notifications replace inline messages

  const statusBadge = (status: string) => {
    switch (status) {
      case 'published': return 'bg-green-50 text-green-700';
      case 'verified': return 'bg-blue-50 text-blue-700';
      case 'assigned': return 'bg-purple-50 text-purple-700';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  const difficultyColor = (d: string) =>
    d === 'easy' ? 'bg-green-50 text-green-700' : d === 'medium' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700';

  const startEdit = (paper: QuestionPaper) => {
    setEditing(paper.id);
    setEditQuestions(paper.questions.map(q => ({ ...q })));
    setEditTitle(paper.title);
    setEditMarks(paper.total_marks);
    setEditTimeLimit(paper.time_limit_min);
    setEditingQIdx(null);
    setExpanded(paper.id);
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditQuestions([]);
    setEditTitle('');
    setEditingQIdx(null);
  };

  const removeQuestion = (qId: string) => {
    setEditQuestions(prev => prev.filter(q => q.id !== qId));
    setEditingQIdx(null);
  };

  const updateQ = (idx: number, field: keyof Question, value: unknown) => {
    setEditQuestions(prev => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q));
  };

  const saveEdit = async (paperId: string) => {
    if (editQuestions.length === 0) return;
    setSaving(true);
    try {
      // Save individual question edits first
      for (const q of editQuestions) {
        const orig = papers?.find(p => p.id === paperId)?.questions.find(oq => oq.id === q.id);
        if (!orig) continue;
        const changes: Record<string, unknown> = {};
        if (q.text !== orig.text) changes.text = q.text;
        if (q.correct_answer !== orig.correct_answer) changes.correct_answer = q.correct_answer;
        if (q.marks !== orig.marks) changes.marks = q.marks;
        if (q.difficulty !== orig.difficulty) changes.difficulty = q.difficulty;
        if (q.type !== orig.type) changes.type = q.type;
        if (q.explanation !== orig.explanation) changes.explanation = q.explanation;
        if (JSON.stringify(q.options) !== JSON.stringify(orig.options)) changes.options = q.options;
        if (Object.keys(changes).length > 0) {
          await updateQuestion.mutateAsync({ questionId: q.id, data: changes });
        }
      }
      // Update paper metadata
      await updatePaper.mutateAsync({
        paperId,
        data: {
          title: editTitle,
          total_marks: editMarks,
          time_limit_min: editTimeLimit,
          question_ids: editQuestions.map(q => q.id),
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['teacher-papers'] });
      setEditing(null);
      setEditingQIdx(null);
      toast('Paper & questions updated! Re-verify before publishing.');
    } catch {
      toast('Failed to save changes', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (paperId: string) => {
    try {
      await deletePaper.mutateAsync(paperId);
      await queryClient.invalidateQueries({ queryKey: ['teacher-papers'] });
      toast('Paper deleted successfully!');
      setDeleteConfirm(null);
      setExpanded(null);
    } catch {
      toast('Failed to delete paper', 'error');
      setDeleteConfirm(null);
    }
  };

  const handleVerify = async (paperId: string) => {
    try {
      await verifyPaper.mutateAsync(paperId);
      await queryClient.invalidateQueries({ queryKey: ['teacher-papers'] });
      toast('Verification complete!');
    } catch {
      toast('Verification failed — try again', 'error');
    }
  };

  const handlePublish = async (paperId: string) => {
    try {
      await publishPaper.mutateAsync(paperId);
      await queryClient.invalidateQueries({ queryKey: ['teacher-papers'] });
      toast('Paper published successfully!');
    } catch {
      toast('Failed to publish paper', 'error');
    }
  };

  if (isLoading) return <div className="text-center text-gray-400 py-12">Loading papers...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">My Question Papers</h1>
          <p className="page-subtitle">Manage, edit, and publish your question papers</p>
        </div>
        <a href="/teacher/question-paper"
          className="btn-primary inline-flex items-center gap-1">
          + Create New Paper
        </a>
      </div>

      {!papers?.length ? (
        <div className="text-center text-gray-400 py-16 card-flat">
          <p className="text-lg mb-1">No papers yet</p>
          <p className="text-sm">Create your first paper from the Question Paper page</p>
        </div>
      ) : (
        <div className="space-y-4">
          {papers.map((paper: QuestionPaper) => {
            const isEditing = editing === paper.id;
            const isExpanded = expanded === paper.id;
            const canEdit = paper.status !== 'assigned';
            const canDelete = paper.status !== 'assigned';

            return (
            <div key={paper.id} className="card-flat overflow-hidden">
              <div
                className="p-5 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => { if (!isEditing) setExpanded(isExpanded ? null : paper.id); }}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-gray-900">{paper.title}</h3>
                    <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                      <span>{paper.subject}</span>
                      <span>·</span>
                      <span>Grade {paper.grade}</span>
                      <span>·</span>
                      <span>{paper.total_marks} marks</span>
                      <span>·</span>
                      <span>{paper.time_limit_min} min</span>
                      <span>·</span>
                      <span>{paper.questions.length} questions</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={clsx('text-xs px-2.5 py-1 rounded-full font-medium', statusBadge(paper.status))}>
                      {paper.status}
                    </span>
                    <span className="text-xs text-gray-400">{new Date(paper.created_at).toLocaleDateString()}</span>
                    <span className="text-gray-400">{isExpanded ? '▲' : '▼'}</span>
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div className="border-t border-gray-100 px-5 py-4">
                  {/* Action bar */}
                  <div className="flex items-center gap-2 mb-4 flex-wrap">
                    {canEdit && !isEditing && (
                      <button onClick={(e) => { e.stopPropagation(); startEdit(paper); }}
                        className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-xl border border-indigo-200 hover:bg-indigo-100 font-medium transition-colors inline-flex items-center gap-1">
                        <Pencil className="w-3 h-3" /> Edit Paper
                      </button>
                    )}
                    {paper.status === 'draft' && !isEditing && (
                      <button onClick={(e) => { e.stopPropagation(); handleVerify(paper.id); }}
                        disabled={verifyPaper.isPending}
                        className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-xl border border-indigo-200 hover:bg-indigo-100 font-medium disabled:opacity-50 transition-colors inline-flex items-center gap-1">
                        {verifyPaper.isPending ? <><ShieldCheck className="w-3 h-3 animate-pulse" /> Verifying...</> : <><ShieldCheck className="w-3 h-3" /> AI Verify</>}
                      </button>
                    )}
                    {paper.status === 'verified' && !isEditing && (
                      <button onClick={(e) => { e.stopPropagation(); handlePublish(paper.id); }}
                        disabled={publishPaper.isPending}
                        className="text-xs bg-emerald-50 text-emerald-700 px-3 py-1.5 rounded-xl border border-emerald-200 hover:bg-emerald-100 font-medium disabled:opacity-50 transition-colors inline-flex items-center gap-1">
                        <Send className="w-3 h-3" /> Publish
                      </button>
                    )}
                    {(paper.status === 'verified' || paper.status === 'published') && !isEditing && (
                      <button onClick={(e) => { e.stopPropagation(); handleVerify(paper.id); }}
                        disabled={verifyPaper.isPending}
                        className="text-xs text-indigo-600 px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-indigo-50 transition-colors inline-flex items-center gap-1">
                        <RefreshCw className="w-3 h-3" /> Re-verify
                      </button>
                    )}
                    {canDelete && !isEditing && (
                      deleteConfirm === paper.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-red-600">Delete this paper?</span>
                          <button onClick={(e) => { e.stopPropagation(); handleDelete(paper.id); }}
                            className="text-xs bg-gradient-to-r from-red-600 to-red-500 text-white px-3 py-1 rounded-xl hover:from-red-700 hover:to-red-600 font-medium transition-all">
                            Yes, Delete
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); setDeleteConfirm(null); }}
                            className="text-xs text-gray-500 px-2 py-1 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button onClick={(e) => { e.stopPropagation(); setDeleteConfirm(paper.id); }}
                          className="text-xs text-red-600 px-3 py-1.5 rounded-xl border border-red-200 hover:bg-red-50 transition-colors inline-flex items-center gap-1">
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      )
                    )}
                  </div>

                  {/* Edit mode: paper settings */}
                  {isEditing && (
                    <div className="grid grid-cols-3 gap-3 mb-4">
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">Title</label>
                        <input className="input"
                          value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">Total Marks</label>
                        <input type="number" min={1} className="input"
                          value={editMarks} onChange={(e) => setEditMarks(Math.max(1, +e.target.value))} />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">Time Limit (min)</label>
                        <input type="number" min={1} className="input"
                          value={editTimeLimit} onChange={(e) => setEditTimeLimit(Math.max(1, +e.target.value))} />
                      </div>
                    </div>
                  )}

                  {/* Verification summary */}
                  {paper.verification_summary && !isEditing && (
                    <div className="mb-4 p-4 bg-gradient-to-r from-indigo-50 to-blue-50 rounded-xl border border-indigo-100">
                      <div className="text-xs font-medium text-blue-700 mb-1">Verification Summary</div>
                      <div className="flex flex-wrap gap-3 text-sm text-blue-800">
                        <span>{paper.verification_summary.verified_correct} correct</span>
                        <span>{paper.verification_summary.flagged} flagged</span>
                        <span>{paper.verification_summary.topic_coverage_pct}% coverage</span>
                        <span>{paper.verification_summary.marks_balance}</span>
                        {paper.verification_summary.overall_quality && (
                          <span className={clsx('font-medium', paper.verification_summary.overall_quality === 'Ready' ? 'text-green-700' : 'text-amber-700')}>
                            {paper.verification_summary.overall_quality === 'Ready' ? 'Ready' : 'Needs Review'}
                          </span>
                        )}
                      </div>
                      {paper.verification_summary.flags?.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {paper.verification_summary.flags.map((f, i) => (
                            <div key={i} className={clsx('text-xs p-2 rounded',
                              f.severity === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
                            )}>
                              <strong>Q{(f.question_index ?? 0) + 1}:</strong> {f.issue} — {f.suggestion}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Questions list */}
                  <div className="space-y-3">
                    {(isEditing ? editQuestions : paper.questions).map((q, i) => (
                      <div key={q.id} className="border border-gray-100 rounded-xl p-4 hover:border-indigo-100 transition-all">
                        {isEditing && editingQIdx === i ? (
                          /* Inline edit mode for this question */
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-xs text-gray-400 font-medium">Q{i + 1}</span>
                              <Select size="sm" value={q.type}
                                onChange={(v) => updateQ(i, 'type', v)}
                                options={[
                                  { value: 'mcq', label: 'MCQ' },
                                  { value: 'short_answer', label: 'Short Answer' },
                                  { value: 'long_answer', label: 'Long Answer' },
                                  { value: 'true_false', label: 'True/False' },
                                  { value: 'fill_blank', label: 'Fill in Blank' },
                                ]}
                              />
                              <Select size="sm" value={q.difficulty}
                                onChange={(v) => updateQ(i, 'difficulty', v)}
                                options={[
                                  { value: 'easy', label: 'Easy' },
                                  { value: 'medium', label: 'Medium' },
                                  { value: 'hard', label: 'Hard' },
                                ]}
                              />
                              <input type="number" min={1} className="input-sm w-16"
                                value={q.marks} onChange={(e) => updateQ(i, 'marks', Math.max(1, +e.target.value))} />
                              <span className="text-xs text-gray-400">marks</span>
                            </div>
                            <textarea className="input min-h-[50px]"
                              value={q.text} onChange={(e) => updateQ(i, 'text', e.target.value)} placeholder="Question text..." />
                            {q.options && (
                              <div className="space-y-1">
                                <label className="text-xs text-gray-500">Options</label>
                                {q.options.map((opt, j) => (
                                  <input key={j} className="input py-1.5"
                                    value={opt}
                                    onChange={(e) => {
                                      const newOpts = [...(q.options || [])];
                                      newOpts[j] = e.target.value;
                                      updateQ(i, 'options', newOpts);
                                    }} />
                                ))}
                                <button onClick={() => updateQ(i, 'options', [...(q.options || []), ''])}
                                  className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">+ Add option</button>
                              </div>
                            )}
                            {!q.options && (q.type === 'mcq' || q.type === 'true_false') && (
                              <button onClick={() => updateQ(i, 'options', q.type === 'true_false' ? ['True', 'False'] : ['', '', '', ''])}
                                className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">+ Add options</button>
                            )}
                            <div>
                              <label className="text-xs text-gray-500">Correct Answer</label>
                              <input className="input py-1.5 mt-1"
                                value={q.correct_answer} onChange={(e) => updateQ(i, 'correct_answer', e.target.value)} />
                            </div>
                            <div className="flex gap-2">
                              <button onClick={() => setEditingQIdx(null)}
                                className="btn-primary !text-xs !px-3 !py-1.5"><><Check className="w-3 h-3" /> Done</></button>
                              <button onClick={() => removeQuestion(q.id)}
                                className="text-xs text-red-600 px-3 py-1.5 rounded-xl border border-red-200 hover:bg-red-50 transition-colors inline-flex items-center gap-1"><Trash2 className="w-3 h-3" /> Remove</button>
                            </div>
                          </div>
                        ) : (
                          /* View mode */
                          <div className={isEditing ? 'cursor-pointer' : ''} onClick={() => isEditing && setEditingQIdx(i)}>
                            <div className="flex items-start justify-between mb-1">
                              <span className="text-sm font-medium text-gray-800">Q{i + 1}. {q.text}</span>
                              <div className="flex gap-2 text-xs shrink-0 ml-2 items-center">
                                <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{q.type}</span>
                                <span className={clsx('px-1.5 py-0.5 rounded', difficultyColor(q.difficulty))}>{q.difficulty}</span>
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">{q.marks}m</span>
                                {isEditing && <Pencil className="w-3 h-3 text-indigo-400" />}
                              </div>
                            </div>
                            {q.options && (
                              <div className="text-xs text-gray-500 mt-1 space-y-0.5">
                                {q.options.map((opt, oi) => (
                                  <div key={oi} className={opt === q.correct_answer ? 'text-green-700 font-medium' : ''}>
                                    {opt}
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="text-xs text-green-600 mt-1">Answer: {q.correct_answer}</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Edit mode bottom actions */}
                  {isEditing && (
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-100">
                      <span className="text-xs text-gray-500">{editQuestions.length} questions</span>
                      <div className="ml-auto flex gap-2">
                        <button onClick={cancelEdit}
                          className="btn-secondary !text-sm !px-3 !py-1.5">
                          Cancel
                        </button>
                        <button onClick={() => saveEdit(paper.id)}
                          disabled={saving || editQuestions.length === 0}
                          className="btn-primary text-sm">
                          {saving ? 'Saving...' : <><Save className="w-3.5 h-3.5" /> Save All Changes</>}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
