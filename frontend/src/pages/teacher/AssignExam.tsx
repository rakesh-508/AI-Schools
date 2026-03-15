import { useState } from 'react';
import { useTeacherAssignments, useCreateAssignment, useTeacherPapers, useUpdateAssignment, useDeleteAssignment, useClassStudents, useTeacherProfile } from '../../api/hooks';
import { useQueryClient } from '@tanstack/react-query';
import type { CreateAssignmentRequest } from '../../types';
import { clsx } from 'clsx';
import { useToast } from '../../components/Toast';
import { Save, School, Pencil, Trash2, Clock, Eye, Shuffle, RotateCcw, Ban } from 'lucide-react';
import Select from '../../components/Select';

export default function AssignExam() {
  const { data: assignments } = useTeacherAssignments();
  const { data: papers } = useTeacherPapers();
  const { data: teacherProfile } = useTeacherProfile();
  const { data: allStudents } = useClassStudents();
  const createAssignment = useCreateAssignment();
  const updateAssignment = useUpdateAssignment();
  const deleteAssignment = useDeleteAssignment();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Create form state
  const [title, setTitle] = useState('');
  const [paperId, setPaperId] = useState('');
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [deadline, setDeadline] = useState('');
  const [isTimed, setIsTimed] = useState(true);
  const [timeLimit, setTimeLimit] = useState(60);
  const [isGraded, setIsGraded] = useState(true);
  const [showAnswers, setShowAnswers] = useState(true);
  const [randomizeQ, setRandomizeQ] = useState(true);
  const [randomizeOpt, setRandomizeOpt] = useState(true);
  const [allowReattempt, setAllowReattempt] = useState(false);
  const [reattemptClassIds, setReattemptClassIds] = useState<string[]>([]);
  const [reattemptStudentIds, setReattemptStudentIds] = useState<string[]>([]);

  // Edit mode state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allClasses = teacherProfile?.classes?.length ? teacherProfile.classes : [];

  const toggleClass = (cls: string) => {
    setSelectedClasses(prev => prev.includes(cls) ? prev.filter(c => c !== cls) : [...prev, cls]);
  };
  const toggleReattemptClass = (cls: string) => {
    setReattemptClassIds(prev => prev.includes(cls) ? prev.filter(c => c !== cls) : [...prev, cls]);
  };
  const toggleReattemptStudent = (sid: string) => {
    setReattemptStudentIds(prev => prev.includes(sid) ? prev.filter(s => s !== sid) : [...prev, sid]);
  };

  // Students filtered by selected classes
  const studentsInClasses = (allStudents || []).filter(s => selectedClasses.includes(s.class_id));

  const resetForm = () => {
    setTitle(''); setPaperId(''); setSelectedClasses([]); setDeadline('');
    setIsTimed(true); setTimeLimit(60); setIsGraded(true); setShowAnswers(true);
    setRandomizeQ(true); setRandomizeOpt(true); setAllowReattempt(false);
    setReattemptClassIds([]); setReattemptStudentIds([]); setEditingId(null); setConfirmDeleteId(null);
  };

  const handleAssign = async () => {
    if (!paperId || !selectedClasses.length || !deadline || !title.trim()) return;
    const data: CreateAssignmentRequest = {
      title: title.trim(),
      paper_id: paperId,
      class_ids: selectedClasses,
      deadline: new Date(deadline).toISOString(),
      is_timed: isTimed,
      time_limit_min: timeLimit,
      is_graded: isGraded,
      show_answers_after: showAnswers,
      randomize_questions: randomizeQ,
      randomize_options: randomizeOpt,
      allow_reattempt: allowReattempt,
      reattempt_class_ids: reattemptClassIds,
      reattempt_student_ids: reattemptStudentIds,
    };
    try {
      await createAssignment.mutateAsync(data);
      await queryClient.invalidateQueries({ queryKey: ['teacher-assignments'] });
      toast('Assignment created successfully!');
      resetForm();
    } catch { toast('Failed to create assignment', 'error'); }
  };

  const startEdit = (a: typeof assignments extends (infer T)[] | undefined ? T : never) => {
    if (!a) return;
    setEditingId(a.id);
    setTitle(a.title);
    setSelectedClasses(a.class_ids);
    setDeadline(new Date(a.deadline).toISOString().slice(0, 16));
    setIsTimed(a.is_timed);
    setTimeLimit(a.time_limit_min);
    setIsGraded(a.is_graded);
    setShowAnswers(a.show_answers_after);
    setRandomizeQ(a.randomize_questions);
    setRandomizeOpt(a.randomize_options);
    setAllowReattempt(a.allow_reattempt);
    setReattemptClassIds(a.reattempt_class_ids || []);
    setReattemptStudentIds(a.reattempt_student_ids || []);
  };

  const handleUpdate = async () => {
    if (!editingId) return;
    try {
      await updateAssignment.mutateAsync({
        assignmentId: editingId,
        data: {
          title: title.trim() || undefined,
          class_ids: selectedClasses,
          deadline: deadline ? new Date(deadline).toISOString() : undefined,
          is_timed: isTimed,
          time_limit_min: timeLimit,
          is_graded: isGraded,
          show_answers_after: showAnswers,
          randomize_questions: randomizeQ,
          randomize_options: randomizeOpt,
          allow_reattempt: allowReattempt,
          reattempt_class_ids: reattemptClassIds,
          reattempt_student_ids: reattemptStudentIds,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['teacher-assignments'] });
      toast('Assignment updated successfully!');
      resetForm();
    } catch { toast('Failed to update assignment', 'error'); }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAssignment.mutateAsync(id);
      await queryClient.invalidateQueries({ queryKey: ['teacher-assignments'] });
      toast('Assignment deleted successfully!');
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
    } catch { toast('Failed to delete assignment', 'error'); }
  };

  const Toggle = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
    <div className="flex items-center justify-between py-2 border-t border-gray-100">
      <span className="text-sm text-gray-600">{label}</span>
      <button onClick={() => onChange(!checked)}
        className={clsx('w-9 h-5 rounded-full relative transition-all duration-200', checked ? 'bg-indigo-500 shadow-sm shadow-indigo-200' : 'bg-gray-300')}>
        <span className={clsx('absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-200', checked ? 'left-4.5' : 'left-0.5')} />
      </button>
    </div>
  );

  return (
    <div>
      <h1 className="page-title">{editingId ? 'Edit Assignment' : 'Assign to Classes'}</h1>
      <p className="page-subtitle mb-6">Full control over test settings, re-attempt rules per class/student</p>



      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ─── Config Panel ─── */}
        <div className="space-y-4">
          {/* Test Name */}
          <div className="card p-5">
            <h2 className="text-sm font-medium mb-3">Test Name</h2>
            <input className="input w-full"
              placeholder="e.g. Mid-Term Science Test — Grade 7"
              value={title} onChange={e => setTitle(e.target.value)} />
          </div>

          {/* Select Paper (only for create) */}
          {!editingId && (
            <div className="card p-5">
              <h2 className="text-sm font-medium mb-3">Select Question Paper</h2>
              <Select
                value={paperId}
                onChange={setPaperId}
                placeholder="Choose a paper..."
                options={papers?.filter(p => p.status === 'published' || p.status === 'verified' || p.status === 'assigned').map(p => ({
                  value: p.id,
                  label: `${p.title} — ${p.subject} Gr.${p.grade} (${p.total_marks}m, ${p.questions.length}Q) [${p.status}]`,
                })) || []}
              />
            </div>
          )}

          {/* Select Classes */}
          <div className="card p-5">
            <h2 className="text-sm font-medium mb-3">{editingId ? 'Assigned Classes (add/remove)' : 'Assign to Classes'}</h2>
            {allClasses.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {allClasses.map(cls => (
                  <button key={cls} onClick={() => toggleClass(cls)}
                    className={clsx('px-3 py-1.5 rounded-lg text-sm border transition-colors',
                      selectedClasses.includes(cls) ? 'bg-green-50 border-green-300 text-green-700' : 'border-gray-200 text-gray-500 hover:bg-gray-50')}>
                    {cls}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400">No classes assigned to your profile. Ask an admin to update your classes.</p>
            )}
          </div>

          {/* Settings */}
          <div className="card p-5">
            <h2 className="text-sm font-medium mb-3">Test Settings</h2>
            <Toggle checked={isTimed} onChange={setIsTimed} label="Timed exam" />
            {isTimed && (
              <div className="flex items-center gap-2 py-2 pl-4">
                <input type="number" min={1} max={300} className="input-sm w-20"
                  value={timeLimit} onChange={e => setTimeLimit(Math.max(1, +e.target.value))} />
                <span className="text-xs text-gray-500">minutes</span>
              </div>
            )}
            <Toggle checked={isGraded} onChange={setIsGraded} label="Graded (counts for marks)" />
            <Toggle checked={showAnswers} onChange={setShowAnswers} label="Show answers after submit" />
            <Toggle checked={randomizeQ} onChange={setRandomizeQ} label="Randomize question order" />
            <Toggle checked={randomizeOpt} onChange={setRandomizeOpt} label="Randomize option order" />
          </div>

          {/* Deadline */}
          <div className="card p-5">
            <h2 className="text-sm font-medium mb-3">Deadline</h2>
            <input type="datetime-local" className="input w-full"
              value={deadline} onChange={e => setDeadline(e.target.value)} />
          </div>

          {/* Re-attempt Settings */}
          <div className="card p-5">
            <h2 className="text-sm font-medium mb-3">Re-attempt Control</h2>
            <Toggle checked={allowReattempt} onChange={setAllowReattempt} label="Allow re-attempt for ALL students" />

            {!allowReattempt && (
              <>
                {/* Class-level reattempt */}
                <div className="mt-3">
                  <label className="text-xs text-gray-500 mb-2 block">Allow re-attempt for specific classes:</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(editingId
                      ? (assignments?.find(a => a.id === editingId)?.class_ids || [])
                      : selectedClasses
                    ).map(cls => (
                      <button key={cls} onClick={() => toggleReattemptClass(cls)}
                        className={clsx('px-2.5 py-1 rounded-lg text-xs border transition-colors',
                          reattemptClassIds.includes(cls) ? 'bg-amber-50 border-amber-300 text-amber-700' : 'border-gray-200 text-gray-400 hover:bg-gray-50')}>
                        {cls} {reattemptClassIds.includes(cls) ? '✓' : ''}
                      </button>
                    ))}
                    {(editingId ? (assignments?.find(a => a.id === editingId)?.class_ids || []) : selectedClasses).length === 0 && (
                      <span className="text-xs text-gray-400">Select classes first</span>
                    )}
                  </div>
                </div>

                {/* Student-level reattempt */}
                <div className="mt-3">
                  <label className="text-xs text-gray-500 mb-2 block">Allow re-attempt for specific students:</label>
                  {studentsInClasses.length > 0 ? (
                    <div className="max-h-40 overflow-y-auto space-y-1">
                      {studentsInClasses.map(s => (
                        <button key={s.id} onClick={() => toggleReattemptStudent(s.id)}
                          className={clsx('w-full text-left px-3 py-1.5 rounded-lg text-xs border transition-colors flex justify-between',
                            reattemptStudentIds.includes(s.id) ? 'bg-amber-50 border-amber-300 text-amber-700' : 'border-gray-100 text-gray-500 hover:bg-gray-50')}>
                          <span>{s.name} <span className="text-gray-400">({s.class_id})</span></span>
                          {reattemptStudentIds.includes(s.id) && <span>✓</span>}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400">{selectedClasses.length ? 'No students found in selected classes' : 'Select classes to see students'}</span>
                  )}
                </div>
              </>
            )}

            {allowReattempt && (
              <p className="text-xs text-amber-600 mt-2 bg-amber-50 rounded p-2">
                All students in the assigned classes can re-attempt this test.
              </p>
            )}
            {!allowReattempt && (reattemptClassIds.length > 0 || reattemptStudentIds.length > 0) && (
              <p className="text-xs text-amber-600 mt-2 bg-amber-50 rounded p-2">
                Re-attempt enabled for: {reattemptClassIds.length > 0 ? `Classes ${reattemptClassIds.join(', ')}` : ''}
                {reattemptClassIds.length > 0 && reattemptStudentIds.length > 0 ? ' + ' : ''}
                {reattemptStudentIds.length > 0 ? `${reattemptStudentIds.length} student(s)` : ''}
              </p>
            )}
          </div>

          {/* Submit / Update */}
          <div className="flex gap-2">
            {editingId ? (
              <>
                <button onClick={handleUpdate}
                  disabled={updateAssignment.isPending}
                  className="btn-primary flex-1">
                  {updateAssignment.isPending ? 'Saving...' : <><Save className="w-4 h-4 inline -mt-0.5 mr-1" />Update Assignment</>}
                </button>
                <button onClick={resetForm}
                  className="btn-secondary">
                  Cancel
                </button>
              </>
            ) : (
              <button onClick={handleAssign}
                disabled={createAssignment.isPending || !paperId || !selectedClasses.length || !title.trim()}
                className="btn-primary flex-1">
                {createAssignment.isPending ? 'Assigning...' : <><School className="w-4 h-4 inline -mt-0.5 mr-1" />Create & Assign Test</>}
              </button>
            )}
          </div>
        </div>

        {/* ─── Existing Assignments ─── */}
        <div className="card p-5">
          <h2 className="text-sm font-medium mb-3">Active Assignments</h2>
          <div className="space-y-3">
            {assignments?.map(a => (
              <div key={a.id} className={clsx('border rounded-xl p-4 transition-all hover:shadow-sm',
                editingId === a.id ? 'border-blue-300 bg-blue-50/30' : 'border-gray-100')}>
                <div className="flex items-center justify-between mb-1">
                  <div className="text-sm font-medium text-gray-800">{a.title}</div>
                  <span className={clsx('text-xs px-2 py-0.5 rounded-full',
                    a.status === 'active' ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-500')}>
                    {a.status}
                  </span>
                </div>
                <div className="text-xs text-gray-500">
                  Classes: {a.class_ids.join(', ')} · Deadline: {new Date(a.deadline).toLocaleDateString()}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {a.is_timed ? <><Clock className="w-3 h-3 inline -mt-0.5" /> {a.time_limit_min}m</> : 'Open'} · {a.is_graded ? 'Graded' : 'Practice'}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {a.show_answers_after && <span className="text-[10px] bg-blue-50/60 text-blue-500 px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1"><Eye className="w-3 h-3" />Show Answers</span>}
                  {a.randomize_questions && <span className="text-[10px] bg-purple-50/60 text-purple-500 px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1"><Shuffle className="w-3 h-3" />Shuffle Q</span>}
                  {a.allow_reattempt && <span className="text-[10px] bg-amber-50/60 text-amber-500 px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1"><RotateCcw className="w-3 h-3" />Re-attempt: All</span>}
                  {!a.allow_reattempt && (a.reattempt_class_ids?.length > 0 || a.reattempt_student_ids?.length > 0) && (
                    <span className="text-[10px] bg-amber-50 text-amber-600 px-2 py-0.5 rounded-lg font-medium">
                      Re-attempt: {a.reattempt_class_ids?.length ? `Classes ${a.reattempt_class_ids.join(',')}` : ''}
                      {a.reattempt_class_ids?.length && a.reattempt_student_ids?.length ? ' + ' : ''}
                      {a.reattempt_student_ids?.length ? `${a.reattempt_student_ids.length} students` : ''}
                    </span>
                  )}
                  {!a.allow_reattempt && !a.reattempt_class_ids?.length && !a.reattempt_student_ids?.length && (
                    <span className="text-[10px] bg-red-50/60 text-red-400 px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1"><Ban className="w-3 h-3" />Single Attempt</span>
                  )}
                </div>
                <button onClick={() => startEdit(a)}
                  className="mt-2 btn-ghost text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50">
                  <Pencil className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />Edit Settings
                </button>
                {confirmDeleteId === a.id ? (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-xs text-red-600">Delete this test?</span>
                    <button onClick={() => handleDelete(a.id)}
                      disabled={deleteAssignment.isPending}
                      className="text-xs bg-gradient-to-r from-red-600 to-red-500 text-white px-3 py-1 rounded-xl hover:from-red-700 hover:to-red-600 font-medium transition-all disabled:opacity-50">
                      {deleteAssignment.isPending ? 'Deleting...' : 'Yes, Delete'}
                    </button>
                    <button onClick={() => setConfirmDeleteId(null)}
                      className="text-xs text-gray-500 px-2 py-1 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors">Cancel</button>
                  </div>
                ) : (
                  <button onClick={() => setConfirmDeleteId(a.id)}
                    className="mt-1 text-xs text-red-500 hover:underline">
                    <Trash2 className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />Delete Test
                  </button>
                )}
              </div>
            ))}
            {!assignments?.length && <p className="text-sm text-gray-400">No assignments yet</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
