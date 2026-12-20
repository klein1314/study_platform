import type { StatsSummary } from "@/types/api";

import { handleApiError, jsonOk } from "@/lib/http";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ProgressRef {
  status: string;
  study_seconds: number;
}

interface AttemptRef {
  status: string;
  score: number | string | null;
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();

    const [lessonsResult, progressResult, attemptsResult] = await Promise.all([
      supabase.from("lessons").select("id", { count: "exact", head: true }),
      supabase.from("progress").select("status, study_seconds"),
      supabase
        .from("attempts")
        .select("status, score")
        .in("status", ["graded", "submitted"]),
    ]);

    if (lessonsResult.error) throw lessonsResult.error;
    if (progressResult.error) throw progressResult.error;
    if (attemptsResult.error) throw attemptsResult.error;

    const progress = (progressResult.data ?? []) as ProgressRef[];
    const attempts = (attemptsResult.data ?? []) as AttemptRef[];

    const totalLessons = lessonsResult.count ?? 0;
    const completedLessons = progress.filter(
      (item) => item.status === "completed",
    ).length;
    const totalStudySeconds = progress.reduce(
      (sum, item) => sum + Math.max(0, Number(item.study_seconds) || 0),
      0,
    );

    const numericScores = attempts
      .filter((attempt) => attempt.score !== null && attempt.score !== undefined)
      .map((attempt) => Number(attempt.score))
      .filter((score) => Number.isFinite(score));

    const averageScore =
      numericScores.length > 0
        ? Math.round(
            (numericScores.reduce((sum, score) => sum + score, 0) /
              numericScores.length) *
              100,
          ) / 100
        : null;

    const stats: StatsSummary = {
      totalLessons,
      completedLessons,
      completionRate:
        totalLessons > 0
          ? Math.round((completedLessons / totalLessons) * 10000) / 100
          : 0,
      totalStudySeconds,
      quizAttempts: attempts.length,
      averageScore,
    };

    return jsonOk({ stats });
  } catch (error) {
    return handleApiError(error);
  }
}
