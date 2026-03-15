import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useExamData, useSubmitExam, useCheckSubmission } from '../../api/hooks';
import type { Submission } from '../../types';
import { clsx } from 'clsx';
import { Trophy, ThumbsUp, Dumbbell, Clock, RotateCcw, CheckCircle2, Send } from 'lucide-react';
import { useToast } from '../../components/Toast';

export default function ExamPortal() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const { data: exam, isLoading, error, refetch: refetchExam } = useExamData(assignmentId || '');
  const { data: prevSubmission, isLoading: checkingSubmission } = useCheckSubmission(assignmentId || '');
  const submitExam = useSubmitExam();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Submission | null>(null);
  const [submitError, setSubmitError] = useState('');
  const [currentQ, setCurrentQ] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [startTime] = useState(Date.now());
  const [takingExam, setTakingExam] = useState(false);
  const { toast } = useToast();

  // Timer
  useEffect(() => {
    if (!takingExam) return;
    if (exam?.is_timed && exam.time_limit_min) {
      setTimeLeft(exam.time_limit_min * 60);
    }
  }, [exam, takingExam]);

  useEffect(() => {
    if (timeLeft === null || timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  // Auto-start exam if no previous submission
  useEffect(() => {
    if (prevSubmission && !prevSubmission.has_submission) {
      setTakingExam(true);
    }
  }, [prevSubmission]);

  const handleSubmit = useCallback(async () => {
    if (!assignmentId) return;
    setSubmitError('');
    const timeTaken = Math.round((Date.now() - startTime) / 60000);
    try {
      const submission = await submitExam.mutateAsync({
        assignmentId,
        answers,
        timeTaken,
      });
      setResult(submission);
      toast('Exam submitted successfully!');
      setTakingExam(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Submission failed. Please try again.';
      setSubmitError(msg);
    }
  }, [assignmentId, answers, startTime, submitExam]);

  // Auto-submit when time runs out
  useEffect(() => {
    if (timeLeft === 0 && !result && takingExam) {
      handleSubmit();
    }
  }, [timeLeft, result, handleSubmit, takingExam]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const startRetake = () => {
    setResult(null);
    setAnswers({});
    setCurrentQ(0);
    setTimeLeft(null);
    setSubmitError('');
    setTakingExam(true);
    refetchExam(); // re-fetches with fresh randomization
  };

  // ─── Result Screen (after submit or viewing previous submission) ───
  const renderResult = (data: {
    score?: number | null;
    total_marks?: number | null;
    percentage?: number | null;
    ai_feedback?: Record<string, { score: number; max_score: number; feedback: string }> | null;
    questions_with_answers?: { id: string; text: string; type: string; options: string[] | null; correct_answer: string; student_answer: string; marks: number }[] | null;
    show_answers_after?: boolean;
    allow_reattempt?: boolean;
  }) => {
    const pct = data.percentage ?? 0;
    const showAnswers = data.show_answers_after !== false;
    return (
      <div>
        <h1 className="page-title">Exam Complete!</h1>
        <div className="card p-8 mt-6 max-w-2xl mx-auto">
          <div className="text-center">
            <div className="text-5xl mb-4">
              {pct >= 80 ? <Trophy className="w-12 h-12 mx-auto text-amber-400" /> : pct >= 50 ? <ThumbsUp className="w-12 h-12 mx-auto text-blue-400" /> : <Dumbbell className="w-12 h-12 mx-auto text-gray-400" />}
            </div>
            <div className="text-4xl font-extrabold bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">{data.score}/{data.total_marks}</div>
            <div className="text-lg text-gray-500 mt-1">{data.percentage}%</div>
            <div className={clsx(
              'inline-block mt-3 px-4 py-1 rounded-full text-sm font-medium',
              pct >= 80 ? 'bg-green-50 text-green-700'
              : pct >= 50 ? 'bg-blue-50 text-blue-700'
              : 'bg-amber-50 text-amber-700'
            )}>
              {pct >= 80 ? 'Excellent!' : pct >= 50 ? 'Good effort!' : 'Keep practicing!'}
            </div>
          </div>

          {/* Show questions with correct answers */}
          {showAnswers && data.questions_with_answers && data.questions_with_answers.length > 0 && (
            <div className="mt-6 text-left">
              <h3 className="text-sm font-medium mb-3">Questions &amp; Answers</h3>
              <div className="space-y-3">
                {data.questions_with_answers.map((qa, i) => {
                  const isCorrect = qa.student_answer?.toLowerCase().trim() === qa.correct_answer?.toLowerCase().trim();
                  const feedbackEntry = data.ai_feedback?.[qa.id];
                  return (
                    <div key={qa.id} className={clsx('rounded-xl p-4 border',
                      isCorrect ? 'border-green-200 bg-green-50/50' : 'border-red-200 bg-red-50/50')}>
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-sm font-medium text-gray-800">Q{i + 1}. {qa.text}</span>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          <span className="text-xs text-gray-500">{qa.marks}m</span>
                          <span className={clsx('text-xs px-2 py-0.5 rounded-full font-medium',
                            isCorrect ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700')}>
                            {isCorrect ? <><CheckCircle2 className="w-3 h-3 inline -mt-0.5" /> Correct</> : <><span className="text-red-600">✗</span> Wrong</>}
                          </span>
                        </div>
                      </div>
                      {qa.options && (
                        <div className="text-xs space-y-1 mb-2">
                          {qa.options.map((opt, oi) => (
                            <div key={oi} className={clsx('px-2 py-1 rounded',
                              opt === qa.correct_answer ? 'bg-green-100 text-green-800 font-medium' :
                              opt === qa.student_answer && opt !== qa.correct_answer ? 'bg-red-100 text-red-700' :
                              'text-gray-500'
                            )}>
                              {opt}
                              {opt === qa.correct_answer && <> <CheckCircle2 className="w-3 h-3 inline -mt-0.5" /></>}
                              {opt === qa.student_answer && opt !== qa.correct_answer && ' (your answer)'}
                            </div>
                          ))}
                        </div>
                      )}
                      {!qa.options && (
                        <div className="text-xs space-y-1 mb-2">
                          <div><span className="text-gray-500">Your answer:</span> <span className={isCorrect ? 'text-green-700' : 'text-red-700'}>{qa.student_answer || '(no answer)'}</span></div>
                          <div><span className="text-gray-500">Correct answer:</span> <span className="text-green-700 font-medium">{qa.correct_answer}</span></div>
                        </div>
                      )}
                      {feedbackEntry && (
                        <div className="text-xs text-gray-600 bg-white rounded p-2 mt-1">
                          <span className="font-medium">{feedbackEntry.score}/{feedbackEntry.max_score}</span> — {feedbackEntry.feedback}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* AI feedback only (no questions) when answers are not shown */}
          {!showAnswers && data.ai_feedback && (
            <div className="mt-6 text-left">
              <h3 className="text-sm font-medium mb-3">AI Feedback</h3>
              <div className="space-y-2">
                {Object.entries(data.ai_feedback).map(([qId, fb], idx) => (
                  <div key={qId} className={clsx('rounded-xl p-3 text-sm border',
                    fb.score === fb.max_score ? 'bg-green-50/50 border-green-200' : fb.score > 0 ? 'bg-amber-50/50 border-amber-200' : 'bg-red-50/50 border-red-200')}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-gray-700">Question {idx + 1}</span>
                      <span className={clsx('text-xs font-bold px-2 py-0.5 rounded-full',
                        fb.score === fb.max_score ? 'bg-green-100 text-green-700' : fb.score > 0 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700')}>
                        {fb.score}/{fb.max_score}
                      </span>
                    </div>
                    <p className="text-gray-600 text-xs leading-relaxed">{fb.feedback}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!showAnswers && !data.ai_feedback && (
            <div className="mt-6 text-sm text-gray-500 bg-gray-50 rounded-xl p-4 text-center">
              Detailed answers and feedback are not available for this exam.
            </div>
          )}

          <div className="flex justify-center gap-3 mt-6">
            {data.allow_reattempt && (
              <button
                onClick={startRetake}
                className="btn-primary"
              >
                <RotateCcw className="w-4 h-4 inline -mt-0.5 mr-1" />Retake Exam
              </button>
            )}
            <button
              onClick={() => navigate('/student/dashboard')}
              className="btn-secondary"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ─── Show previous result if exists (before loading exam) ───
  if (result) {
    return renderResult({
      score: result.score,
      total_marks: result.total_marks,
      percentage: result.percentage,
      ai_feedback: result.ai_feedback,
      questions_with_answers: result.questions_with_answers,
      show_answers_after: exam?.show_answers_after,
      allow_reattempt: prevSubmission?.allow_reattempt ?? exam?.allow_reattempt,
    });
  }

  if (checkingSubmission || isLoading) {
    return <div className="text-center text-gray-400 py-12">Loading exam...</div>;
  }

  // Show previous submission result
  if (prevSubmission?.has_submission && !takingExam) {
    return renderResult({
      score: prevSubmission.score,
      total_marks: prevSubmission.total_marks,
      percentage: prevSubmission.percentage,
      ai_feedback: prevSubmission.ai_feedback,
      questions_with_answers: prevSubmission.questions_with_answers,
      show_answers_after: prevSubmission.show_answers_after,
      allow_reattempt: prevSubmission.allow_reattempt,
    });
  }

  if (error || !exam) {
    return (
      <div className="text-center text-red-500 py-12">
        <p>Failed to load exam.</p>
        <button onClick={() => navigate('/student/dashboard')} className="mt-4 btn-ghost text-indigo-600 text-sm">
          Back to Dashboard
        </button>
      </div>
    );
  }

  const question = exam.questions[currentQ];
  const answeredCount = Object.keys(answers).length;

  return (
    <div>
      {/* Exam header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="page-title">{exam.title}</h1>
          <p className="text-sm text-gray-500">{exam.subject} · {exam.total_marks} marks</p>
        </div>
        {exam.is_timed && timeLeft !== null && (
          <div className={clsx(
            'px-4 py-2 rounded-lg text-sm font-mono font-medium',
            timeLeft < 300 ? 'bg-red-50 text-red-700 animate-pulse' : 'bg-gray-100 text-gray-700'
          )}>
            <Clock className="w-4 h-4 inline -mt-0.5 mr-1" />{formatTime(timeLeft)}
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="flex gap-1 mb-6">
        {exam.questions.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrentQ(i)}
            className={clsx(
              'h-1.5 flex-1 rounded-full transition-colors',
              i === currentQ ? 'bg-blue-500'
              : answers[exam.questions[i].id] ? 'bg-green-400'
              : 'bg-gray-200'
            )}
          />
        ))}
      </div>

      {/* Question card */}
      <div className="card p-6 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded">Q{currentQ + 1}/{exam.questions.length}</span>
          <span className="bg-blue-50 text-blue-700 text-xs px-2 py-1 rounded">{question.type}</span>
          <span className="text-xs text-gray-400 ml-auto">{question.marks} marks</span>
        </div>

        <p className="text-base text-gray-800 mb-4">{question.text}</p>

        {/* Answer input based on question type */}
        {question.type === 'mcq' && question.options ? (
          <div className="space-y-2">
            {question.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => setAnswers({ ...answers, [question.id]: opt })}
                className={clsx(
                  'w-full text-left px-4 py-3.5 rounded-xl border-2 text-sm transition-all duration-150',
                  answers[question.id] === opt
                    ? 'bg-indigo-50 border-indigo-400 text-indigo-800 shadow-sm'
                    : 'border-gray-100 text-gray-700 hover:bg-gray-50 hover:border-gray-200'
                )}
              >
                {opt}
              </button>
            ))}
          </div>
        ) : question.type === 'true_false' ? (
          <div className="flex gap-3">
            {['True', 'False'].map((opt) => (
              <button
                key={opt}
                onClick={() => setAnswers({ ...answers, [question.id]: opt })}
                className={clsx(
                  'flex-1 px-4 py-3.5 rounded-xl border-2 text-sm font-semibold transition-all duration-150',
                  answers[question.id] === opt
                    ? 'bg-indigo-50 border-indigo-400 text-indigo-800 shadow-sm'
                    : 'border-gray-100 text-gray-700 hover:bg-gray-50 hover:border-gray-200'
                )}
              >
                {opt}
              </button>
            ))}
          </div>
        ) : question.type === 'fill_blank' ? (
          <input
            className="input w-full"
            placeholder="Type your answer..."
            value={answers[question.id] || ''}
            onChange={(e) => setAnswers({ ...answers, [question.id]: e.target.value })}
          />
        ) : (
          <textarea
            className="input w-full min-h-[120px]"
            placeholder="Write your answer..."
            value={answers[question.id] || ''}
            onChange={(e) => setAnswers({ ...answers, [question.id]: e.target.value })}
          />
        )}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setCurrentQ(Math.max(0, currentQ - 1))}
          disabled={currentQ === 0}
          className="btn-secondary disabled:opacity-50"
        >
          ← Previous
        </button>

        <span className="text-sm text-gray-500">{answeredCount}/{exam.questions.length} answered</span>

        {currentQ < exam.questions.length - 1 ? (
          <button
            onClick={() => setCurrentQ(currentQ + 1)}
            className="btn-primary"
          >
            Next →
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={submitExam.isPending}
            className="btn-success disabled:opacity-50"
          >
            {submitExam.isPending ? 'Grading...' : <><Send className="w-4 h-4 inline -mt-0.5 mr-1" />Submit Exam</>}
          </button>
        )}
      </div>

      {submitError && (
        <div className="mt-4 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
          {submitError}
          <button onClick={handleSubmit} className="ml-3 font-medium text-red-800 hover:text-red-900 underline">Retry</button>
        </div>
      )}
    </div>
  );
}
