import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hasField,
  optionalInteger,
  optionalString,
  requireString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ModuleContext {
  params: { id: string };
}

export async function PATCH(request: Request, context: ModuleContext) {
  try {
    const id = requireUuid(context.params.id, "章节 ID");
    const body = await readJson(request);
    const updates: {
      title?: string;
      description?: string;
      position?: number;
    } = {};

    if (hasField(body, "title")) {
      updates.title = requireString(body.title, "章节名称", { max: 160 });
    }
    if (hasField(body, "description")) {
      updates.description = requireString(body.description, "章节简介", {
        min: 0,
        max: 2000,
        trim: false,
      });
    }
    if (hasField(body, "position")) {
      const position = optionalInteger(body.position, "排序位置", {
        min: 0,
        max: 100000,
      });
      if (position === undefined) {
        throw new ApiError(400, "排序位置不能为空");
      }
      updates.position = position;
    }

    if (Object.keys(updates).length === 0) {
      throw new ApiError(400, "至少需要提供一个要修改的字段");
    }

    const { data, error } = await getSupabaseAdmin()
      .from("modules")
      .update(updates)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "章节不存在");

    return jsonOk({ module: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: ModuleContext) {
  try {
    const id = requireUuid(context.params.id, "章节 ID");

    const { data, error } = await getSupabaseAdmin()
      .from("modules")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0) throw new ApiError(404, "章节不存在");

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
