import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  optionalInteger,
  optionalString,
  requireString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const moduleId = requireUuid(body.moduleId, "章节 ID");
    const title = requireString(body.title, "课时名称", { max: 200 });
    const contentMarkdown =
      optionalString(body.contentMarkdown, "课时内容", {
        min: 0,
        max: 200000,
        trim: false,
      }) ?? "";
    const estimatedMinutes =
      optionalInteger(body.estimatedMinutes, "预计学习时长", {
        min: 5,
        max: 600,
      }) ?? 30;
    const explicitPosition = optionalInteger(body.position, "排序位置", {
      min: 0,
      max: 100000,
    });

    const supabase = getSupabaseAdmin();

    const moduleResult = await supabase
      .from("modules")
      .select("id")
      .eq("id", moduleId)
      .maybeSingle();

    if (moduleResult.error) throw moduleResult.error;
    if (!moduleResult.data) throw new ApiError(404, "章节不存在");

    let position = explicitPosition;
    if (position === undefined) {
      const countResult = await supabase
        .from("lessons")
        .select("id", { count: "exact", head: true })
        .eq("module_id", moduleId);

      if (countResult.error) throw countResult.error;
      position = countResult.count ?? 0;
    }

    const { data, error } = await supabase
      .from("lessons")
      .insert({
        module_id: moduleId,
        title,
        content_markdown: contentMarkdown,
        estimated_minutes: estimatedMinutes,
        position,
      })
      .select("*")
      .single();

    if (error) throw error;

    return jsonOk({ lesson: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
