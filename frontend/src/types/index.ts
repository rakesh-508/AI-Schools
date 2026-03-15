// ── Auth ────────────────────────────────────────────────
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  role: 'teacher' | 'student' | 'parent' | 'admin';
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user_id: string;
  role: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
}

// ── Content ─────────────────────────────────────────────
export interface Content {
  id: string;
  title: string;
  file_type: string;
  subject: string;
  grade: string;
  concepts: string[];
  created_at: string;
}

// ── Lesson ──────────────────────────────────────────────
export interface Lesson {
  id: string;
  title: string;
  subject: string;
  grade: string;
  objectives: string[];
  warmup_activity: string | null;
  explanation: string | null;
  activities: Activity[];
  time_allocation: Record<string, number>;
  differentiation: {
    weak?: string;
    average?: string;
    advanced?: string;
  };
  exit_ticket: ExitTicketQuestion[];
  status: string;
  created_at: string;
}

export interface Activity {
  name: string;
  description: string;
  duration_min: number;
}

export interface ExitTicketQuestion {
  question: string;
  expected_answer: string;
}

// ── Questions ───────────────────────────────────────────
export type QuestionType = 'mcq' | 'short_answer' | 'long_answer' | 'true_false' | 'fill_blank';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  options: string[] | null;
  correct_answer: string;
  explanation: string | null;
  difficulty: Difficulty;
  marks: number;
  bloom_level: string;
  topic: string;
  ai_verified: boolean;
  verification_log: Record<string, unknown> | null;
}

export interface QuestionPaper {
  id: string;
  title: string;
  subject: string;
  grade: string;
  total_marks: number;
  time_limit_min: number;
  difficulty_ratio: Record<string, number>;
  questions: Question[];
  verification_summary: VerificationSummary | null;
  status: string;
  created_at: string;
}

export interface VerificationSummary {
  verified_correct: number;
  flagged: number;
  flags: VerificationFlag[];
  topic_coverage_pct: number;
  marks_balance: string;
  overall_quality: string;
}

export interface VerificationFlag {
  question_index: number;
  issue: string;
  severity: 'warning' | 'error';
  suggestion: string;
}

// ── Assignments ─────────────────────────────────────────
export interface Assignment {
  id: string;
  title: string;
  paper_id: string;
  class_ids: string[];
  deadline: string;
  is_timed: boolean;
  time_limit_min: number;
  is_graded: boolean;
  show_answers_after: boolean;
  randomize_questions: boolean;
  randomize_options: boolean;
  allow_reattempt: boolean;
  reattempt_class_ids: string[];
  reattempt_student_ids: string[];
  status: string;
  created_at: string;
}

export interface CreateAssignmentRequest {
  title: string;
  paper_id: string;
  class_ids: string[];
  deadline: string;
  is_timed: boolean;
  time_limit_min: number;
  is_graded: boolean;
  show_answers_after: boolean;
  randomize_questions: boolean;
  randomize_options: boolean;
  allow_reattempt: boolean;
  reattempt_class_ids: string[];
  reattempt_student_ids: string[];
  adaptive_settings?: Record<string, unknown>;
}

export interface UpdateAssignmentRequest {
  title?: string;
  class_ids?: string[];
  deadline?: string;
  is_timed?: boolean;
  time_limit_min?: number;
  is_graded?: boolean;
  show_answers_after?: boolean;
  randomize_questions?: boolean;
  randomize_options?: boolean;
  allow_reattempt?: boolean;
  reattempt_class_ids?: string[];
  reattempt_student_ids?: string[];
}

export interface ClassStudent {
  id: string;
  user_id: string;
  name: string;
  email: string;
  class_id: string;
  grade: string;
  section: string;
}

export interface Submission {
  id: string;
  student_id: string;
  score: number | null;
  total_marks: number | null;
  percentage: number | null;
  ai_feedback: Record<string, QuestionFeedback> | null;
  time_taken_min: number | null;
  status: string;
  submitted_at: string | null;
  questions_with_answers?: QuestionWithAnswer[] | null;
}

