import { useState } from 'react';
import { Brain, Target, Flame, BookOpen, Dices, Palette, CheckSquare, Pencil, Check, Clock } from 'lucide-react';
import { useContentList, useGenerateLesson } from '../../api/hooks';
import { useToast } from '../../components/Toast';
import Select from '../../components/Select';
import type { Lesson } from '../../types';

export default function LessonPlanner() {
  const { data: contentList } = useContentList();
  const generateLesson = useGenerateLesson();
  const { toast } = useToast();
  const [selectedContent, setSelectedContent] = useState('');
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [editing, setEditing] = useState<Record<string, boolean>>({});

  const handleGenerate = async () => {
    if (!selectedContent) return;
    const content = contentList?.find((c) => c.id === selectedContent);
    if (!content) return;

    const result = await generateLesson.mutateAsync({
      content_id: selectedContent,
      grade: content.grade,
      subject: content.subject,
    });
    setLesson(result);
    toast('Lesson plan generated successfully!');
  };

  const goBack = () => {
    setLesson(null);
    setEditing({});
  };

  const updateField = (field: string, value: unknown) => {
    if (!lesson) return;
    setLesson({ ...lesson, [field]: value });
  };

  const toggleEdit = (field: string) => {
    setEditing((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  return (
    <div>
      <h1 className="page-title">AI Lesson Planner</h1>
      <p className="page-subtitle mb-6">Select content and AI generates a full lesson plan in seconds</p>

      {/* Content selector */}
      {!lesson && (
        <div className="card p-6 mb-6">
          <h2 className="text-sm font-medium mb-3">Select Content Source</h2>
          <div className="flex gap-3 items-end">
            <Select
              className="flex-1"
              value={selectedContent}
              onChange={setSelectedContent}
              placeholder="Choose uploaded content..."
              options={contentList?.map((c) => ({
                value: c.id,
                label: `${c.title} (${c.subject} - Grade ${c.grade})`,
              })) || []}
            />
            <button
              onClick={handleGenerate}
              disabled={!selectedContent || generateLesson.isPending}
              className="btn-primary whitespace-nowrap"
            >
              {generateLesson.isPending ? 'Generating...' : <><Brain className="w-4 h-4 inline -mt-0.5 mr-1" />Generate Lesson Plan</>}
            </button>
          </div>
        </div>
      )}

      {/* Generated Lesson — with back button and inline editing */}
      {lesson && (
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <button onClick={goBack} className="btn-ghost text-sm text-gray-500 hover:text-gray-900 flex items-center gap-1">
                ← Back
              </button>
              <h2 className="text-lg font-medium">{lesson.title}</h2>
            </div>
            <div className="flex gap-2">
              <span className="badge bg-emerald-50 text-emerald-700">AI Generated</span>
              <button onClick={goBack}
                className="btn-secondary text-xs !px-3 !py-1">
                ↺ Regenerate
              </button>
            </div>
          </div>

          {/* Objectives */}
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-sm font-medium text-gray-700 inline-flex items-center gap-1.5"><Target className="w-4 h-4" /> Learning Objectives</h3>
              <button onClick={() => toggleEdit('objectives')} className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">
                {editing.objectives ? <><Check className="w-3 h-3" /> Done</> : <><Pencil className="w-3 h-3" /> Edit</>}
              </button>
            </div>
            {editing.objectives ? (
              <div className="space-y-1">
                {lesson.objectives.map((obj, i) => (
                  <div key={i} className="flex gap-2">
                    <input className="input flex-1" value={obj}
                      onChange={(e) => {
                        const newObjs = [...lesson.objectives];
                        newObjs[i] = e.target.value;
                        updateField('objectives', newObjs);
                      }} />
                    <button onClick={() => updateField('objectives', lesson.objectives.filter((_, j) => j !== i))}
                      className="btn-ghost text-red-400 hover:text-red-600 hover:bg-red-50 px-1">✕</button>
                  </div>
                ))}
                <button onClick={() => updateField('objectives', [...lesson.objectives, ''])}
                  className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">+ Add objective</button>
              </div>
            ) : (
              <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                {lesson.objectives.map((obj, i) => <li key={i}>{obj}</li>)}
              </ul>
            )}
          </div>

          {/* Warm-up */}
          {(lesson.warmup_activity || editing.warmup) && (
            <div className="mb-5">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-sm font-medium text-gray-700 inline-flex items-center gap-1.5"><Flame className="w-4 h-4" /> Warm-up Activity (5 min)</h3>
                <button onClick={() => toggleEdit('warmup')} className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">
                  {editing.warmup ? <><Check className="w-3 h-3" /> Done</> : <><Pencil className="w-3 h-3" /> Edit</>}
                </button>
              </div>
              {editing.warmup ? (
                <textarea className="input min-h-[60px]"
                  value={lesson.warmup_activity || ''} onChange={(e) => updateField('warmup_activity', e.target.value)} />
              ) : (
                <p className="text-sm text-gray-600 bg-orange-50 rounded-lg p-3">{lesson.warmup_activity}</p>
              )}
            </div>
          )}

          {/* Explanation */}
          {(lesson.explanation || editing.explanation) && (
            <div className="mb-5">
              <div className="flex items-center gap-2 mb-2">
                <h3 className="text-sm font-medium text-gray-700 inline-flex items-center gap-1.5"><BookOpen className="w-4 h-4" /> Main Explanation</h3>
                <button onClick={() => toggleEdit('explanation')} className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">
                  {editing.explanation ? <><Check className="w-3 h-3" /> Done</> : <><Pencil className="w-3 h-3" /> Edit</>}
                </button>
              </div>
              {editing.explanation ? (
                <textarea className="input min-h-[120px]"
                  value={lesson.explanation || ''} onChange={(e) => updateField('explanation', e.target.value)} />
              ) : (
                <p className="text-sm text-gray-600 whitespace-pre-wrap">{lesson.explanation}</p>
              )}
            </div>
          )}

          {/* Activities */}
          <div className="mb-5">
            <div className="flex items-center gap-2 mb-2">
              <h3 className="text-sm font-medium text-gray-700 inline-flex items-center gap-1.5"><Dices className="w-4 h-4" /> Class Activities</h3>
              <button onClick={() => toggleEdit('activities')} className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">
                {editing.activities ? <><Check className="w-3 h-3" /> Done</> : <><Pencil className="w-3 h-3" /> Edit</>}
              </button>
            </div>
            {editing.activities ? (
              <div className="space-y-2">
                {lesson.activities.map((act, i) => (
                  <div key={i} className="card-flat p-3 space-y-2 !rounded-xl">
                    <div className="flex gap-2">
                      <input className="input flex-1 font-medium" placeholder="Activity name"
                        value={act.name} onChange={(e) => {
                          const newActs = [...lesson.activities];
                          newActs[i] = { ...act, name: e.target.value };
                          updateField('activities', newActs);
                        }} />
                      <input type="number" className="input-sm w-20" placeholder="min"
                        value={act.duration_min || ''} onChange={(e) => {
                          const newActs = [...lesson.activities];
                          newActs[i] = { ...act, duration_min: +e.target.value };
                          updateField('activities', newActs);
                        }} />
                      <button onClick={() => updateField('activities', lesson.activities.filter((_, j) => j !== i))}
                        className="btn-ghost text-red-400 hover:text-red-600 hover:bg-red-50 px-1">✕</button>
                    </div>
                    <textarea className="input min-h-[40px]" placeholder="Description"
                      value={act.description} onChange={(e) => {
                        const newActs = [...lesson.activities];
                        newActs[i] = { ...act, description: e.target.value };
                        updateField('activities', newActs);
                      }} />
                  </div>
                ))}
                <button onClick={() => updateField('activities', [...lesson.activities, { name: '', description: '', duration_min: 10 }])}
                  className="btn-ghost text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50">+ Add activity</button>
              </div>
            ) : (
              <div className="grid gap-2">
                {lesson.activities.map((act, i) => (
                  <div key={i} className="border border-gray-100 rounded-lg p-3">
                    <div className="text-sm font-medium">{act.name}</div>
                    <div className="text-xs text-gray-500 mt-1">{act.description}</div>
                    {act.duration_min && <div className="text-xs text-blue-600 mt-1 inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {act.duration_min} min</div>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Differentiation */}
          {lesson.differentiation && (
            <div className="mb-5">
              <h3 className="text-sm font-medium text-gray-700 mb-2 inline-flex items-center gap-1.5"><Palette className="w-4 h-4" /> Differentiated Strategies</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {lesson.differentiation.weak && (
                  <div className="bg-red-50 rounded-xl p-3">
                    <div className="text-xs font-medium text-red-700 mb-1">Struggling Students</div>
                    <div className="text-xs text-red-600">{lesson.differentiation.weak}</div>
                  </div>
                )}
                {lesson.differentiation.average && (
                  <div className="bg-blue-50 rounded-xl p-3">
                    <div className="text-xs font-medium text-blue-700 mb-1">Average Students</div>
                    <div className="text-xs text-blue-600">{lesson.differentiation.average}</div>
                  </div>
                )}
                {lesson.differentiation.advanced && (
                  <div className="bg-green-50 rounded-xl p-3">
                    <div className="text-xs font-medium text-green-700 mb-1">Advanced Students</div>
                    <div className="text-xs text-green-600">{lesson.differentiation.advanced}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Exit Ticket */}
          {lesson.exit_ticket?.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2 inline-flex items-center gap-1.5"><CheckSquare className="w-4 h-4" /> Exit Ticket</h3>
              <div className="space-y-2">
                {lesson.exit_ticket.map((q, i) => (
                  <div key={i} className="bg-gray-50 rounded-lg p-3">
                    <div className="text-sm text-gray-700">{q.question}</div>
                    <div className="text-xs text-gray-500 mt-1">Expected: {q.expected_answer}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
