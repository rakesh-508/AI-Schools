import { useState, useEffect } from 'react';
import { useContentList, useGenerateQuestions, useBuildPaper, useVerifyPaper, usePublishPaper } from '../../api/hooks';
import type { Question, QuestionPaper, VerificationSummary } from '../../types';
import { clsx } from 'clsx';
import { Sparkles, ShieldCheck, Pencil, Trash2, RefreshCw, Send, School, ClipboardList, Check, CheckCircle2 } from 'lucide-react';
import { useToast } from '../../components/Toast';
import Select from '../../components/Select';

const TYPE_PATTERNS: { key: string; label: string; regex: RegExp }[] = [
  { key: 'mcq', label: 'MCQ', regex: /\b(mcq|multiple\s*choice|choose|chooses|choices)\b/ },
  { key: 'short_answer', label: 'Short Answer', regex: /\b(short\s*answer|short\s*questions?)\b/ },
  { key: 'long_answer', label: 'Long Answer', regex: /\b(long\s*answer|long\s*questions?|essay|descriptive)\b/ },
  { key: 'true_false', label: 'True/False', regex: /\b(true\s*(or|\/)\s*false|true\s*false|t\/f)\b/ },
  { key: 'fill_blank', label: 'Fill in Blank', regex: /\b(fill\s*(in)?\s*(the)?\s*blank|fib|fill\s*blank)\b/ },
];

// Parse teacher prompt to detect per-type counts
// e.g. "5 MCQ, 5 true or false" → {mcq: 5, true_false: 5}, total=10
function parseTeacherPrompt(prompt: string) {
  const lower = prompt.toLowerCase();
  const breakdown: Record<string, number> = {};
  const detectedTypes: string[] = [];
  let totalFromBreakdown = 0;

  // Try to find patterns like "5 MCQ" or "10 true or false" or "3 fill in the blank"
  for (const tp of TYPE_PATTERNS) {
    // Match "N <type>" pattern — number before the type keyword
    const beforePattern = new RegExp('(\\d+)\\s*' + tp.regex.source, 'i');
    const beforeMatch = lower.match(beforePattern);
    if (beforeMatch) {
      const count = parseInt(beforeMatch[1], 10);
      if (count > 0 && count <= 100) {
        breakdown[tp.key] = count;
        totalFromBreakdown += count;
        if (!detectedTypes.includes(tp.key)) detectedTypes.push(tp.key);
        continue;
      }
    }
    // Also just detect the type without a count
    if (tp.regex.test(lower) && !detectedTypes.includes(tp.key)) {
      detectedTypes.push(tp.key);
    }
  }

  // If we found per-type counts, use their sum as total
  if (totalFromBreakdown > 0) {
    return { types: detectedTypes, count: totalFromBreakdown, breakdown };
  }

  // Fallback: try to find a general count like "generate 10 questions"
  let fallbackCount: number | null = null;
  const countMatch = lower.match(/(\d+)\s*questions?/)
    || lower.match(/(?:generate|create|make|give|need)\s*(\d+)/);
  if (countMatch) {
    const n = parseInt(countMatch[1], 10);
    if (n > 0 && n <= 100) fallbackCount = n;
  }

  return { types: detectedTypes, count: fallbackCount, breakdown };
}

