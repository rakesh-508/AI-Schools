import { useMutation, useQuery } from '@tanstack/react-query';
import api from './client';
import type {
  TokenResponse,
  Content,
  Lesson,
  Question,
  QuestionPaper,
  VerificationSummary,
  Assignment,
  Submission,
  DashboardData,
  StudentSubmissionDetail,
  LearningDNA,
  ParentDailyBrief,
  CreateAssignmentRequest,
  UpdateAssignmentRequest,
  ClassStudent,
  ExamData,
  AdminUser,
  CreateUserRequest as AdminCreateUserRequest,
  UpdateUserRequest as AdminUpdateUserRequest,
} from '../types';

// ── Auth ────────────────────────────────────────────────

export function useLogin() {
  return useMutation({
    mutationFn: async (data: { email: string; password: string }) => {
      const res = await api.post<TokenResponse>('/auth/login', data);
      localStorage.setItem('access_token', res.data.access_token);
      return res.data;
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: async (data: { email: string; password: string; full_name: string; role: string }) => {
      const res = await api.post('/auth/register', data);
      return res.data;
    },
  });
}

// ── Content ─────────────────────────────────────────────

export function useUploadContent() {
  return useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await api.post<Content>('/teacher/content/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
  });
}

export function useContentList() {
  return useQuery({
    queryKey: ['content'],
    queryFn: async () => {
      const res = await api.get<Content[]>('/teacher/content');
      return res.data;
    },
  });
}

// ── Lessons ─────────────────────────────────────────────

export function useGenerateLesson() {
  return useMutation({
    mutationFn: async (data: { content_id: string; grade: string; subject: string; duration_minutes?: number }) => {
      const res = await api.post<Lesson>('/teacher/lessons/generate', data);
      return res.data;
    },
  });
}

export function useLesson(lessonId: string) {
  return useQuery({
    queryKey: ['lesson', lessonId],
    queryFn: async () => {
      const res = await api.get<Lesson>(`/teacher/lessons/${lessonId}`);
      return res.data;
    },
    enabled: !!lessonId,
  });
}

// ── Questions ───────────────────────────────────────────

export function useTeacherPapers() {
  return useQuery({
    queryKey: ['teacher-papers'],
    queryFn: async () => {
      const res = await api.get<QuestionPaper[]>('/teacher/papers');
      return res.data;
    },
  });
}

export function useGenerateQuestions() {
  return useMutation({
    mutationFn: async (data: {
      content_id: string;
      num_questions?: number;
      question_types?: string[];
      difficulty_ratio?: Record<string, number>;
      teacher_instruction?: string;
      type_breakdown?: Record<string, number>;
    }) => {
      const res = await api.post<Question[]>('/teacher/questions/generate', data);
      return res.data;
    },
  });
}

export function useBuildPaper() {
  return useMutation({
    mutationFn: async (data: {
      content_id: string;
      title: string;
      total_marks: number;
      time_limit_min: number;
      difficulty_ratio?: Record<string, number>;
      question_ids?: string[];
    }) => {
      const res = await api.post<QuestionPaper>('/teacher/papers/build', data);
      return res.data;
    },
  });
}

export function useVerifyPaper() {
  return useMutation({
    mutationFn: async (paperId: string) => {
      const res = await api.post<VerificationSummary>(`/teacher/papers/${paperId}/verify`);
      return res.data;
    },
  });
}

export function usePublishPaper() {
  return useMutation({
    mutationFn: async (paperId: string) => {
      const res = await api.post<QuestionPaper>(`/teacher/papers/${paperId}/publish`);
      return res.data;
    },
  });
}

export function useUpdatePaper() {
  return useMutation({
    mutationFn: async ({ paperId, data }: { paperId: string; data: { title?: string; total_marks?: number; time_limit_min?: number; question_ids?: string[] } }) => {
      const res = await api.put<QuestionPaper>(`/teacher/papers/${paperId}`, data);
      return res.data;
    },
  });
}

export function useDeletePaper() {
  return useMutation({
    mutationFn: async (paperId: string) => {
      await api.delete(`/teacher/papers/${paperId}`);
    },
  });
}

export function useUpdateQuestion() {
  return useMutation({
    mutationFn: async ({ questionId, data }: { questionId: string; data: Record<string, unknown> }) => {
      const res = await api.put<Question>(`/teacher/questions/${questionId}`, data);
      return res.data;
    },
  });
}

// ── Assignments ─────────────────────────────────────────

export function useCreateAssignment() {
  return useMutation({
    mutationFn: async (data: CreateAssignmentRequest) => {
      const res = await api.post<Assignment>('/teacher/assignments', data);
      return res.data;
    },
  });
}

export function useTeacherAssignments() {
  return useQuery({
    queryKey: ['teacher-assignments'],
    queryFn: async () => {
      const res = await api.get<Assignment[]>('/teacher/assignments');
      return res.data;
    },
  });
}

export function useUpdateAssignment() {
  return useMutation({
    mutationFn: async ({ assignmentId, data }: { assignmentId: string; data: UpdateAssignmentRequest }) => {
      const res = await api.put<Assignment>(`/teacher/assignments/${assignmentId}`, data);
      return res.data;
    },
  });
}

export function useDeleteAssignment() {
  return useMutation({
    mutationFn: async (assignmentId: string) => {
      await api.delete(`/teacher/assignments/${assignmentId}`);
    },
  });
}

