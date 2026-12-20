import type { Attempt, Question, Quiz } from "@/types/db";

import { ApiError, handleApiError, jsonOk } from "@/lib/http";
import { getAttemptReview, sanitizeQuestion } from "@/lib/quiz/review";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { requireUuid } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface AttemptsContext {
  params: { id: string };
}

/**
 * GET ?attemptId=xxx 查看指定作答解析；
 * 不传 attemptId 时返回最近一次已提交作答的解析。
 */
export async function GET(request: Request, context: AttemptsContext) {
  try {
    const quizId = requireUuid(context.params.id, "测验 ID");
    const rawAttemptId = new URL(request.url).searchParams.get("attemptId");
    const attemptId = rawAttemptId ? requireUuid(rawAttemptId, "作答 ID") : null;
    const supabase = getSupabaseAdmin();

    let targetAttempt: Attempt | null = null;

    if (attemptId) {
      const attemptResult = await supabase
        .from("attempts")
        .select("*")
        .eq("id", attemptId)
        .eq("quiz_id", quizId)
        .maybeSingle();

      if (attemptResult.error) throw attemptResult.error;
      if (!attemptResult.data) throw new ApiError(404, "作答记录不存在");
      targetAttempt = attemptResult.data as Attempt;
    } else {
      const attemptResult = await supabase
        .from("attempts")
        .select("*")
        .eq("quiz_id", quizId)
        .in("status", ["graded", "submitted"])
        .order("submitted_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (attemptResult.error) throw attemptResult.error;
      targetAttempt = (attemptResult.data ?? null) as Attempt | null;
    }

    if (!targetAttempt) {
      return jsonOk({ attempt: null, results: [] });
    }

    if (targetAttempt.status === "in_progress") {
      throw new ApiError(409, "该作答尚未提交，不能查看解析");
    }

    const result = await getAttemptReview(targetAttempt.id);
    if (!result) throw new ApiError(404, "作答记录不存在");

    return jsonOk(result.review);
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * 开始一次新作答，返回不含答案的题目。
 */
export async function POST(_request: Request, context: AttemptsContext) {
  try {
    const quizId = requireUuid(context.params.id, "测验 ID");
    const supabase = getSupabaseAdmin();

    const quizResult = await supabase
      .from("quizzes")
      .select("*")
      .eq("id", quizId)
      .maybeSingle();

    if (quizResult.error) throw quizResult.error;
    if (!quizResult.data) throw new ApiError(404, "测验不存在");

    const quiz = quizResult.data as Quiz;
    if (quiz.status !== "ready") {
      throw new ApiError(409, "请先确认题目并发布测验草稿，再开始答题");
    }

    const questionsResult = await supabase
      .from("questions")
      .select("*")
      .eq("quiz_id", quizId)
      .order("position", { ascending: true });

    if (questionsResult.error) throw questionsResult.error;
    const questions = (questionsResult.data ?? []) as Question[];
    if (questions.length === 0) {
      throw new ApiError(409, "测验还没有题目，无法开始答题");
    }

    const attemptResult = await supabase
      .from("attempts")
      .insert({ quiz_id: quizId, status: "in_progress" })
      .select("*")
      .single();

    if (attemptResult.error) throw attemptResult.error;

    return jsonOk(
      {
        attempt: attemptResult.data,
        questions: questions.map(sanitizeQuestion),
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
