import { NextResponse } from "next/server";

/** 统一的 API 错误类型；raw 用于把 AI 原始输出等调试信息返回给前端。 */
export class ApiError extends Error {
  readonly status: number;
  readonly raw?: string;

  constructor(status: number, message: string, raw?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.raw = raw;
  }
}

export function jsonOk<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json(data, init);
}

export function jsonError(
  status: number,
  message: string,
  raw?: string,
): NextResponse {
  return NextResponse.json(raw ? { error: message, raw } : { error: message }, { status });
}

function isDatabaseError(
  error: unknown,
): error is { code?: string; message?: string; details?: string; hint?: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    ("code" in error || "message" in error) &&
    !(error instanceof Error && error.name === "ApiError")
  );
}

/**
 * 所有 Route Handler 的 catch 都走这里，保证错误响应格式为 { error }。
 */
export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return jsonError(error.status, error.message, error.raw);
  }

  if (isDatabaseError(error)) {
    const code = typeof error.code === "string" ? error.code : "";

    const messageByCode: Record<string, { status: number; message: string }> = {
      "23505": { status: 409, message: "数据已存在，请勿重复提交" },
      "23503": { status: 409, message: "存在关联数据，操作无法完成" },
      "23502": { status: 400, message: "缺少必填字段" },
      "23514": { status: 400, message: "字段值不符合约束" },
      "22P02": { status: 400, message: "请求参数格式不正确" },
      "42501": { status: 500, message: "数据库权限不足，请检查 SUPABASE_SERVICE_ROLE_KEY" },
      "42P01": { status: 500, message: "数据库缺少数据表，请先执行 supabase/migrations 中的迁移" },
      "42703": { status: 500, message: "数据库字段与程序不一致，请重新执行迁移" },
      PGRST116: { status: 404, message: "数据不存在" },
    };

    const mapped = messageByCode[code];
    if (mapped) {
      console.error(`[db:${code}]`, error.message);
      return jsonError(mapped.status, mapped.message);
    }

    console.error("[database]", error.code, error.message, error.details, error.hint);
    return jsonError(500, "数据库操作失败，请稍后重试");
  }

  if (error instanceof SyntaxError) {
    return jsonError(400, "请求体不是合法的 JSON");
  }

  console.error("[api]", error);
  return jsonError(500, "服务器内部错误，请稍后重试");
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > 8 * 1024 * 1024) {
    throw new ApiError(413, "请求体过大");
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    throw new ApiError(400, "请求体不是合法的 JSON");
  }

  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new ApiError(400, "请求体必须是 JSON 对象");
  }

  return payload as Record<string, unknown>;
}
