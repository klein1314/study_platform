import { deepseekChatCompletion } from "@/lib/ai/deepseek";
import {
  normalizeQuestionDrafts,
  parseJsonArray,
} from "@/lib/ai/json";
import { buildQuizMessages } from "@/lib/ai/prompts";
import { logAiUsage } from "@/lib/ai/usage";
import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  optionalInteger,
  requireEnum,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const DIFFICULTIES = ["easy", "medium", "hard"] as const;

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const lessonId = requireUuid(body.lessonId, "课时 ID");
    const count =
      optionalInteger(body.count, "题目数量", { min: 3, max: 15 }) ?? 5;
    const difficulty =
      body.difficulty === undefined
        ? "medium"
        : requireEnum(body.difficulty, "难度", DIFFICULTIES);

    const supabase = getSupabaseAdmin();
    const lessonResult = await supabase
      .from("lessons")
      .select("id, title, content_markdown")
      .eq("id", lessonId)
      .maybeSingle();

    if (lessonResult.error) throw lessonResult.error;
    if (!lessonResult.data) throw new ApiError(404, "课时不存在");

    const lesson = lessonResult.data as {
      id: string;
      title: string;
      content_markdown: string;
    };

    if (!lesson.content_markdown || lesson.content_markdown.trim() === "") {
      throw new ApiError(400, "课时内容为空，无法生成测验");
    }

    const result = await deepseekChatCompletion({
      messages: buildQuizMessages({
        lessonTitle: lesson.title,
        content: lesson.content_markdown,
        count,
        difficulty,
      }),
      temperature: 0.4,
      maxTokens: 3000,
    });

    await logAiUsage({
      route: "ai/generate-quiz",
      model: result.model,
      usage: result.usage,
    });

    const parsed = parseJsonArray(result.content);
    if (!parsed.ok) {
      throw new ApiError(502, parsed.error, parsed.raw);
    }

    const { questions, rejected } = normalizeQuestionDrafts(parsed.data, count);
    if (questions.length === 0) {
      throw new ApiError(
        502,
        "AI 返回的题目格式不正确，请重试",
        result.content,
      );
    }

    const baseTitle =
      lesson.title.length > 185 ? lesson.title.slice(0, 185) : lesson.title;
    const quizTitle = `${baseTitle} · AI 测验`;

    const quizResult = await supabase
      .from("quizzes")
      .insert({
        lesson_id: lesson.id,
        title: quizTitle,
        status: "draft",
      })
      .select("*")
      .single();

    if (quizResult.error) throw quizResult.error;
    const quiz = quizResult.data as { id: string };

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
      await supabase.from("quizzes").delete().eq("id", quiz.id);
      throw questionsResult.error;
    }

    return jsonOk(
      {
        quiz: quizResult.data,
        questions: questionsResult.data ?? [],
        rejected,
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