export interface QuestionWithAnswer {
  id: string;
  text: string;
  type: string;
  options: string[] | null;
  correct_answer: string;
  student_answer: string;
  marks: number;
}

export interface QuestionFeedback {
  score: number;
  max_score: number;
  feedback: string;
}

// ── Dashboard ───────────────────────────────────────────
export interface DashboardMetrics {
  class_average: number;
  total_submitted: number;
  total_students: number;
  pending: number;
  top_score: number;
  top_scorer_name: string;
  need_help_count: number;
  avg_time_min: number;
  ai_graded_pct: number;
}

export interface StudentScore {
  student_id: string;
  student_name: string;
  initials: string;
  score: number;
  total_marks: number;
  percentage: number;
  status: string;
  time_taken_min: number | null;
}

export interface QuestionAnalysis {
  question_id: string;
  question_num: number;
  question_text: string;
  correct_pct: number;
  status: string;
}

export interface StudentBasic {
  student_id: string;
  student_name: string;
  initials: string;
  class_id: string;
}

export interface DashboardData {
  assignment_id: string;
  metrics: DashboardMetrics;
  student_scores: StudentScore[];
  not_submitted_students: StudentBasic[];
  question_analysis: QuestionAnalysis[];
  ai_insights: string[];
  reteach_recommendations: ReteachRecommendation[];
}

export interface ReteachRecommendation {
  topic: string;
  reason: string;
  suggested_activity: string;
  time_needed_min: number;
}

// ── Student Submission Detail ───────────────────────────
export interface QuestionDetail {
  question_id: string;
  question_num: number;
  question_text: string;
  question_type: string;
  options: string[] | null;
  correct_answer: string;
  student_answer: string;
  marks: number;
  score: number;
  max_score: number;
  feedback: string;
}

export interface StudentSubmissionDetail {
  student_id: string;
  student_name: string;
  assignment_id: string;
  submission_id: string;
  score: number;
  total_marks: number;
  percentage: number;
  time_taken_min: number | null;
  submitted_at: string | null;
  questions: QuestionDetail[];
  overall_feedback: string;
}

// ── Learning DNA ────────────────────────────────────────
export interface LearningDNA {
  student_id: string;
  learning_style: string | null;
  strengths: string[];
  weaknesses: string[];
  topic_mastery: Record<string, number>;
  engagement_score: number;
  preferred_format: string | null;
  career_interests: string[];
}

// ── Parent ──────────────────────────────────────────────
export interface ParentDailyBrief {
  student_name: string;
  date: string;
  summary: string;
  achievements: string[];
  struggles: { topic: string; suggestion: string; video_url?: string }[];
  action_for_parent: string;
  overall_mood: string;
}

// ── Exam ────────────────────────────────────────────────
export interface ExamQuestion {
  id: string;
  type: QuestionType;
  text: string;
  marks: number;
  options: string[] | null;
}

export interface ExamData {
  assignment_id: string;
  title: string;
  subject: string;
  grade: string;
  total_marks: number;
  time_limit_min: number | null;
  is_timed: boolean;
  show_answers_after: boolean;
  allow_reattempt: boolean;
  reattempt_class_ids: string[];
  reattempt_student_ids: string[];
  questions: ExamQuestion[];
}

// ── Admin ───────────────────────────────────────────────
export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  grade?: string | null;
  section?: string | null;
  subject?: string | null;
  classes?: string[] | null;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  full_name: string;
  role: string;
  grade?: string;
  section?: string;
  subject?: string;
  classes?: string[];
}

export interface UpdateUserRequest {
  full_name?: string;
  email?: string;
  is_active?: boolean;
  grade?: string;
  section?: string;
  subject?: string;
  classes?: string[];
}

export interface AdminClassTeacher {
  id: string;
  full_name: string;
  email: string;
  subject: string;
}

export interface AdminClassStudent {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  is_active: boolean;
}

export interface ClassOverview {
  class_id: string;
  grade: string;
  section: string;
  student_count: number;
  teacher_count: number;
  assignment_count: number;
  students: AdminClassStudent[];
  teachers: AdminClassTeacher[];
}
