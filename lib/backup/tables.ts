export interface BackupTableDefinition {
  name: string;
  columns: readonly string[];
}

/**
 * 导出/导入使用的表顺序。按外键依赖从父到子排列。
 * 倒数第一张是 push_subscriptions（独立表）。
 */
export const BACKUP_TABLES: readonly BackupTableDefinition[] = [
  {
    name: "courses",
    columns: ["id", "title", "description", "created_at", "updated_at"],
  },
  {
    name: "modules",
    columns: [
      "id",
      "course_id",
      "title",
      "description",
      "position",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "lessons",
    columns: [
      "id",
      "module_id",
      "title",
      "content_markdown",
      "estimated_minutes",
      "position",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "materials",
    columns: [
      "id",
      "lesson_id",
      "title",
      "kind",
      "url",
      "content",
      "created_at",
    ],
  },
  {
    name: "progress",
    columns: [
      "id",
      "lesson_id",
      "status",
      "study_seconds",
      "completed_at",
      "last_studied_at",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "notes",
    columns: ["id", "lesson_id", "content", "created_at", "updated_at"],
  },
  {
    name: "study_plans",
    columns: [
      "id",
      "title",
      "goal",
      "start_date",
      "end_date",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "tasks",
    columns: [
      "id",
      "plan_id",
      "lesson_id",
      "title",
      "lesson_title",
      "scheduled_date",
      "estimated_minutes",
      "completed",
      "completed_at",
      "position",
      "created_at",
    ],
  },
  {
    name: "quizzes",
    columns: [
      "id",
      "lesson_id",
      "title",
      "status",
      "created_at",
      "updated_at",
    ],
  },
  {
    name: "questions",
    columns: [
      "id",
      "quiz_id",
      "type",
      "prompt",
      "options",
      "answer",
      "explanation",
      "position",
      "created_at",
    ],
  },
  {
    name: "attempts",
    columns: [
      "id",
      "quiz_id",
      "status",
      "score",
      "started_at",
      "submitted_at",
      "created_at",
    ],
  },
  {
    name: "attempt_answers",
    columns: [
      "id",
      "attempt_id",
      "question_id",
      "response",
      "is_correct",
      "created_at",
    ],
  },
  {
    name: "ai_conversations",
    columns: ["id", "title", "created_at", "updated_at"],
  },
  {
    name: "ai_messages",
    columns: ["id", "conversation_id", "role", "content", "created_at"],
  },
  {
    name: "ai_usage",
    columns: [
      "id",
      "route",
      "model",
      "prompt_tokens",
      "completion_tokens",
      "total_tokens",
      "created_at",
    ],
  },
  {
    name: "push_subscriptions",
    columns: [
      "id",
      "endpoint",
      "p256dh",
      "auth",
      "user_agent",
      "created_at",
      "updated_at",
    ],
  },
];

export const BACKUP_TABLE_NAMES = BACKUP_TABLES.map((table) => table.name);

/** 删除时必须按外键依赖从子到父。 */
export const BACKUP_TABLES_REVERSE = [...BACKUP_TABLES].reverse();

export function getAllowedColumns(tableName: string): readonly string[] {
  const table = BACKUP_TABLES.find((item) => item.name === tableName);
  return table ? table.columns : [];
}

/** 作为 delete 过滤器，避免无过滤删除。所有表都有 uuid id 主键。 */
export const EMPTY_UUID = "00000000-0000-0000-0000-000000000000";
