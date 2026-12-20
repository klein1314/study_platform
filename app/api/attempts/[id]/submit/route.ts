import type {
  Attempt,
  AttemptStatus,
  Question,
} from "@/types/db";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { computeScore, gradeAnswer } from "@/lib/quiz/grade";
import { getAttemptReview } from "@/lib/quiz/review";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  requireArray,
  requireRecord,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SubmitContext {
  params: { id: string };
}

function isValidResponse(question: Question, response: unknown): boolean {
  if (response === null || response === undefined) {
    return true;
  }

  const optionCount = Array.isArray(question.options) ? question.options.length : 0;

  if (question.type === "single") {
    return (
      typeof response === "number" &&
      Number.isInteger(response) &&
      response >= 0 &&
      response < optionCount
    );
  }

  if (question.type === "multiple") {
    if (!Array.isArray(response)) {
      return false;
    }
    const seen = new Set<number>();
    for (const item of response) {
      if (
        typeof item !== "number" ||
        !Number.isInteger(item) ||
        item < 0 ||
        item >= optionCount ||
        seen.has(item)
      ) {
        return false;
      }
      seen.add(item);
    }
    return true;
  }

  if (question.type === "blank") {
    return typeof response === "string" && response.length <= 2000;
  }

  if (question.type === "short") {
    return typeof response === "string" && response.length <= 20000;
  }

  return false;
}

export async function POST(request: Request, context: SubmitContext) {
  try {
    const attemptId = requireUuid(context.params.id, "作答 ID");
    const body = await readJson(request);
    const rawAnswers = requireArray(body.answers, "答案", { min: 0, max: 500 });

    const supabase = getSupabaseAdmin();
    const attemptResult = await supabase
      .from("attempts")
      .select("*")
      .eq("id", attemptId)
      .maybeSingle();

    if (attemptResult.error) throw attemptResult.error;
    if (!attemptResult.data) throw new ApiError(404, "作答记录不存在");

    const attempt = attemptResult.data as Attempt;
    if (attempt.status !== "in_progress") {
      throw new ApiError(409, "该作答已经提交，不能重复提交");
    }

    const questionsResult = await supabase
      .from("questions")
      .select("*")
      .eq("quiz_id", attempt.quiz_id)
      .order("position", { ascending: true });

    if (questionsResult.error) throw questionsResult.error;
    const questions = (questionsResult.data ?? []) as Question[];
    if (questions.length === 0) {
      throw new ApiError(409, "测验没有题目");
    }

    const questionById = new Map(questions.map((question) => [question.id, question]));
    const answersByQuestion = new Map<string, unknown>();

    for (const rawItem of rawAnswers) {
      const item = requireRecord(rawItem, "答案项");
      const questionId = requireUuid(item.questionId, "题目 ID");

      if (!questionById.has(questionId)) {
        throw new ApiError(400, "答案中包含不属于本测验的题目");
      }
      if (answersByQuestion.has(questionId)) {
        throw new ApiError(400, "同一道题不能提交多次答案");
      }

      const response = item.response ?? null;
      const question = questionById.get(questionId) as Question;
      if (!isValidResponse(question, response)) {
        throw new ApiError(400, "答案格式与题型不匹配");
      }

      answersByQuestion.set(questionId, response);
    }

    const gradedItems = questions.map((question) => {
      const response = answersByQuestion.get(question.id) ?? null;
      const grade = gradeAnswer(
        {
          type: question.type,
          options: question.options,
          answer: question.answer,
        },
        response,
      );
      return {
        question,
        response,
        isCorrect: grade.isCorrect,
        autoGradable: grade.autoGradable,
      };
    });

    const { score } = computeScore(gradedItems);
    const hasShort = questions.some((question) => question.type === "short");
    const nextStatus: AttemptStatus = hasShort ? "submitted" : "graded";
    const submittedAt = new Date().toISOString();

    const answerRows = gradedItems.map((item) => ({
      attempt_id: attemptId,
      question_id: item.question.id,
      response: item.response,
      is_correct: item.isCorrect,
    }));

    const answerResult = await supabase
      .from("attempt_answers")
      .upsert(answerRows, { onConflict: "attempt_id,question_id" });

    if (answerResult.error) throw answerResult.error;

    const updateResult = await supabase
      .from("attempts")
      .update({
        status: nextStatus,
        score,
        submitted_at: submittedAt,
      })
      .eq("id", attemptId)
      .eq("status", "in_progress")
      .select("*")
      .maybeSingle();

    if (updateResult.error) throw updateResult.error;
    if (!updateResult.data) {
      throw new ApiError(409, "该作答已被提交，不能重复提交");
    }

    const review = await getAttemptReview(attemptId);
    if (!review) {
      throw new ApiError(500, "生成作答解析失败");
    }

    return jsonOk(review.review);
  } catch (error) {
    return handleApiError(error);
  }
}
