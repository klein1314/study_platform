import type {
  Attempt,
  Lesson,
  Material,
  Note,
  Progress,
  Quiz,
} from "@/types/db";
import type { LessonDetail, QuizListItem } from "@/types/api";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hasField,
  isRecord,
  requireInteger,
  requireString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface LessonContext {
  params: { id: string };
}

function firstRelation(value: unknown): Record<string, unknown> | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  return isRecord(candidate) ? candidate : null;
}

export async function GET(_request: Request, context: LessonContext) {
  try {
    const id = requireUuid(context.params.id, "课时 ID");
    const supabase = getSupabaseAdmin();

    const lessonResult = await supabase
      .from("lessons")
      .select(
        "*, module:modules(id, title, course_id, course:courses(id, title))",
      )
      .eq("id", id)
      .maybeSingle();

    if (lessonResult.error) throw lessonResult.error;
    if (!lessonResult.data) throw new ApiError(404, "课时不存在");

    const row = lessonResult.data as unknown as Lesson & { module?: unknown };
    const moduleRelation = firstRelation(row.module);
    const courseRelation = firstRelation(moduleRelation?.course);

    if (!moduleRelation || !courseRelation) {
      throw new ApiError(404, "课时所属的章节或课程不存在");
    }

    const lesson: Lesson = {
      id: row.id,
      module_id: row.module_id,
      title: row.title,
      content_markdown: row.content_markdown,
      estimated_minutes: row.estimated_minutes,
      position: row.position,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };

    const moduleInfo = {
      id: String(moduleRelation.id),
      title: String(moduleRelation.title),
      course_id: String(moduleRelation.course_id),
    };
    const course = {
      id: String(courseRelation.id),
      title: String(courseRelation.title),
    };

    const [materialsResult, progressResult, notesResult, quizzesResult] =
      await Promise.all([
        supabase
          .from("materials")
          .select("*")
          .eq("lesson_id", id)
          .order("created_at", { ascending: true }),
        supabase.from("progress").select("*").eq("lesson_id", id).maybeSingle(),
        supabase
          .from("notes")
          .select("*")
          .eq("lesson_id", id)
          .order("created_at", { ascending: false }),
        supabase
          .from("quizzes")
          .select("*")
          .eq("lesson_id", id)
          .order("created_at", { ascending: false }),
      ]);

    if (materialsResult.error) throw materialsResult.error;
    if (progressResult.error) throw progressResult.error;
    if (notesResult.error) throw notesResult.error;
    if (quizzesResult.error) throw quizzesResult.error;

    const materials = (materialsResult.data ?? []) as Material[];
    const progress = (progressResult.data ?? null) as Progress | null;
    const notes = (notesResult.data ?? []) as Note[];
    const quizzes = (quizzesResult.data ?? []) as Quiz[];

    let attempts: Attempt[] = [];
    if (quizzes.length > 0) {
      const attemptsResult = await supabase
        .from("attempts")
        .select("*")
        .in(
          "quiz_id",
          quizzes.map((quiz) => quiz.id),
        )
        .in("status", ["graded", "submitted"])
        .order("submitted_at", { ascending: false });

      if (attemptsResult.error) throw attemptsResult.error;
      attempts = (attemptsResult.data ?? []) as Attempt[];
    }

    const quizList: QuizListItem[] = quizzes.map((quiz) => {
      const quizAttempts = attempts.filter((attempt) => attempt.quiz_id === quiz.id);
      const latest = quizAttempts[0];

      return {
        ...quiz,
        lessonTitle: lesson.title,
        courseTitle: course.title,
        attemptCount: quizAttempts.length,
        lastScore: latest?.score ?? null,
        lastAttemptAt: latest?.submitted_at ?? null,
      };
    });

    const detail: LessonDetail = {
      lesson,
      module: moduleInfo,
      course,
      materials,
      progress,
      notes,
      quizzes: quizList,
    };

    return jsonOk(detail);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: LessonContext) {
  try {
    const id = requireUuid(context.params.id, "课时 ID");
    const body = await readJson(request);
    const updates: {
      title?: string;
      content_markdown?: string;
      estimated_minutes?: number;
    } = {};

    if (hasField(body, "title")) {
      updates.title = requireString(body.title, "课时名称", { max: 200 });
    }
    if (hasField(body, "contentMarkdown")) {
      updates.content_markdown = requireString(body.contentMarkdown, "课时内容", {
        min: 0,
        max: 200000,
        trim: false,
      });
    }
    if (hasField(body, "estimatedMinutes")) {
      updates.estimated_minutes = requireInteger(body.estimatedMinutes, "预计学习时长", {
        min: 5,
        max: 600,
      });
    }

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, "至少需要提供一个要修改的字段");
    }

    const { data, error } = await getSupabaseAdmin()
      .from("lessons")
      .update(updates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "课时不存在");

    return jsonOk({ lesson: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: LessonContext) {
  try {
    const id = requireUuid(context.params.id, "课时 ID");

    const { data, error } = await getSupabaseAdmin()
      .from("lessons")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0) throw new ApiError(404, "课时不存在");

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