export default function QuestionPaperPage() {
  const { data: contentList } = useContentList();
  const generateQuestions = useGenerateQuestions();
  const buildPaper = useBuildPaper();
  const verifyPaper = useVerifyPaper();
  const publishPaper = usePublishPaper();

  const [selectedContent, setSelectedContent] = useState('');
  const [numQuestions, setNumQuestions] = useState(10);
  const [totalMarks, setTotalMarks] = useState(50);
  const [timeLimit, setTimeLimit] = useState(60);
  const [title, setTitle] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<string[]>(['mcq', 'short_answer', 'long_answer', 'true_false', 'fill_blank']);
  const [teacherPrompt, setTeacherPrompt] = useState('');
  const [typeBreakdown, setTypeBreakdown] = useState<Record<string, number>>({});

  const [questions, setQuestions] = useState<Question[]>([]);
  const [paper, setPaper] = useState<QuestionPaper | null>(null);
  const [verification, setVerification] = useState<VerificationSummary | null>(null);
  const [step, setStep] = useState<'generate' | 'build' | 'verify'>('generate');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [published, setPublished] = useState(false);
  const { toast } = useToast();

  // Auto-detect settings from teacher prompt
  useEffect(() => {
    if (!teacherPrompt.trim()) {
      // Reset to defaults when prompt is cleared
      setSelectedTypes(['mcq', 'short_answer', 'long_answer', 'true_false', 'fill_blank']);
      setTypeBreakdown({});
      return;
    }
    const parsed = parseTeacherPrompt(teacherPrompt);
    if (parsed.types.length > 0) {
      setSelectedTypes(parsed.types);
    }
    if (parsed.count !== null) {
      setNumQuestions(parsed.count);
    }
    setTypeBreakdown(parsed.breakdown);
  }, [teacherPrompt]);

  const handleGenerateQuestions = async () => {
    if (!selectedContent) return;
    if (selectedTypes.length === 0) {
      setError('Select at least one question type, or describe what you need in the prompt.');
      return;
    }
    if (numQuestions < 1) {
      setError('Number of questions must be at least 1.');
      return;
    }
    setError(null);
    try {
      const result = await generateQuestions.mutateAsync({
        content_id: selectedContent,
        num_questions: numQuestions,
        question_types: selectedTypes,
        type_breakdown: Object.keys(typeBreakdown).length > 0 ? typeBreakdown : undefined,
        teacher_instruction: teacherPrompt || undefined,
      });
      if (result && result.length > 0) {
        setQuestions(result);
        setStep('build');
        toast('Questions generated successfully!');
      } else {
        setError('AI returned no questions. Try again or use different content.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Unknown error';
      setError(`Failed to generate questions: ${msg}`);
      toast(`Failed to generate questions`, 'error');
    }
  };

  const handleBuildPaper = async () => {
    if (!selectedContent) return;
    const content = contentList?.find((c) => c.id === selectedContent);
    const result = await buildPaper.mutateAsync({
      content_id: selectedContent,
      title: title || `${content?.subject} - ${content?.title}`,
      total_marks: totalMarks,
      time_limit_min: timeLimit,
      question_ids: questions.map((q) => q.id),
    });
    setPaper(result);
    setStep('verify');
    toast('Paper built successfully!');
  };

  const handleVerify = async () => {
    if (!paper) return;
    setVerifyError(null);
    try {
      const result = await verifyPaper.mutateAsync(paper.id);
      setVerification(result);
      toast('Verification complete!');
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail || (e instanceof Error ? e.message : 'Verification failed');
      setVerifyError(`Verification failed: ${msg}`);
      toast('Verification failed', 'error');
    }
  };

  const handlePublish = async () => {
    if (!paper) return;
    try {
      await publishPaper.mutateAsync(paper.id);
      setPublished(true);
      toast('Paper published successfully!');
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail || (e instanceof Error ? e.message : 'Publish failed');
      setVerifyError(`Publish failed: ${msg}`);
      toast('Publish failed', 'error');
    }
  };

  const goBack = () => {
    if (step === 'verify') {
      setVerification(null);
      setStep('build');
    } else if (step === 'build') {
      setStep('generate');
    }
  };

  const goToStep = (target: 'generate' | 'build' | 'verify') => {
    if (target === 'generate') {
      setStep('generate');
    } else if (target === 'build' && questions.length > 0) {
      setVerification(null);
      setStep('build');
    } else if (target === 'verify' && paper) {
      setStep('verify');
    }
  };

  const updateQuestion = (idx: number, field: keyof Question, value: unknown) => {
    setQuestions((prev) => prev.map((q, i) => i === idx ? { ...q, [field]: value } : q));
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const startOver = () => {
    setQuestions([]);
    setPaper(null);
    setVerification(null);
    setPublished(false);
    setStep('generate');
  };

  const difficultyColor = (d: string) =>
    d === 'easy' ? 'bg-green-50 text-green-700' : d === 'medium' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700';

  return (
    <div>
      <h1 className="page-title">Question Paper AI</h1>
      <p className="page-subtitle mb-6">Generate, build, and verify question papers with AI</p>

      {/* Steps indicator — clickable */}
      <div className="flex gap-2 mb-6">
        {(['generate', 'build', 'verify'] as const).map((s, i) => {
          const isClickable = s === 'generate' || (s === 'build' && questions.length > 0) || (s === 'verify' && paper);
          return (
            <button
              key={s}
              onClick={() => isClickable && goToStep(s)}
              className={clsx(
                'flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors',
                step === s ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-sm' : isClickable ? 'bg-gray-100 text-gray-700 hover:bg-gray-200 cursor-pointer' : 'bg-gray-100 text-gray-400 cursor-not-allowed'
              )}
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs">{i + 1}</span>
              {s === 'generate' ? 'Generate Questions' : s === 'build' ? 'Review & Edit' : 'Verify'}
            </button>
          );
        })}
      </div>

      {/* Step 1: Generate */}
      {step === 'generate' && (
        <div className="card p-6">
          <h2 className="text-sm font-medium mb-4">Generate Question Bank</h2>

          {/* Content Source */}
          <Select
            className="mb-4"
            value={selectedContent}
            onChange={setSelectedContent}
            placeholder="Select content source..."
            options={contentList?.map((c) => ({
              value: c.id,
              label: `${c.title} (${c.subject})`,
            })) || []}
          />

          {/* HERO: Teacher Prompt */}
          <div className="mb-4">
            <label className="text-xs font-medium text-gray-700 mb-1 block">
              What kind of questions do you need?
            </label>
            <textarea
              className="input min-h-[80px]"
              value={teacherPrompt}
              onChange={(e) => setTeacherPrompt(e.target.value)}
              placeholder="Examples:&#10;• Generate 10 multiple choice questions&#10;• Create 5 true/false and 5 fill in the blank questions&#10;• I need 15 MCQs focused on photosynthesis&#10;• Give me 8 long answer questions for advanced students&#10;&#10;Leave empty to generate a balanced mix of all question types."
            />
            {teacherPrompt.trim() && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-[10px] text-gray-400 uppercase tracking-wide">Auto-detected:</span>
                {selectedTypes.map((t) => {
                  const count = typeBreakdown[t];
                  const label = TYPE_PATTERNS.find((p) => p.key === t)?.label || t;
                  return (
                    <span key={t} className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">
                      {count ? `${count} × ${label}` : label}
                    </span>
                  );
                })}
                <span className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                  {numQuestions} total
                </span>
              </div>
            )}
          </div>

          {/* Question Types — Quick-toggle (synced with prompt) */}
          <div className="mb-4">
            <label className="text-xs text-gray-500 mb-2 block">Question Types</label>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 'mcq', label: 'Multiple Choice' },
                { value: 'short_answer', label: 'Short Answer' },
                { value: 'long_answer', label: 'Long Answer' },
                { value: 'true_false', label: 'True / False' },
                { value: 'fill_blank', label: 'Fill in the Blank' },
              ].map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => {
                    setSelectedTypes((prev) =>
                      prev.includes(t.value)
                        ? prev.filter((v) => v !== t.value)
                        : [...prev, t.value]
                    );
                  }}
                  className={clsx(
                    'px-3 py-1.5 rounded-lg text-xs border transition-colors',
                    selectedTypes.includes(t.value)
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                  )}
                >
                  {selectedTypes.includes(t.value) ? <><Check className="w-3 h-3 inline -mt-0.5" /> </> : null}{t.label}
                </button>
              ))}
            </div>
            {selectedTypes.length === 0 && (
              <p className="text-xs text-red-500 mt-1">Select at least one question type</p>
            )}
          </div>

          {/* Settings row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="text-xs text-gray-500">No. of Questions</label>
              <input type="number" min={1} max={100}
                className="input mt-1"
                value={numQuestions} onChange={(e) => setNumQuestions(Math.max(1, +e.target.value))} />
            </div>
            <div>
              <label className="text-xs text-gray-500">Total Marks</label>
              <input type="number" min={1}
                className="input mt-1"
                value={totalMarks} onChange={(e) => setTotalMarks(Math.max(1, +e.target.value))} />
            </div>
            <div>
              <label className="text-xs text-gray-500">Time Limit (min)</label>
              <input type="number" min={1}
                className="input mt-1"
                value={timeLimit} onChange={(e) => setTimeLimit(Math.max(1, +e.target.value))} />
            </div>
            <div>
              <label className="text-xs text-gray-500">Paper Title</label>
              <input className="input mt-1"
                value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Auto-generated" />
            </div>
          </div>

          <button
            onClick={handleGenerateQuestions}
            disabled={!selectedContent || generateQuestions.isPending || selectedTypes.length === 0 || numQuestions < 1}
            className="btn-primary"
          >
            {generateQuestions.isPending ? 'Generating Questions...' : <><Sparkles className="w-4 h-4 inline -mt-0.5 mr-1" />Generate Question Bank</>}
          </button>
          {error && (
            <div className="mt-3 text-sm text-red-600 bg-red-50 rounded-lg p-3">{error}</div>
          )}
        </div>
      )}

      {/* Step 2: Review & Edit Questions */}
      {step === 'build' && questions.length === 0 && (
        <div className="card p-6 text-center">
          <p className="text-sm text-gray-500 mb-3">No questions generated. Go back and try again.</p>
          <button onClick={goBack} className="text-sm text-blue-600 hover:text-blue-800">← Back to Generate</button>
        </div>
      )}

      {step === 'build' && questions.length > 0 && (
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <button onClick={goBack} className="btn-ghost text-sm text-gray-500 hover:text-gray-900 flex items-center gap-1">
                ← Back
              </button>
              <h2 className="text-sm font-medium">Review & Edit Questions ({questions.length})</h2>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleBuildPaper}
                disabled={buildPaper.isPending || questions.length === 0}
                className="btn-primary"
              >
                {buildPaper.isPending ? 'Building...' : 'Build Balanced Paper'}
              </button>
            </div>
          </div>
          <p className="text-xs text-gray-400 mb-3">Click any question to edit it. Remove questions you don't want.</p>
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {questions.map((q, i) => (
              <div key={q.id || i} className="border border-gray-100 rounded-xl p-4 hover:border-indigo-200 hover:shadow-sm transition-all">
                {editingIdx === i ? (
                  /* Editing mode */
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs text-gray-400">Q{i + 1}</span>
                      <Select size="sm" value={q.type}
                        onChange={(v) => updateQuestion(i, 'type', v)}
                        options={[
                          { value: 'mcq', label: 'MCQ' },
                          { value: 'short_answer', label: 'Short Answer' },
                          { value: 'long_answer', label: 'Long Answer' },
                          { value: 'true_false', label: 'True/False' },
                          { value: 'fill_blank', label: 'Fill in Blank' },
                        ]}
                      />
                      <Select size="sm" value={q.difficulty}
                        onChange={(v) => updateQuestion(i, 'difficulty', v)}
                        options={[
                          { value: 'easy', label: 'Easy' },
                          { value: 'medium', label: 'Medium' },
                          { value: 'hard', label: 'Hard' },
                        ]}
                      />
                      <input type="number" className="input-sm w-16"
                        value={q.marks} onChange={(e) => updateQuestion(i, 'marks', +e.target.value)} />
                      <span className="text-xs text-gray-400">marks</span>
                    </div>
                    <textarea className="input min-h-[60px]"
                      value={q.text} onChange={(e) => updateQuestion(i, 'text', e.target.value)} />
                    {q.options && (
                      <div className="space-y-1">
                        <label className="text-xs text-gray-500">Options (one per line)</label>
                        {q.options.map((opt, j) => (
                          <input key={j} className="input py-1.5"
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...(q.options || [])];
                              newOpts[j] = e.target.value;
                              updateQuestion(i, 'options', newOpts);
                            }} />
                        ))}
                      </div>
                    )}
                    <div>
                      <label className="text-xs text-gray-500">Correct Answer</label>
                      <input className="input py-1.5 mt-1"
                        value={q.correct_answer} onChange={(e) => updateQuestion(i, 'correct_answer', e.target.value)} />
                    </div>
                    {q.explanation && (
                      <div>
                        <label className="text-xs text-gray-500">Explanation</label>
                        <textarea className="input py-1.5 mt-1 min-h-[40px]"
                          value={q.explanation} onChange={(e) => updateQuestion(i, 'explanation', e.target.value)} />
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button onClick={() => setEditingIdx(null)} className="btn-primary !text-xs !px-3 !py-1.5">
                        Done Editing
                      </button>
                      <button onClick={() => { removeQuestion(i); setEditingIdx(null); }}
                        className="text-xs text-red-600 hover:text-red-800 px-3 py-1.5 rounded-xl border border-red-200 hover:bg-red-50 transition-colors">
                        <Trash2 className="w-3 h-3 inline -mt-0.5 mr-0.5" />Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  /* View mode */
                  <div className="cursor-pointer" onClick={() => setEditingIdx(i)}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs text-gray-400">Q{i + 1}</span>
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{q.type}</span>
                      <span className={clsx('text-xs px-2 py-0.5 rounded', difficultyColor(q.difficulty))}>{q.difficulty}</span>
                      <span className="text-xs text-gray-400 ml-auto">{q.marks} marks</span>
                      <span className="text-xs text-indigo-500 inline-flex items-center gap-0.5"><Pencil className="w-3 h-3" /> Edit</span>
                      <button onClick={(e) => { e.stopPropagation(); removeQuestion(i); }}
                        className="btn-ghost text-red-400 hover:text-red-600 hover:bg-red-50 !px-1">✕</button>
                    </div>
                    <div className="text-sm text-gray-800">{q.text}</div>
                    {q.options && (
                      <div className="grid grid-cols-2 gap-1 mt-2">
                        {q.options.map((opt, j) => (
                          <div key={j} className={clsx(
                            'text-xs px-2 py-1 rounded border',
                            q.correct_answer === opt
                              ? 'bg-green-50 border-green-200 text-green-700'
                              : 'border-gray-100 text-gray-500'
                          )}>{opt}</div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 3: Verify */}
      {step === 'verify' && paper && (
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <button onClick={goBack} className="btn-ghost text-sm text-gray-500 hover:text-gray-900 flex items-center gap-1">
                ← Back to Edit
              </button>
              <div>
                <h2 className="text-sm font-medium">{paper.title}</h2>
                <p className="text-xs text-gray-500 mt-1">
                  {paper.total_marks} marks · {paper.time_limit_min} min · {paper.questions.length} questions
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              {!verification && (
                <button
                  onClick={handleVerify}
                  disabled={verifyPaper.isPending}
                  className="btn-primary"
                >
                  {verifyPaper.isPending ? 'Verifying...' : <><ShieldCheck className="w-4 h-4 inline -mt-0.5 mr-1" />AI Verify Paper</>}
                </button>
              )}
            </div>
          </div>

          {verifyError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 text-sm text-red-700">
              {verifyError}
              <button onClick={handleVerify} className="ml-3 underline font-medium">Retry</button>
            </div>
          )}

          {verification && (
            <div className="bg-gradient-to-r from-gray-50 to-slate-50 rounded-xl p-4 mb-4 border border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-700">Verification Summary</h3>
                <span className={clsx(
                  'text-xs font-semibold px-3 py-1 rounded-full',
                  verification.overall_quality === 'Ready' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'
                )}>
                  {verification.overall_quality === 'Ready' ? 'Ready to Assign' : 'Needs Review'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="text-xs bg-green-50 text-green-700 px-2 py-1 rounded-full">
                  <CheckCircle2 className="w-3 h-3 inline -mt-0.5" /> {verification.verified_correct}/{verification.total_questions} verified correct
                </span>
                <span className={clsx('text-xs px-2 py-1 rounded-full', verification.flagged > 0 ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700')}>
                  {verification.flagged > 0 ? `${verification.flagged} issues found` : 'No issues'}
                </span>
                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded-full">
                  Coverage: {verification.topic_coverage_pct}%
                </span>
                <span className="text-xs bg-purple-50 text-purple-700 px-2 py-1 rounded-full">
                  Balance: {verification.marks_balance}
                </span>
              </div>
              {verification.flags.length > 0 && (
                <div className="space-y-2 mb-3">
                  <p className="text-xs font-medium text-gray-600">Issues Found:</p>
                  {verification.flags.map((flag, i) => (
                    <div key={i} className={clsx(
                      'text-xs p-2.5 rounded-lg border-l-3',
                      flag.severity === 'error' ? 'bg-red-50 border-red-500 text-red-800' : 'bg-amber-50 border-amber-500 text-amber-800'
                    )}>
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className={clsx('font-bold', flag.severity === 'error' ? 'text-red-600' : 'text-amber-600')}>
                          Q{(flag.question_index ?? 0) + 1}
                        </span>
                        <span className={clsx('text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded',
                          flag.severity === 'error' ? 'bg-red-200 text-red-800' : 'bg-amber-200 text-amber-800'
                        )}>{flag.severity}</span>
                      </div>
                      <p className="mb-0.5">{flag.issue}</p>
                      <p className="text-[11px] opacity-75">{flag.suggestion}</p>
                    </div>
                  ))}
                </div>
              )}
              {verification.flags.length === 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-3 text-sm text-green-800">
                  <CheckCircle2 className="w-4 h-4 inline -mt-0.5 mr-1" />All questions verified correct against the source content. No issues found.
                </div>
              )}
              <div className="flex gap-2 pt-2 border-t border-gray-200">
                {verification.flagged > 0 && (
                  <button onClick={() => { setVerification(null); setStep('build'); }}
                    className="text-sm text-red-600 hover:text-red-800 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 font-medium">
                    ← Fix Flagged Questions
                  </button>
                )}
                {verification.flagged === 0 && !published && (
                  <button onClick={() => { setVerification(null); setStep('build'); }}
                    className="text-sm text-gray-600 hover:text-black px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
                    ← Back to Edit
                  </button>
                )}
                {!published && (
                  <button onClick={() => setVerification(null)}
                    className="text-sm text-blue-600 hover:text-blue-800 px-3 py-1.5 rounded-lg border border-blue-200 hover:bg-blue-50">
                    <RefreshCw className="w-3.5 h-3.5 inline -mt-0.5 mr-0.5" />Re-verify
                  </button>
                )}
                {!published && (
                  <button
                    onClick={handlePublish}
                    disabled={publishPaper.isPending}
                    className="btn-success text-sm"
                  >
                    {publishPaper.isPending ? 'Publishing...' : <><Send className="w-4 h-4 inline -mt-0.5 mr-1" />Save &amp; Publish Paper</>}
                  </button>
                )}
                {!published && (
                  <button onClick={startOver}
                    className="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
                    ↺ Start Over
                  </button>
                )}
              </div>
            </div>
          )}

          {published && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg"><CheckCircle2 className="w-6 h-6 text-green-500" /></span>
                <h3 className="text-sm font-semibold text-green-800">Paper Published Successfully!</h3>
              </div>
              <p className="text-sm text-green-700 mb-3">
                Your question paper has been saved and is now available for assignment. You can find it in "My Question Papers".
              </p>
              <div className="flex gap-2">
                <a href="/teacher/papers"
                  className="text-sm bg-green-600 text-white px-4 py-1.5 rounded-lg hover:bg-green-700 font-medium inline-block">
                  <ClipboardList className="w-4 h-4 inline -mt-0.5 mr-0.5" />View My Papers
                </a>
                <a href="/teacher/assign"
                  className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 font-medium inline-block">
                  <School className="w-4 h-4 inline -mt-0.5 mr-0.5" />Assign to Class
                </a>
                <button onClick={startOver}
                  className="text-sm text-gray-600 hover:text-black px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50">
                  <Pencil className="w-4 h-4 inline -mt-0.5 mr-0.5" />Create Another Paper
                </button>
              </div>
            </div>
          )}

          {/* Paper questions preview */}
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {paper.questions.map((q, i) => {
              const flagsForQ = verification?.flags.filter(f => f.question_index === i) || [];
              return (
              <div key={q.id} className={clsx('border rounded-lg p-3', flagsForQ.length > 0 ? (flagsForQ.some(f => f.severity === 'error') ? 'border-red-300 bg-red-50/30' : 'border-amber-300 bg-amber-50/30') : 'border-gray-100')}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs text-gray-400">Q{i + 1}</span>
                  <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{q.type}</span>
                  <span className={clsx('text-xs px-2 py-0.5 rounded', difficultyColor(q.difficulty))}>{q.difficulty}</span>
                  {flagsForQ.length > 0 && (
                    <span className={clsx('text-xs px-2 py-0.5 rounded font-medium', flagsForQ.some(f => f.severity === 'error') ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700')}>
                      {flagsForQ.some(f => f.severity === 'error') ? 'Error' : 'Warning'}
                    </span>
                  )}
                  {verification && flagsForQ.length === 0 && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                  )}
                  <span className="text-xs text-gray-400 ml-auto">{q.marks} marks</span>
                </div>
                <div className="text-sm text-gray-800">{q.text}</div>
                {flagsForQ.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {flagsForQ.map((f, fi) => (
                      <div key={fi} className={clsx('text-xs px-2 py-1 rounded', f.severity === 'error' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700')}>
                        {f.issue} — {f.suggestion}
                      </div>
                    ))}
                  </div>
                )}
                {q.options && (
                  <div className="grid grid-cols-2 gap-1 mt-2">
                    {q.options.map((opt, j) => (
                      <div key={j} className={clsx(
                        'text-xs px-2 py-1 rounded border',
                        q.correct_answer === opt
                          ? 'bg-green-50 border-green-200 text-green-700'
                          : 'border-gray-100 text-gray-500'
                      )}>{opt}</div>
                    ))}
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
