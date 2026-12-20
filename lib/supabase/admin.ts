import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

let supabaseAdmin: SupabaseClient | null = null;

/**
 * 仅允许在服务端（Route Handler / Server Component）使用。
 * 使用 service_role key 绕过 RLS；浏览器永远不会拿到这个客户端。
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: {
          "X-Client-Info": "study-pwa-server",
        },
      },
    });
  }

  return supabaseAdmin;
}
