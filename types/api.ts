import type {
  Attempt,
  AttemptStatus,
  MaterialKind,
  Note,
  Progress,
  Question,
  QuestionType,
  Task,
  Quiz,
  StudyPlan,
  Course,
  Module,
  Lesson,
  Material,
} from "@/types/db";

export interface ApiErrorBody {
  error: string;
  raw?: string;
}

export interface StatsSummary {
  totalLessons: number;
  completedLessons: number;
  completionRate: number;
  totalStudySeconds: number;
  quizAttempts: number;
  averageScore: number | null;
}

export interface QuizAttemptSummary {
  id: string;
  status: AttemptStatus;
  score: number | null;
  started_at: string;
  submitted_at: string | null;
}

export interface QuizListItem extends Quiz {
  lessonTitle: string | null;
  courseTitle: string | null;
  attemptCount: number;
  lastScore: number | null;
  lastAttemptAt: string | null;
}

export interface QuizDetail {
  quiz: Quiz;
  lessonTitle: string | null;
  courseTitle: string | null;
  questions: Question[];
  latestAttempt: QuizAttemptSummary | null;
}

export interface SanitizedQuestion {
  id: string;
  quiz_id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  position: number;
}

export interface QuizReviewItem {
  questionId: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  answer: Question["answer"];
  explanation: string;
  response: unknown;
  isCorrect: boolean | null;
  autoGradable: boolean;
}

export interface AttemptReview {
  attempt: Attempt;
  results: QuizReviewItem[];
}

export interface AiQuestionDraft {
  type: QuestionType;
  prompt: string;
  options: string[];
  answer: Question["answer"];
  explanation: string;
}

export interface AiPlanItem {
  date: string;
  title: string;
  lessonTitle: string;
  estimatedMinutes: number;
}

export interface BackupPayload {
  app: "study-pwa";
  version: 1;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

export interface WrongAnswerAggregate {
  questionId: string;
  prompt: string;
  type: QuestionType;
  options: string[];
  answer: Question["answer"];
  explanation: string;
  quizId: string;
  quizTitle: string;
  lessonId: string | null;
  lessonTitle: string | null;
  courseId: string | null;
  courseTitle: string | null;
  wrongCount: number;
  lastWrongAt: string;
  lastResponse: unknown;
}

export interface CourseListItem extends Course {
  moduleCount: number;
  lessonCount: number;
  completedCount: number;
  progressPercent: number;
}

export interface LessonWithProgress extends Lesson {
  progress: Progress | null;
}

export interface ModuleWithLessons extends Module {
  lessons: LessonWithProgress[];
}

export interface CourseDetail extends Course {
  modules: ModuleWithLessons[];
}

export interface LessonDetail {
  lesson: Lesson;
  module: Pick<Module, "id" | "title" | "course_id">;
  course: Pick<Course, "id" | "title">;
  materials: Material[];
  progress: Progress | null;
  notes: Note[];
  quizzes: QuizListItem[];
}

export interface MaterialInput {
  title: string;
  kind: MaterialKind;
  url: string;
  content: string;
}

export interface PlanWithTasks extends StudyPlan {
  tasks: Task[];
}

export interface TaskListResponse {
  tasks: Task[];
}
