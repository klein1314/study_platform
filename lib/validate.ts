import { ApiError } from "@/lib/http";

type UnknownRecord = Record<string, unknown>;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function hasField(record: UnknownRecord, field: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, field);
}

export function requireRecord(value: unknown, field = "请求体"): UnknownRecord {
  if (!isRecord(value)) {
    throw new ApiError(400, `${field}必须是 JSON 对象`);
  }
  return value;
}

interface StringOptions {
  min?: number;
  max?: number;
  trim?: boolean;
}

export function requireString(
  value: unknown,
  field: string,
  options: StringOptions = {},
): string {
  if (typeof value !== "string") {
    throw new ApiError(400, `${field}必须是字符串`);
  }

  const min = options.min ?? 1;
  const max = options.max ?? 20000;
  const normalized = options.trim === false ? value : value.trim();

  if (normalized.length < min) {
    throw new ApiError(400, min === 1 ? `${field}不能为空` : `${field}至少需要 ${min} 个字符`);
  }
  if (normalized.length > max) {
    throw new ApiError(400, `${field}不能超过 ${max} 个字符`);
  }

  return normalized;
}

/** 未提供（undefined / null）时返回 undefined；空字符串默认允许。 */
export function optionalString(
  value: unknown,
  field: string,
  options: StringOptions = {},
): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  return requireString(value, field, { min: 0, ...options });
}

export function requireUuid(value: unknown, field = "id"): string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new ApiError(400, `${field}格式不正确`);
  }
  return value;
}

/** 未提供、null 或空字符串时返回 null。 */
export function optionalUuid(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return requireUuid(value, field);
}

export function requireInteger(
  value: unknown,
  field: string,
  options: { min?: number; max?: number } = {},
): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new ApiError(400, `${field}必须是整数`);
  }

  const min = options.min ?? Number.MIN_SAFE_INTEGER;
  const max = options.max ?? Number.MAX_SAFE_INTEGER;

  if (value < min || value > max) {
    throw new ApiError(400, `${field}必须在 ${min} 到 ${max} 之间`);
  }

  return value;
}

export function optionalInteger(
  value: unknown,
  field: string,
  options: { min?: number; max?: number } = {},
): number | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  return requireInteger(value, field, options);
}

export function requireBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new ApiError(400, `${field}必须是布尔值`);
  }
  return value;
}

export function requireEnum<T extends string>(
  value: unknown,
  field: string,
  allowed: readonly T[],
): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new ApiError(400, `${field}必须是以下值之一：${allowed.join("、")}`);
  }
  return value as T;
}

export function requireDateString(value: unknown, field: string): string {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    throw new ApiError(400, `${field}必须是 YYYY-MM-DD 格式的日期`);
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, `${field}不是有效日期`);
  }

  return value;
}

export function requireArray(
  value: unknown,
  field: string,
  options: { min?: number; max?: number } = {},
): unknown[] {
  if (!Array.isArray(value)) {
    throw new ApiError(400, `${field}必须是数组`);
  }

  const min = options.min ?? 0;
  const max = options.max ?? 10000;

  if (value.length < min) {
    throw new ApiError(400, `${field}至少需要 ${min} 项`);
  }
  if (value.length > max) {
    throw new ApiError(400, `${field}不能超过 ${max} 项`);
  }

  return value;
}

export function requireUrl(
  value: unknown,
  field: string,
  allowedProtocols: readonly string[] = ["http:", "https:"],
): string {
  const text = requireString(value, field, { min: 1, max: 2000 });

  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    throw new ApiError(400, `${field}必须是有效的链接`);
  }

  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new ApiError(400, `${field}仅支持 ${allowedProtocols.join("、")} 链接`);
  }

  return parsed.toString();
}

export function addDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}
