import type {
  Attempt,
  Course,
  Lesson,
  Module,
  Quiz,
  QuizStatus,
} from "@/types/db";
import type { QuizListItem } from "@/types/api";

import { normalizeQuestionDrafts } from "@/lib/ai/json";
import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  optionalUuid,
  requireArray,
  requireEnum,
  requireString,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QUIZ_STATUSES: readonly QuizStatus[] = ["draft", "ready"];

type LessonRef = Pick<Lesson, "id" | "module_id" | "title">;

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const [quizzesResult, attemptsResult] = await Promise.all([
      supabase.from("quizzes").select("*").order("created_at", { ascending: false }),
      supabase
        .from("attempts")
        .select("*")
        .in("status", ["graded", "submitted"])
        .order("submitted_at", { ascending: false }),
    ]);

    if (quizzesResult.error) throw quizzesResult.error;
    if (attemptsResult.error) throw attemptsResult.error;

    const quizzes = (quizzesResult.data ?? []) as Quiz[];
    const attempts = (attemptsResult.data ?? []) as Attempt[];

    const lessonIds = Array.from(
      new Set(
        quizzes
          .map((quiz) => quiz.lesson_id)
          .filter((lessonId): lessonId is string => Boolean(lessonId)),
      ),
    );

    let lessons: LessonRef[] = [];
    let modules: Array<Pick<Module, "id" | "course_id" | "title">> = [];
    let courses: Array<Pick<Course, "id" | "title">> = [];

    if (lessonIds.length > 0) {
      const lessonsResult = await supabase
        .from("lessons")
        .select("id, module_id, title")
        .in("id", lessonIds);

      if (lessonsResult.error) throw lessonsResult.error;
      lessons = (lessonsResult.data ?? []) as LessonRef[];

      const moduleIds = Array.from(new Set(lessons.map((lesson) => lesson.module_id)));
      if (moduleIds.length > 0) {
        const modulesResult = await supabase
          .from("modules")
          .select("id, course_id, title")
          .in("id", moduleIds);

        if (modulesResult.error) throw modulesResult.error;
        modules = (modulesResult.data ?? []) as Array<
          Pick<Module, "id" | "course_id" | "title">
        >;

        const courseIds = Array.from(
          new Set(modules.map((item) => item.course_id)),
        );
        if (courseIds.length > 0) {
          const coursesResult = await supabase
            .from("courses")
            .select("id, title")
            .in("id", courseIds);

          if (coursesResult.error) throw coursesResult.error;
          courses = (coursesResult.data ?? []) as Array<Pick<Course, "id" | "title">>;
        }
      }
    }

    const moduleById = new Map(modules.map((item) => [item.id, item]));
    const courseById = new Map(courses.map((course) => [course.id, course]));
    const lessonById = new Map(lessons.map((lesson) => [lesson.id, lesson]));

    const result: QuizListItem[] = quizzes.map((quiz) => {
      const lesson = quiz.lesson_id ? lessonById.get(quiz.lesson_id) : undefined;
      const moduleInfo = lesson ? moduleById.get(lesson.module_id) : undefined;
      const course = moduleInfo ? courseById.get(moduleInfo.course_id) : undefined;
      const quizAttempts = attempts.filter((attempt) => attempt.quiz_id === quiz.id);
      const latest = quizAttempts[0];

      return {
        ...quiz,
        lessonTitle: lesson?.title ?? null,
        courseTitle: course?.title ?? null,
        attemptCount: quizAttempts.length,
        lastScore: latest?.score ?? null,
        lastAttemptAt: latest?.submitted_at ?? null,
      };
    });

    return jsonOk({ quizzes: result });
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * 手动创建测验（AI 出题走 /api/ai/generate-quiz）。
 */
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const title = requireString(body.title, "测验名称", { max: 200 });
    const lessonId = optionalUuid(body.lessonId, "课时 ID");
    const status =
      body.status === undefined
        ? "draft"
        : requireEnum(body.status, "测验状态", QUIZ_STATUSES);
    const rawQuestions = requireArray(body.questions, "题目", { min: 1, max: 50 });
    const { questions, rejected } = normalizeQuestionDrafts(rawQuestions, 50);

    if (rejected > 0 || questions.length === 0) {
      throw new ApiError(400, "存在格式不正确的题目，请检查题型、选项和答案");
    }

    const supabase = getSupabaseAdmin();

    if (lessonId) {
      const lessonResult = await supabase
        .from("lessons")
        .select("id")
        .eq("id", lessonId)
        .maybeSingle();

      if (lessonResult.error) throw lessonResult.error;
      if (!lessonResult.data) throw new ApiError(404, "课时不存在");
    }

    const quizResult = await supabase
      .from("quizzes")
      .insert({ lesson_id: lessonId, title, status })
      .select("*")
      .single();

    if (quizResult.error) throw quizResult.error;
    const quiz = quizResult.data as Quiz;

    const questionRows = questions.map((question, index) => ({
      quiz_id: quiz.id,
      type: question.type,
      prompt: question.prompt,
      options: question.options,
      answer: question.answer,
      explanation: question.explanation,
      position: index,
    }));

    const questionsResult = await supabase
      .from("questions")
      .insert(questionRows)
      .select("*");

    if (questionsResult.error) {
      // 避免留下没有任何题目的空测验。
      await supabase.from("quizzes").delete().eq("id", quiz.id);
      throw questionsResult.error;
    }

    return jsonOk(
      { quiz, questions: questionsResult.data ?? [] },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
