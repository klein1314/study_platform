function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`缺少环境变量 ${name}`);
  }
  return value.trim();
}

function requiredUrl(name: string): string {
  return required(name).replace(/\/+$/, "");
}

/**
 * 服务端环境变量读取器。
 * 使用 getter 延迟读取，避免在 next build 阶段因缺少运行环境变量而失败。
 */
export const env = {
  get supabaseUrl(): string {
    return requiredUrl("SUPABASE_URL");
  },
  get supabaseServiceRoleKey(): string {
    return required("SUPABASE_SERVICE_ROLE_KEY");
  },
  get appPasscode(): string {
    return required("APP_PASSCODE");
  },
  get authSecret(): string {
    return required("AUTH_SECRET");
  },
  get deepseekApiKey(): string {
    return required("DEEPSEEK_API_KEY");
  },
  get deepseekBaseUrl(): string {
    return requiredUrl("DEEPSEEK_BASE_URL");
  },
  get deepseekModel(): string {
    return required("DEEPSEEK_MODEL");
  },
  get vapidPublicKey(): string {
    return required("VAPID_PUBLIC_KEY");
  },
  get vapidPrivateKey(): string {
    return required("VAPID_PRIVATE_KEY");
  },
  get vapidSubject(): string {
    return required("VAPID_SUBJECT");
  },
  get cronSecret(): string {
    return required("CRON_SECRET");
  },
};
