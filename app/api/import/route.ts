import {
  BACKUP_TABLE_NAMES,
  BACKUP_TABLES,
  BACKUP_TABLES_REVERSE,
  EMPTY_UUID,
} from "@/lib/backup/tables";
import { ApiError, handleApiError, jsonOk, readJson } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  hasField,
  requireRecord,
  requireUuid,
} from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CHUNK_SIZE = 500;
const KNOWN_TABLES = new Set(BACKUP_TABLE_NAMES);

function prepareTables(
  rawTables: Record<string, unknown>,
): Record<string, Record<string, unknown>[]> {
  for (const key of Object.keys(rawTables)) {
    if (!KNOWN_TABLES.has(key)) {
      throw new ApiError(400, `备份中包含未知数据表：${key}`);
    }
  }

  const prepared: Record<string, Record<string, unknown>[]> = {};

  for (const table of BACKUP_TABLES) {
    const rawRows = rawTables[table.name];
    if (!Array.isArray(rawRows)) {
      throw new ApiError(400, `备份文件缺少数据表：${table.name}`);
    }

    prepared[table.name] = rawRows.map((item, index) => {
      const row = requireRecord(item, `${table.name} 第 ${index + 1} 行`);
      const filtered: Record<string, unknown> = {};

      for (const column of table.columns) {
        if (hasField(row, column)) {
          filtered[column] = row[column];
        }
      }

      if (!hasField(filtered, "id")) {
        throw new ApiError(400, `${table.name} 第 ${index + 1} 行缺少 id`);
      }
      requireUuid(filtered.id, `${table.name} 第 ${index + 1} 行 id`);

      return filtered;
    });
  }

  return prepared;
}

export async function POST(request: Request) {
  try {
    const body = await readJson(request);

    if (body.app !== "study-pwa") {
      throw new ApiError(400, "不是有效的 study-pwa 备份文件");
    }
    if (body.version !== 1) {
      throw new ApiError(400, "暂不支持该备份版本");
    }

    const rawTables = requireRecord(body.tables, "备份数据");
    const prepared = prepareTables(rawTables);
    const supabase = getSupabaseAdmin();

    // 1. 先按外键依赖的逆序清空。
    for (const table of BACKUP_TABLES_REVERSE) {
      const { error } = await supabase
        .from(table.name)
        .delete()
        .neq("id", EMPTY_UUID);

      if (error) throw error;
    }

    // 2. 再按外键依赖顺序批量插入。
    const counts: Record<string, number> = {};
    for (const table of BACKUP_TABLES) {
      const rows = prepared[table.name];
      counts[table.name] = rows.length;

      for (let index = 0; index < rows.length; index += CHUNK_SIZE) {
        const chunk = rows.slice(index, index + CHUNK_SIZE);
        const { error } = await supabase.from(table.name).insert(chunk);
        if (error) {
          console.error(`[import] table ${table.name}`, error.code, error.message);
          throw error;
        }
      }
    }

    return jsonOk({ ok: true, counts } satisfies { ok: boolean; counts: Record<string, number> });
  } catch (error) {
    return handleApiError(error);
  }
}
