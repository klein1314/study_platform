import type {
  AttemptStatus,
  ProgressStatus,
  QuestionAnswer,
  QuestionType,
} from "@/types/db";

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function formatStudySeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  if (safe < 60) {
    return `${safe} 秒`;
  }

  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);

  if (hours > 0) {
    return minutes > 0 ? `${hours} 小时 ${minutes} 分钟` : `${hours} 小时`;
  }
  return `${minutes} 分钟`;
}

/** 用于统计卡片等空间有限的位置，显示更简短。 */
export function formatStudyTimeCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  if (safe >= 3600) {
    const hours = safe / 3600;
    return `${hours >= 10 ? Math.round(hours) : hours.toFixed(1)} 小时`;
  }
  return `${Math.floor(safe / 60)} 分钟`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function localDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** 今天（浏览器本地时区）。 */
export function todayLocalDate(): string {
  return localDateString(new Date());
}

export function addDaysLocal(dateString: string, days: number): string {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, (month || 1) - 1, day || 1);
  date.setDate(date.getDate() + days);
  return localDateString(date);
}

export function formatDateCN(dateString: string): string {
  if (!dateString) {
    return "";
  }
  const dateKey = dateString.slice(0, 10);
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!year || !month || !day) {
    return dateString;
  }
  return `${year}年${month}月${day}日`;
}

export function formatShortDate(dateString: string): string {
  if (!dateString) {
    return "";
  }
  const dateKey = dateString.slice(0, 10);
  const [, month, day] = dateKey.split("-").map(Number);
  if (!month || !day) {
    return dateString;
  }
  return `${month}月${day}日`;
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${month}月${day}日 ${hours}:${minutes}`;
}

export function formatPercent(value: number, digits = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(digits)}%`;
}

export function formatScore(score: number | null | undefined): string {
  return typeof score === "number" && Number.isFinite(score)
    ? `${Number(score.toFixed(1))} 分`
    : "—";
}

export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes || 0));
  if (safe >= 60) {
    const hours = Math.floor(safe / 60);
    const rest = safe % 60;
    return rest > 0 ? `${hours} 小时 ${rest} 分钟` : `${hours} 小时`;
  }
  return `${safe} 分钟`;
}

export const PROGRESS_LABELS: Record<ProgressStatus, string> = {
  not_started: "未开始",
  in_progress: "学习中",
  completed: "已完成",
};

export const ATTEMPT_STATUS_LABELS: Record<AttemptStatus, string> = {
  in_progress: "答题中",
  graded: "已判分",
  submitted: "待自评",
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single: "单选",
  multiple: "多选",
  blank: "填空",
  short: "简答",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatOptionLabel(index: number, options: string[]): string {
  if (!Number.isInteger(index) || index < 0) {
    return "—";
  }
  const letter = String.fromCharCode(65 + index);
  const text = options[index];
  return text ? `${letter}. ${text}` : letter;
}

/** 用于展示正确答案。 */
export function formatAnswerText(
  type: QuestionType,
  options: string[],
  answer: QuestionAnswer | null | undefined,
): string {
  if (!answer) {
    return "—";
  }

  if (type === "single" && "index" in answer) {
    return formatOptionLabel(answer.index, options);
  }
  if (type === "multiple" && "indexes" in answer) {
    return answer.indexes.map((index) => formatOptionLabel(index, options)).join("；");
  }
  if (type === "blank" && "text" in answer) {
    return answer.text || "—";
  }
  if (type === "short" && "reference" in answer) {
    return answer.reference || "—";
  }

  return "—";
}

/** 用于展示学生提交的答案（可处理未作答）。 */
export function formatResponseText(
  type: QuestionType,
  options: string[],
  response: unknown,
): string {
  if (response === null || response === undefined) {
    return "未作答";
  }

  if (type === "single") {
    let index: number | null = null;
    if (typeof response === "number") {
      index = response;
    } else if (isRecord(response) && typeof response.index === "number") {
      index = response.index;
    }
    return index === null ? "未作答" : formatOptionLabel(index, options);
  }

  if (type === "multiple") {
    let indexes: unknown = null;
    if (Array.isArray(response)) {
      indexes = response;
    } else if (isRecord(response) && Array.isArray(response.indexes)) {
      indexes = response.indexes;
    }

    if (!Array.isArray(indexes) || indexes.length === 0) {
      return "未作答";
    }

    const labels = indexes
      .filter((item): item is number => typeof item === "number")
      .sort((a, b) => a - b)
      .map((index) => formatOptionLabel(index, options));

    return labels.length > 0 ? labels.join("；") : "未作答";
  }

  if (type === "blank" || type === "short") {
    let text: string | null = null;
    if (typeof response === "string") {
      text = response;
    } else if (isRecord(response) && typeof response.text === "string") {
      text = response.text;
    }

    if (text === null || text.trim() === "") {
      return "未作答";
    }
    return text;
  }

  return String(response);
}
