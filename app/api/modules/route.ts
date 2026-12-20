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
    const courseId = requireUuid(body.courseId, "课程 ID");
    const title = requireString(body.title, "章节名称", { max: 160 });
    const description =
      optionalString(body.description, "章节简介", { max: 2000, trim: false }) ?? "";
    const explicitPosition = optionalInteger(body.position, "排序位置", {
      min: 0,
      max: 100000,
    });

    const supabase = getSupabaseAdmin();

    const courseResult = await supabase
      .from("courses")
      .select("id")
      .eq("id", courseId)
      .maybeSingle();

    if (courseResult.error) throw courseResult.error;
    if (!courseResult.data) throw new ApiError(404, "课程不存在");

    let position = explicitPosition;
    if (position === undefined) {
      const countResult = await supabase
        .from("modules")
        .select("id", { count: "exact", head: true })
        .eq("course_id", courseId);

      if (countResult.error) throw countResult.error;
      position = countResult.count ?? 0;
    }

    const { data, error } = await supabase
      .from("modules")
      .insert({
        course_id: courseId,
        title,
        description,
        position,
      })
      .select("*")
      .single();

    if (error) throw error;

    return jsonOk({ module: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