export function useClassStudents(classId?: string) {
  return useQuery({
    queryKey: ['class-students', classId],
    queryFn: async () => {
      const url = classId ? `/teacher/class-students?class_id=${classId}` : '/teacher/class-students';
      const res = await api.get<ClassStudent[]>(url);
      return res.data;
    },
  });
}

export function useTeacherProfile() {
  return useQuery({
    queryKey: ['teacher-profile'],
    queryFn: async () => {
      const res = await api.get<{ id: string; subject: string; classes: string[] }>('/teacher/profile');
      return res.data;
    },
  });
}

export function useSubmitExam() {
  return useMutation({
    mutationFn: async ({ assignmentId, answers, timeTaken }: {
      assignmentId: string;
      answers: Record<string, string>;
      timeTaken: number;
    }) => {
      const res = await api.post<Submission>(`/student/assignments/${assignmentId}/submit`, {
        answers,
        time_taken_min: timeTaken,
      });
      return res.data;
    },
  });
}

// ── Dashboard ───────────────────────────────────────────

export function useDashboard(assignmentId: string) {
  return useQuery({
    queryKey: ['dashboard', assignmentId],
    queryFn: async () => {
      const res = await api.get<DashboardData>(`/teacher/dashboard/${assignmentId}`);
      return res.data;
    },
    enabled: !!assignmentId,
  });
}

export function useGenerateInsights(assignmentId: string) {
  return useMutation({
    mutationFn: async () => {
      const res = await api.post(`/teacher/dashboard/${assignmentId}/generate-insights`);
      return res.data as { insights: string[]; reteach_recommendations: any[] };
    },
  });
}

export function useStudentSubmissionDetail(assignmentId: string, studentId: string) {
  return useQuery({
    queryKey: ['student-detail', assignmentId, studentId],
    queryFn: async () => {
      const res = await api.get<StudentSubmissionDetail>(`/teacher/dashboard/${assignmentId}/student/${studentId}`);
      return res.data;
    },
    enabled: !!assignmentId && !!studentId,
  });
}

// ── Learning DNA ────────────────────────────────────────

export function useLearningDNA() {
  return useQuery({
    queryKey: ['learning-dna'],
    queryFn: async () => {
      const res = await api.get<LearningDNA>('/student/learning-dna');
      return res.data;
    },
  });
}

// ── Parent ──────────────────────────────────────────────

export function useParentBrief(studentId: string) {
  return useQuery({
    queryKey: ['parent-brief', studentId],
    queryFn: async () => {
      const res = await api.get<ParentDailyBrief>(`/parent/daily-brief?student_id=${studentId}`);
      return res.data;
    },
    enabled: !!studentId,
  });
}

// ── Student ─────────────────────────────────────────────

export function useStudentAssignments() {
  return useQuery({
    queryKey: ['student-assignments'],
    queryFn: async () => {
      const res = await api.get<Assignment[]>('/student/assignments');
      return res.data;
    },
  });
}

export function useExamData(assignmentId: string) {
  return useQuery({
    queryKey: ['exam', assignmentId],
    queryFn: async () => {
      const res = await api.get<ExamData>(`/student/assignments/${assignmentId}/exam`);
      return res.data;
    },
    enabled: !!assignmentId,
  });
}

export function useCheckSubmission(assignmentId: string) {
  return useQuery({
    queryKey: ['submission-check', assignmentId],
    queryFn: async () => {
      const res = await api.get(`/student/assignments/${assignmentId}/submission`);
      return res.data as {
        has_submission: boolean;
        score?: number;
        total_marks?: number;
        percentage?: number;
        ai_feedback?: Record<string, { score: number; max_score: number; feedback: string }>;
        submitted_at?: string;
        allow_reattempt?: boolean;
        show_answers_after?: boolean;
        questions_with_answers?: { id: string; text: string; type: string; options: string[] | null; correct_answer: string; student_answer: string; marks: number }[];
      };
    },
    enabled: !!assignmentId,
  });
}

// ── Admin ───────────────────────────────────────────────

export function useAdminUsers(role?: string) {
  return useQuery({
    queryKey: ['admin-users', role],
    queryFn: async () => {
      const params = role ? `?role=${role}` : '';
      const res = await api.get<AdminUser[]>(`/admin/users${params}`);
      return res.data;
    },
  });
}

export function useAdminCreateUser() {
  return useMutation({
    mutationFn: async (data: AdminCreateUserRequest) => {
      const res = await api.post<AdminUser>('/admin/users', data);
      return res.data;
    },
  });
}

export function useAdminUpdateUser() {
  return useMutation({
    mutationFn: async ({ userId, data }: { userId: string; data: AdminUpdateUserRequest }) => {
      const res = await api.put<AdminUser>(`/admin/users/${userId}`, data);
      return res.data;
    },
  });
}

export function useAdminDeleteUser() {
  return useMutation({
    mutationFn: async (userId: string) => {
      const res = await api.delete(`/admin/users/${userId}`);
      return res.data;
    },
  });
}

export function useAdminClasses() {
  return useQuery({
    queryKey: ['admin-classes'],
    queryFn: async () => {
      const res = await api.get<import('../types').ClassOverview[]>('/admin/classes');
      return res.data;
    },
  });
}
