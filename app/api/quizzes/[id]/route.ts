import type {
  Attempt,
  Question,
  Quiz,
  QuizStatus,
} from "@/types/db";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { sanitizeQuestion } from "@/lib/quiz/review";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hasField,
  requireEnum,
  requireString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QUIZ_STATUSES: readonly QuizStatus[] = ["draft", "ready"];

interface QuizContext {
  params: { id: string };
}

export async function GET(_request: Request, context: QuizContext) {
  try {
    const id = requireUuid(context.params.id, "测验 ID");
    const supabase = getSupabaseAdmin();

    const [quizResult, questionsResult] = await Promise.all([
      supabase.from("quizzes").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("questions")
        .select("*")
        .eq("quiz_id", id)
        .order("position", { ascending: true }),
    ]);

    if (quizResult.error) throw quizResult.error;
    if (questionsResult.error) throw questionsResult.error;
    if (!quizResult.data) throw new ApiError(404, "测验不存在");

    const quiz = quizResult.data as Quiz;
    const questions = (questionsResult.data ?? []) as Question[];

    let lessonTitle: string | null = null;
    let courseTitle: string | null = null;

    if (quiz.lesson_id) {
      const lessonResult = await supabase
        .from("lessons")
        .select("id, module_id, title")
        .eq("id", quiz.lesson_id)
        .maybeSingle();

      if (lessonResult.error) throw lessonResult.error;

      if (lessonResult.data) {
        lessonTitle = lessonResult.data.title as string;
        const moduleResult = await supabase
          .from("modules")
          .select("id, course_id")
          .eq("id", lessonResult.data.module_id as string)
          .maybeSingle();

        if (moduleResult.error) throw moduleResult.error;

        if (moduleResult.data) {
          const courseResult = await supabase
            .from("courses")
            .select("id, title")
            .eq("id", moduleResult.data.course_id as string)
            .maybeSingle();

          if (courseResult.error) throw courseResult.error;
          courseTitle = (courseResult.data?.title as string | undefined) ?? null;
        }
      }
    }

    const attemptResult = await supabase
      .from("attempts")
      .select("*")
      .eq("quiz_id", id)
      .in("status", ["graded", "submitted"])
      .order("submitted_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (attemptResult.error) throw attemptResult.error;
    const latestAttempt = (attemptResult.data ?? null) as Attempt | null;

    // 草稿用于确认题目：返回答案与解析。
    // 已发布测验在作答前不返回答案，提交后再由 attempts 接口返回解析。
    const payloadQuestions =
      quiz.status === "draft" ? questions : questions.map(sanitizeQuestion);

    return jsonOk({
      quiz,
      lessonTitle,
      courseTitle,
      questions: payloadQuestions,
      latestAttempt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: QuizContext) {
  try {
    const id = requireUuid(context.params.id, "测验 ID");
    const body = await readJson(request);
    const updates: { title?: string; status?: QuizStatus } = {};

    if (hasField(body, "title")) {
      updates.title = requireString(body.title, "测验名称", { max: 200 });
    }
    if (hasField(body, "status")) {
      updates.status = requireEnum(body.status, "测验状态", QUIZ_STATUSES);
    }

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, "至少需要提供一个要修改的字段");
    }

    const { data, error } = await getSupabaseAdmin()
      .from("quizzes")
      .update(updates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "测验不存在");

    return jsonOk({ quiz: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: QuizContext) {
  try {
    const id = requireUuid(context.params.id, "测验 ID");

    const { data, error } = await getSupabaseAdmin()
      .from("quizzes")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0) throw new ApiError(404, "测验不存在");

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
