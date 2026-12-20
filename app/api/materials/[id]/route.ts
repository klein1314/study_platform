import type { Material, MaterialKind } from "@/types/db";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hasField,
  optionalString,
  requireEnum,
  requireString,
  requireUrl,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MATERIAL_KINDS: readonly MaterialKind[] = ["link", "note"];

interface MaterialContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: MaterialContext) {
  try {
    const id = requireUuid(context.params.id, "资料 ID");
    const body = await readJson(request);
    const supabase = getSupabaseAdmin();

    const currentResult = await supabase
      .from("materials")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (currentResult.error) throw currentResult.error;
    if (!currentResult.data) throw new ApiError(404, "资料不存在");

    const current = currentResult.data as Material;
    const title = hasField(body, "title")
      ? requireString(body.title, "资料标题", { max: 200 })
      : current.title;
    const kind = hasField(body, "kind")
      ? requireEnum(body.kind, "资料类型", MATERIAL_KINDS)
      : current.kind;
    const rawUrl = hasField(body, "url")
      ? optionalString(body.url, "资料链接", { max: 2000 }) ?? ""
      : current.url;
    const content = hasField(body, "content")
      ? optionalString(body.content, "资料备注", { max: 20000, trim: false }) ?? ""
      : current.content;

    let url = "";
    if (kind === "link") {
      if (!rawUrl) {
        throw new ApiError(400, "链接资料需要填写链接地址");
      }
      url = requireUrl(rawUrl, "资料链接");
    } else if (rawUrl) {
      url = requireUrl(rawUrl, "资料链接");
    }

    const { data, error } = await supabase
      .from("materials")
      .update({ title, kind, url, content })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "资料不存在");

    return jsonOk({ material: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: MaterialContext) {
  try {
    const id = requireUuid(context.params.id, "资料 ID");

    const { data, error } = await getSupabaseAdmin()
      .from("materials")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0) throw new ApiError(404, "资料不存在");

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
