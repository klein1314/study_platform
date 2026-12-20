import type { Attempt, AttemptAnswer, Question } from "@/types/db";
import type { AttemptReview, SanitizedQuestion } from "@/types/api";

import { isAutoGradableType } from "@/lib/quiz/grade";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface AttemptLookupResult {
  attempt: Attempt;
  review: AttemptReview;
}

/**
 * 读取一次作答的完整解析数据。
 * 只应在 attempt 已提交/已判分后用于回看。
 */
export async function getAttemptReview(
  attemptId: string,
): Promise<AttemptLookupResult | null> {
  const supabase = getSupabaseAdmin();

  const attemptResult = await supabase
    .from("attempts")
    .select("*")
    .eq("id", attemptId)
    .maybeSingle();

  if (attemptResult.error) throw attemptResult.error;
  if (!attemptResult.data) return null;

  const attempt = attemptResult.data as Attempt;

  const [questionsResult, answersResult] = await Promise.all([
    supabase
      .from("questions")
      .select("*")
      .eq("quiz_id", attempt.quiz_id)
      .order("position", { ascending: true }),
    supabase
      .from("attempt_answers")
      .select("*")
      .eq("attempt_id", attempt.id),
  ]);

  if (questionsResult.error) throw questionsResult.error;
  if (answersResult.error) throw answersResult.error;

  const questions = (questionsResult.data ?? []) as Question[];
  const answers = (answersResult.data ?? []) as AttemptAnswer[];
  const answersByQuestion = new Map(
    answers.map((answer) => [answer.question_id, answer]),
  );

  const results = questions.map((question) => {
    const answer = answersByQuestion.get(question.id);
    return {
      questionId: question.id,
      type: question.type,
      prompt: question.prompt,
      options: question.options,
      answer: question.answer,
      explanation: question.explanation,
      response: answer?.response ?? null,
      isCorrect: answer?.is_correct ?? null,
      autoGradable: isAutoGradableType(question.type),
    };
  });

  return {
    attempt,
    review: { attempt, results },
  };
}

/** 答题前下发给前端的题目：隐藏答案与解析。 */
export function sanitizeQuestion(question: Question): SanitizedQuestion {
  return {
    id: question.id,
    quiz_id: question.quiz_id,
    type: question.type,
    prompt: question.prompt,
    options: question.options,
    position: question.position,
  };
}
