import type { AiPlanItem, AiQuestionDraft } from "@/types/api";
import type { QuestionType } from "@/types/db";

export type JsonArrayParseResult =
  | { ok: true; data: unknown[] }
  | { ok: false; error: string; raw: string };

function stripMarkdownFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

/**
 * 解析 AI 输出的 JSON 数组。
 * 允许输出被 ```json 代码块包裹，或前后带少量说明文字；失败时原样返回 raw 便于调试。
 */
export function parseJsonArray(raw: string): JsonArrayParseResult {
  const cleaned = stripMarkdownFence(raw.replace(/^\uFEFF/, ""));

  const tryParse = (text: string): unknown[] | null => {
    try {
      const parsed: unknown = JSON.parse(text);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(cleaned);
  if (direct) {
    return { ok: true, data: direct };
  }

  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start >= 0 && end > start) {
    const extracted = tryParse(cleaned.slice(start, end + 1));
    if (extracted) {
      return { ok: true, data: extracted };
    }
  }

  return {
    ok: false,
    error: "AI 返回的内容不是合法的 JSON 数组",
    raw,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTrimmedString(
  value: unknown,
  maxLength: number,
  allowEmpty = false,
): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.trim();
  if (!allowEmpty && text.length === 0) {
    return null;
  }
  if (text.length > maxLength) {
    return null;
  }
  return text;
}

function readIndex(value: unknown, optionCount: number): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    return null;
  }
  return value >= 0 && value < optionCount ? value : null;
}

function normalizeQuestionDraft(input: unknown): AiQuestionDraft | null {
  if (!isRecord(input)) {
    return null;
  }

  const typeValue = typeof input.type === "string" ? input.type.trim().toLowerCase() : "";
  const allowedTypes: QuestionType[] = ["single", "multiple", "blank", "short"];
  if (!allowedTypes.includes(typeValue as QuestionType)) {
    return null;
  }
  const type = typeValue as QuestionType;

  const prompt = readTrimmedString(input.prompt, 4000);
  if (!prompt) {
    return null;
  }

  const explanation =
    readTrimmedString(input.explanation, 4000, true) ?? "";

  let options: string[] = [];
  if (type === "single" || type === "multiple") {
    if (!Array.isArray(input.options) || input.options.length < 2 || input.options.length > 6) {
      return null;
    }

    const normalizedOptions = input.options.map((item) =>
      readTrimmedString(item, 500),
    );
    if (normalizedOptions.some((item) => item === null)) {
      return null;
    }
    options = normalizedOptions as string[];

    if (type === "single") {
      const rawAnswer = input.answer;
      const indexValue = isRecord(rawAnswer) ? rawAnswer.index : rawAnswer;
      const index = readIndex(indexValue, options.length);
      if (index === null) {
        return null;
      }
      return { type, prompt, options, answer: { index }, explanation };
    }

    const rawAnswer = input.answer;
    const rawIndexes = isRecord(rawAnswer) ? rawAnswer.indexes : rawAnswer;
    if (!Array.isArray(rawIndexes) || rawIndexes.length === 0) {
      return null;
    }

    const indexes = rawIndexes.map((item) => readIndex(item, options.length));
    if (indexes.some((item) => item === null)) {
      return null;
    }

    const deduped = Array.from(new Set(indexes as number[])).sort((a, b) => a - b);
    if (deduped.length === 0) {
      return null;
    }

    return {
      type,
      prompt,
      options,
      answer: { indexes: deduped },
      explanation,
    };
  }

  if (type === "blank") {
    const rawAnswer = input.answer;
    const textValue = isRecord(rawAnswer) ? rawAnswer.text : rawAnswer;
    const text = readTrimmedString(textValue, 1000);
    if (!text) {
      return null;
    }
    return { type, prompt, options: [], answer: { text }, explanation };
  }

  // short
  const rawAnswer = input.answer;
  const referenceValue = isRecord(rawAnswer) ? rawAnswer.reference : rawAnswer;
  const reference = readTrimmedString(referenceValue, 4000);
  if (!reference) {
    return null;
  }
  return { type, prompt, options: [], answer: { reference }, explanation };
}

/**
 * 校验并规范化 AI 生成的题目。非法项会被跳过并计入 rejected。
 */
export function normalizeQuestionDrafts(
  items: unknown[],
  maxQuestions = 20,
): { questions: AiQuestionDraft[]; rejected: number } {
  const questions: AiQuestionDraft[] = [];
  let rejected = 0;

  for (const item of items) {
    if (questions.length >= maxQuestions) {
      rejected += 1;
      continue;
    }
    const normalized = normalizeQuestionDraft(item);
    if (!normalized) {
      rejected += 1;
      continue;
    }
    questions.push(normalized);
  }

  return { questions, rejected };
}

function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

/**
 * 校验 AI 学习计划条目。
 * 元素格式：date / title / lessonTitle / estimatedMinutes。
 */
export function normalizePlanItems(
  items: unknown[],
  options: { startDate: string; endDate: string; maxItems?: number },
): { tasks: AiPlanItem[]; rejected: number } {
  const maxItems = options.maxItems ?? 180;
  const tasks: AiPlanItem[] = [];
  let rejected = 0;

  for (const item of items) {
    if (tasks.length >= maxItems) {
      rejected += 1;
      continue;
    }
    if (!isRecord(item)) {
      rejected += 1;
      continue;
    }

    const date = readTrimmedString(item.date, 20);
    if (!date || !isValidDateString(date) || date < options.startDate || date > options.endDate) {
      rejected += 1;
      continue;
    }

    const title = readTrimmedString(item.title, 240);
    if (!title) {
      rejected += 1;
      continue;
    }

    const lessonTitle =
      readTrimmedString(item.lessonTitle, 200, true) ?? "";

    const estimated = item.estimatedMinutes;
    if (
      typeof estimated !== "number" ||
      !Number.isInteger(estimated) ||
      estimated < 5 ||
      estimated > 480
    ) {
      rejected += 1;
      continue;
    }

    tasks.push({
      date,
      title,
      lessonTitle,
      estimatedMinutes: estimated,
    });
  }

  return { tasks, rejected };
}
