import type { Note } from "@/types/db";

import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  requireString,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const lessonId = requireUuid(
      new URL(request.url).searchParams.get("lessonId"),
      "课时 ID",
    );

    const { data, error } = await getSupabaseAdmin()
      .from("notes")
      .select("*")
      .eq("lesson_id", lessonId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return jsonOk({ notes: (data ?? []) as Note[] });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    const lessonId = requireUuid(body.lessonId, "课时 ID");
    const content = requireString(body.content, "笔记内容", {
      max: 20000,
      trim: false,
    });

    const supabase = getSupabaseAdmin();
    const lessonResult = await supabase
      .from("lessons")
      .select("id")
      .eq("id", lessonId)
      .maybeSingle();

    if (lessonResult.error) throw lessonResult.error;
    if (!lessonResult.data) throw new ApiError(404, "课时不存在");

    const { data, error } = await supabase
      .from("notes")
      .insert({ lesson_id: lessonId, content })
      .select("*")
      .single();

    if (error) throw error;

    return jsonOk({ note: data }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJson(request);
    const id = requireUuid(body.id, "笔记 ID");
    const content = requireString(body.content, "笔记内容", {
      max: 20000,
      trim: false,
    });

    const { data, error } = await getSupabaseAdmin()
      .from("notes")
      .update({ content })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError(404, "笔记不存在");

    return jsonOk({ note: data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const id = requireUuid(new URL(request.url).searchParams.get("id"), "笔记 ID");

    const { data, error } = await getSupabaseAdmin()
      .from("notes")
      .delete()
      .eq("id", id)
      .select("id");

    if (error) throw error;
    if (!data || data.length === 0) throw new ApiError(404, "笔记不存在");

    return jsonOk({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
