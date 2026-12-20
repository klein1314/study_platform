import { NextResponse } from "next/server";

import type { BackupPayload } from "@/types/api";

import { BACKUP_TABLES } from "@/lib/backup/tables";
import { handleApiError } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PAGE_SIZE = 1000;

async function fetchAllRows(tableName: string): Promise<unknown[]> {
  const supabase = getSupabaseAdmin();
  const rows: unknown[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from(tableName)
      .select("*")
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;

    const batch = data ?? [];
    rows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }

  return rows;
}

export async function GET() {
  try {
    const tables: Record<string, unknown[]> = {};

    for (const table of BACKUP_TABLES) {
      tables[table.name] = await fetchAllRows(table.name);
    }

    const payload: BackupPayload = {
      app: "study-pwa",
      version: 1,
      exportedAt: new Date().toISOString(),
      tables,
    };

    const date = new Date().toISOString().slice(0, 10);

    return NextResponse.json(payload, {
      headers: {
        "Content-Disposition": `attachment; filename="study-pwa-backup-${date}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
