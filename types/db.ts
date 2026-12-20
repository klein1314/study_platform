export type ProgressStatus = "not_started" | "in_progress" | "completed";
export type QuizStatus = "draft" | "ready";
export type AttemptStatus = "in_progress" | "graded" | "submitted";
export type QuestionType = "single" | "multiple" | "blank" | "short";
export type MaterialKind = "link" | "note";
export type AiRole = "system" | "user" | "assistant";

export interface Course {
  id: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface Module {
  id: string;
  course_id: string;
  title: string;
  description: string;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Lesson {
  id: string;
  module_id: string;
  title: string;
  content_markdown: string;
  estimated_minutes: number;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Material {
  id: string;
  lesson_id: string;
  title: string;
  kind: MaterialKind;
  url: string;
  content: string;
  created_at: string;
}

export interface Progress {
  id: string;
  lesson_id: string;
  status: ProgressStatus;
  study_seconds: number;
  completed_at: string | null;
  last_studied_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  lesson_id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface StudyPlan {
  id: string;
  title: string;
  goal: string;
  start_date: string;
  end_date: string;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  plan_id: string;
  lesson_id: string | null;
  title: string;
  lesson_title: string;
  scheduled_date: string;
  estimated_minutes: number;
  completed: boolean;
  completed_at: string | null;
  position: number;
  created_at: string;
}

export interface Quiz {
  id: string;
  lesson_id: string | null;
  title: string;
  status: QuizStatus;
  created_at: string;
  updated_at: string;
}

export type QuestionAnswer =
  | { index: number }
  | { indexes: number[] }
  | { text: string }
  | { reference: string };

export interface Question {
  id: string;
  quiz_id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  answer: QuestionAnswer;
  explanation: string;
  position: number;
  created_at: string;
}

export interface Attempt {
  id: string;
  quiz_id: string;
  status: AttemptStatus;
  score: number | null;
  started_at: string;
  submitted_at: string | null;
  created_at: string;
}

export interface AttemptAnswer {
  id: string;
  attempt_id: string;
  question_id: string;
  response: unknown;
  is_correct: boolean | null;
  created_at: string;
}

export interface AiConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  role: AiRole;
  content: string;
  created_at: string;
}

export interface AiUsage {
  id: string;
  route: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  created_at: string;
}

export interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string;
  created_at: string;
  updated_at: string;
}
