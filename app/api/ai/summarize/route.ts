import { deepseekChatCompletion } from "@/lib/ai/deepseek";
import { buildSummaryMessages } from "@/lib/ai/prompts";
import { logAiUsage } from "@/lib/ai/usage";
import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { requireUuid } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface LessonForSummary {
  title: string;
  content_markdown: string;
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const lessonId = requireUuid(body.lessonId, "课时 ID");

    const lessonResult = await getSupabaseAdmin()
      .from("lessons")
      .select("title, content_markdown")
      .eq("id", lessonId)
      .maybeSingle();

    if (lessonResult.error) throw lessonResult.error;
    if (!lessonResult.data) throw new ApiError(404, "课时不存在");

    const lesson = lessonResult.data as LessonForSummary;
    if (!lesson.content_markdown || lesson.content_markdown.trim() === "") {
      throw new ApiError(400, "课时内容为空，无法生成总结");
    }

    const result = await deepseekChatCompletion({
      messages: buildSummaryMessages({
        lessonTitle: lesson.title,
        content: lesson.content_markdown,
      }),
      temperature: 0.3,
      maxTokens: 1600,
    });

    await logAiUsage({
      route: "ai/summarize",
      model: result.model,
      usage: result.usage,
    });

    return jsonOk({ summary: result.content });
  } catch (error) {
    return handleApiError(error);
  }
}
