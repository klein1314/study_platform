import type { Material, MaterialKind } from "@/types/db";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  optionalString,
  requireEnum,
  requireString,
  requireUrl,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MATERIAL_KINDS: readonly MaterialKind[] = ["link", "note"];

export async function GET(request: Request) {
  try {
    const lessonId = requireUuid(
      new URL(request.url).searchParams.get("lessonId"),
      "课时 ID",
    );

    const { data, error } = await getSupabaseAdmin()
      .from("materials")
      .select("*")
      .eq("lesson_id", lessonId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return jsonOk({ materials: (data ?? []) as Material[] });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const lessonId = requireUuid(body.lessonId, "课时 ID");
    const title = requireString(body.title, "资料标题", { max: 200 });
    const kind =
      body.kind === undefined
        ? "link"
        : requireEnum(body.kind, "资料类型", MATERIAL_KINDS);
    const rawUrl = optionalString(body.url, "资料链接", { max: 2000 }) ?? "";
    const content =
      optionalString(body.content, "资料备注", { max: 20000, trim: false }) ?? "";

    let url = "";
    if (kind === "link") {
      if (!rawUrl) {
        throw new ApiError(400, "链接资料需要填写链接地址");
      }
      url = requireUrl(rawUrl, "资料链接");
    } else if (rawUrl) {
      url = requireUrl(rawUrl, "资料链接");
    }

    const supabase = getSupabaseAdmin();
    const lessonResult = await supabase
      .from("lessons")
      .select("id")
      .eq("id", lessonId)
      .maybeSingle();

    if (lessonResult.error) throw lessonResult.error;
    if (!lessonResult.data) throw new ApiError(404, "课时不存在");

    const { data, error } = await supabase
      .from("materials")
      .insert({ lesson_id: lessonId, title, kind, url, content })
      .select("*")
      .single();

    if (error) throw error;

    return jsonOk({ material: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
