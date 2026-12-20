import type { QuestionAnswer, QuestionType } from "@/types/db";

export interface GradableQuestion {
  type: QuestionType;
  options: string[];
  answer: QuestionAnswer;
}

export interface GradeResult {
  isCorrect: boolean | null;
  autoGradable: boolean;
}

function normalizeText(value: string): string {
  return value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}

function normalizeIndex(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null;
}

function readSingleIndex(response: unknown): number | null {
  if (typeof response === "number") {
    return normalizeIndex(response);
  }
  if (typeof response === "object" && response !== null && "index" in response) {
    return normalizeIndex((response as { index?: unknown }).index);
  }
  return null;
}

function readIndexes(response: unknown): number[] | null {
  let raw: unknown;

  if (Array.isArray(response)) {
    raw = response;
  } else if (
    typeof response === "object" &&
    response !== null &&
    "indexes" in response
  ) {
    raw = (response as { indexes?: unknown }).indexes;
  } else {
    return null;
  }

  if (!Array.isArray(raw)) {
    return null;
  }

  const indexes = raw.map(normalizeIndex);
  if (indexes.some((item) => item === null)) {
    return null;
  }

  return Array.from(new Set(indexes as number[])).sort((a, b) => a - b);
}

function readTextResponse(response: unknown): string | null {
  if (typeof response === "string") {
    return response;
  }
  if (typeof response === "number") {
    return String(response);
  }
  if (typeof response === "object" && response !== null && "text" in response) {
    const text = (response as { text?: unknown }).text;
    return typeof text === "string" ? text : null;
  }
  return null;
}

function readAnswerTexts(answer: QuestionAnswer): string[] {
  if ("text" in answer && typeof answer.text === "string") {
    return [answer.text];
  }
  return [];
}

/**
 * 自动判分规则：
 * - single：比较选项 index
 * - multiple：比较 indexes 集合（忽略顺序与重复）
 * - blank：忽略大小写和多余空格
 * - short：不自动判，返回 null
 */
export function gradeAnswer(
  question: GradableQuestion,
  response: unknown,
): GradeResult {
  if (question.type === "short") {
    return { isCorrect: null, autoGradable: false };
  }

  if (question.type === "single") {
    const expected = readSingleIndex(question.answer);
    const received = readSingleIndex(response);
    return {
      isCorrect: expected !== null && received !== null && expected === received,
      autoGradable: true,
    };
  }

  if (question.type === "multiple") {
    const expectedRaw = "indexes" in question.answer ? question.answer.indexes : null;
    const expected = Array.isArray(expectedRaw)
      ? Array.from(new Set(expectedRaw)).sort((a, b) => a - b)
      : null;
    const received = readIndexes(response);

    const equal =
      expected !== null &&
      received !== null &&
      expected.length === received.length &&
      expected.every((value, index) => value === received[index]);

    return { isCorrect: equal, autoGradable: true };
  }

  if (question.type === "blank") {
    const received = readTextResponse(response);
    const expectedTexts = readAnswerTexts(question.answer);
    const receivedNormalized = received === null ? null : normalizeText(received);

    return {
      isCorrect:
        receivedNormalized !== null &&
        expectedTexts.some((text) => normalizeText(text) === receivedNormalized),
      autoGradable: true,
    };
  }

  // 未识别题型保守处理为不自动判分，避免把学生的答案误判为错。
  return { isCorrect: null, autoGradable: false };
}

export function isAutoGradableType(type: QuestionType): boolean {
  return type === "single" || type === "multiple" || type === "blank";
}

/** 计算 attempts.score：只以可自动判分的题目为分母。 */
export function computeScore(
  graded: Array<{ autoGradable: boolean; isCorrect: boolean | null }>,
): { score: number | null; autoGradableCount: number; correctCount: number } {
  const autoGradable = graded.filter((item) => item.autoGradable);
  const correctCount = autoGradable.filter((item) => item.isCorrect === true).length;
  const autoGradableCount = autoGradable.length;

  if (autoGradableCount === 0) {
    return { score: null, autoGradableCount, correctCount };
  }

  const score = Math.round((correctCount / autoGradableCount) * 10000) / 100;
  return { score, autoGradableCount, correctCount };
}
