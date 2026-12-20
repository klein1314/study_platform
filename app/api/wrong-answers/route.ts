import type {
  Attempt,
  Course,
  Lesson,
  Module,
  Question,
  Quiz,
} from "@/types/db";
import type { WrongAnswerAggregate } from "@/types/api";

import { handleApiError, jsonOk } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface WrongAnswerRow {
  id: string;
  attempt_id: string;
  question_id: string;
  response: unknown;
  is_correct: boolean | null;
  created_at: string;
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const answersResult = await supabase
      .from("attempt_answers")
      .select("id, attempt_id, question_id, response, is_correct, created_at")
      .eq("is_correct", false);

    if (answersResult.error) throw answersResult.error;

    const answers = (answersResult.data ?? []) as WrongAnswerRow[];
    if (answers.length === 0) {
      const wrongAnswers: WrongAnswerAggregate[] = [];
      return jsonOk({ wrongAnswers });
    }

    const attemptIds = Array.from(new Set(answers.map((item) => item.attempt_id)));
    const questionIds = Array.from(new Set(answers.map((item) => item.question_id)));

    const [attemptsResult, questionsResult] = await Promise.all([
      supabase
        .from("attempts")
        .select("id, quiz_id, status, score, started_at, submitted_at, created_at")
        .in("id", attemptIds),
      supabase
        .from("questions")
        .select("id, quiz_id, type, prompt, options, answer, explanation, position, created_at")
        .in("id", questionIds),
    ]);

    if (attemptsResult.error) throw attemptsResult.error;
    if (questionsResult.error) throw questionsResult.error;

    const attempts = (attemptsResult.data ?? []) as Attempt[];
    const questions = (questionsResult.data ?? []) as Question[];

    const quizIds = Array.from(new Set(questions.map((question) => question.quiz_id)));
    let quizzes: Quiz[] = [];
    if (quizIds.length > 0) {
      const quizzesResult = await supabase
        .from("quizzes")
        .select("id, lesson_id, title, status, created_at, updated_at")
        .in("id", quizIds);

      if (quizzesResult.error) throw quizzesResult.error;
      quizzes = (quizzesResult.data ?? []) as Quiz[];
    }

    const lessonIds = Array.from(
      new Set(
        quizzes
          .map((quiz) => quiz.lesson_id)
          .filter((lessonId): lessonId is string => Boolean(lessonId)),
      ),
    );

    let lessons: Lesson[] = [];
    if (lessonIds.length > 0) {
      const lessonsResult = await supabase
        .from("lessons")
        .select("id, module_id, title, content_markdown, estimated_minutes, position, created_at, updated_at")
        .in("id", lessonIds);

      if (lessonsResult.error) throw lessonsResult.error;
      lessons = (lessonsResult.data ?? []) as Lesson[];
    }

    const moduleIds = Array.from(new Set(lessons.map((lesson) => lesson.module_id)));
    let modules: Module[] = [];
    if (moduleIds.length > 0) {
      const modulesResult = await supabase
        .from("modules")
        .select("id, course_id, title, description, position, created_at, updated_at")
        .in("id", moduleIds);

      if (modulesResult.error) throw modulesResult.error;
      modules = (modulesResult.data ?? []) as Module[];
    }

    const courseIds = Array.from(
      new Set(modules.map((item) => item.course_id)),
    );
    let courses: Course[] = [];
    if (courseIds.length > 0) {
      const coursesResult = await supabase
        .from("courses")
        .select("id, title, description, created_at, updated_at")
        .in("id", courseIds);

      if (coursesResult.error) throw coursesResult.error;
      courses = (coursesResult.data ?? []) as Course[];
    }

    const attemptById = new Map(attempts.map((attempt) => [attempt.id, attempt]));
    const questionById = new Map(questions.map((question) => [question.id, question]));
    const quizById = new Map(quizzes.map((quiz) => [quiz.id, quiz]));
    const lessonById = new Map(lessons.map((lesson) => [lesson.id, lesson]));
    const moduleById = new Map(modules.map((item) => [item.id, item]));
    const courseById = new Map(courses.map((course) => [course.id, course]));

    const grouped = new Map<string, WrongAnswerAggregate>();

    for (const answer of answers) {
      const question = questionById.get(answer.question_id);
      if (!question) {
        continue;
      }

      const attempt = attemptById.get(answer.attempt_id);
      const quiz = quizById.get(question.quiz_id);
      const lesson = quiz?.lesson_id ? lessonById.get(quiz.lesson_id) : undefined;
      const moduleInfo = lesson ? moduleById.get(lesson.module_id) : undefined;
      const course = moduleInfo ? courseById.get(moduleInfo.course_id) : undefined;
      const wrongAt = attempt?.submitted_at ?? answer.created_at;

      const existing = grouped.get(question.id);
      if (existing) {
        existing.wrongCount += 1;
        if (wrongAt > existing.lastWrongAt) {
          existing.lastWrongAt = wrongAt;
          existing.lastResponse = answer.response;
        }
        continue;
      }

      grouped.set(question.id, {
        questionId: question.id,
        prompt: question.prompt,
        type: question.type,
        options: question.options,
        answer: question.answer,
        explanation: question.explanation,
        quizId: question.quiz_id,
        quizTitle: quiz?.title ?? "",
        lessonId: lesson?.id ?? null,
        lessonTitle: lesson?.title ?? null,
        courseId: course?.id ?? null,
        courseTitle: course?.title ?? null,
        wrongCount: 1,
        lastWrongAt: wrongAt,
        lastResponse: answer.response,
      });
    }

    const wrongAnswers = Array.from(grouped.values()).sort(
      (a, b) =>
        b.wrongCount - a.wrongCount ||
        b.lastWrongAt.localeCompare(a.lastWrongAt),
    );

    return jsonOk({ wrongAnswers });
  } catch (error) {
    return handleApiError(error);
  }
}
