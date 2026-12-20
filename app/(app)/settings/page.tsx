"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

import { useConfirm } from "@/components/ConfirmDialog";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { Badge, Button, SectionCard } from "@/components/ui";
import {
  apiGet,
  apiPost,
  apiRequest,
  errorMessage,
} from "@/lib/client/api";
import { todayLocalDate } from "@/lib/client/format";

interface PushSubscribeGetResponse {
  publicKey: string;
}

interface PushTestResponse {
  ok: boolean;
  total: number;
  sent: number;
  failed: number;
  removed: number;
}

interface SubscriptionJson {
  endpoint?: string;
  keys?: {
    p256dh?: string;
    auth?: string;
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));

  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }

  return output;
}

function getReadyRegistration(timeoutMs = 5000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let settled = false;
    let timer: number | undefined;

    const finish = (registration: ServiceWorkerRegistration | null) => {
      if (settled) return;
      settled = true;
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
      resolve(registration);
    };

    timer = window.setTimeout(() => {
      navigator.serviceWorker
        .getRegistration()
        .then((registration) => finish(registration ?? null))
        .catch(() => finish(null));
    }, timeoutMs);

    navigator.serviceWorker.ready
      .then((registration) => finish(registration))
      .catch(() => finish(null));
  });
}

async function clearPageCaches(): Promise<void> {
  if (typeof caches === "undefined") {
    return;
  }
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith("study-pages-"))
        .map((key) => caches.delete(key)),
    );
  } catch (error) {
    console.error("清理页面缓存失败", error);
  }
}

export default function SettingsPage() {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [supported, setSupported] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const refreshPushState = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setSupported(false);
      setPermission("unsupported");
      setInitialized(true);
      return;
    }

    setSupported(true);
    setPermission(Notification.permission);

    try {
      const registration = await getReadyRegistration(4000);
      if (registration) {
        const existing = await registration.pushManager.getSubscription();
        setSubscribed(Boolean(existing));
      }
    } catch (error) {
      console.error("读取推送订阅失败", error);
    } finally {
      setInitialized(true);
    }
  }, []);

  useEffect(() => {
    void refreshPushState();
  }, [refreshPushState]);

  async function enablePush() {
    if (busy) return;
    setBusy("enable-push");

    try {
      if (!supported) {
        throw new Error("当前浏览器不支持 Web Push");
      }

      if (Notification.permission !== "granted") {
        const nextPermission = await Notification.requestPermission();
        setPermission(nextPermission);
        if (nextPermission !== "granted") {
          toast("需要允许通知权限，才能开启学习提醒", "error");
          return;
        }
      }

      const registration = await getReadyRegistration(5000);
      if (!registration) {
        throw new Error("Service Worker 还没有准备好，请刷新页面后重试");
      }

      const keyResponse = await apiGet<PushSubscribeGetResponse>(
        "/api/push/subscribe",
      );
      if (!keyResponse.publicKey) {
        throw new Error("服务端没有返回 VAPID 公钥");
      }

      const applicationServerKey = urlBase64ToUint8Array(keyResponse.publicKey);
      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      const json = subscription.toJSON() as SubscriptionJson;
      if (!json.keys?.p256dh || !json.keys.auth) {
        throw new Error("浏览器没有返回完整的推送密钥");
      }

      await apiPost("/api/push/subscribe", {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      });

      setSubscribed(true);
      toast("学习提醒已开启");
    } catch (pushError) {
      toast(errorMessage(pushError), "error");
    } finally {
      setBusy(null);
    }
  }

  async function disablePush() {
    if (busy) return;
    setBusy("disable-push");

    try {
      const registration = await getReadyRegistration(4000);
      if (!registration) {
        throw new Error("没有找到可用的 Service Worker");
      }

      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();

        try {
          await apiRequest("/api/push/subscribe", {
            method: "DELETE",
            body: { endpoint },
          });
        } catch (deleteError) {
          console.error("删除服务端推送订阅失败", deleteError);
        }
      }

      setSubscribed(false);
      toast("学习提醒已关闭");
    } catch (pushError) {
      toast(errorMessage(pushError), "error");
    } finally {
      setBusy(null);
    }
  }

  async function sendTestNotification() {
    if (busy || !subscribed) return;
    setBusy("test");

    try {
      const result = await apiPost<PushTestResponse>("/api/push/test");
      toast(`测试通知已发送（成功 ${result.sent} 条）`);
    } catch (testError) {
      toast(errorMessage(testError), "error");
    } finally {
      setBusy(null);
    }
  }

  async function exportData() {
    if (busy) return;
    setBusy("export");

    try {
      const response = await fetch("/api/export", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (response.status === 401) {
        window.location.assign("/login?next=%2Fsettings");
        throw new Error("登录已失效，请重新登录");
      }

      if (!response.ok) {
        let message = "导出失败，请稍后重试";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) message = payload.error;
        } catch {
          // 忽略非 JSON 错误响应
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename = match?.[1] ?? `study-pwa-backup-${todayLocalDate()}.json`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast("备份已导出");
    } catch (exportError) {
      toast(errorMessage(exportError), "error");
    } finally {
      setBusy(null);
    }
  }

  async function importDataFromFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;

    if (file.size > 8 * 1024 * 1024) {
      toast("备份文件超过 8MB，无法导入", "error");
      return;
    }

    setBusy("import");
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(await file.text());
      } catch {
        throw new Error("文件不是合法的 JSON");
      }

      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new Error("备份文件格式不正确");
      }

      const ok = await confirm({
        title: "导入学习数据？",
        message:
          "导入会先清空当前的全部课程、课时、测验、计划、笔记和 AI 记录，再写入备份文件，且无法撤销。\n\n建议先导出一份当前备份。确定继续吗？",
        confirmText: "清空并导入",
        cancelText: "先不导入",
        tone: "danger",
      });
      if (!ok) return;

      await apiPost("/api/import", parsed);
      toast("学习数据已导入");
    } catch (importError) {
      toast(errorMessage(importError), "error");
    } finally {
      setBusy(null);
    }
  }

  async function handleLogout() {
    if (busy) return;

    const ok = await confirm({
      title: "退出登录？",
      message: "退出后需要重新输入访问口令。学习数据不受影响，但本机缓存的页面会被清理。",
      confirmText: "退出登录",
      cancelText: "取消",
      tone: "danger",
    });
    if (!ok) return;

    setBusy("logout");
    try {
      await apiPost("/api/auth/logout");
      await clearPageCaches();
      router.replace("/login");
      router.refresh();
    } catch (logoutError) {
      toast(errorMessage(logoutError), "error");
      setBusy(null);
    }
  }

  let statusLabel = "未开启";
  let statusTone: "brand" | "danger" | "neutral" = "neutral";

  if (!initialized) {
    statusLabel = "检查中";
  } else if (!supported) {
    statusLabel = "浏览器不支持";
  } else if (subscribed) {
    statusLabel = "已开启";
    statusTone = "brand";
  } else if (permission === "denied") {
    statusLabel = "权限被拒绝";
    statusTone = "danger";
  }

  return (
    <div>
      <PageHeader
        kicker="SETTINGS"
        title="设置"
        subtitle="学习提醒、数据备份和账户。"
      />

      <SectionCard>
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[16px] bg-accent-soft text-accent-deep">
            <Icon name="bell" className="h-[21px] w-[21px]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[19px] font-semibold text-ink">
                每日学习提醒
              </h2>
              <Badge tone={statusTone}>{statusLabel}</Badge>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              每天北京时间 20:00 检查当天及之前未完成的学习任务，并通过浏览器通知提醒你。
            </p>

            {initialized && supported && !subscribed && permission === "denied" ? (
              <p className="mt-2 rounded-xl bg-danger-soft px-3 py-2 text-[11px] leading-relaxed text-danger">
                通知权限已被拒绝，请在浏览器或系统设置中为本站重新开启通知权限。
              </p>
            ) : null}

            {initialized && !supported ? (
              <p className="mt-2 rounded-xl bg-paper px-3 py-2 text-[11px] leading-relaxed text-muted">
                当前浏览器不支持 Web Push。iPhone 请先升级到 iOS 16.4+，并把应用添加到主屏幕后再试。
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap gap-2">
              {subscribed ? (
                <Button
                  variant="ghost"
                  size="sm"
                  loading={busy === "disable-push"}
                  disabled={Boolean(busy) && busy !== "disable-push"}
                  onClick={() => void disablePush()}
                >
                  关闭提醒
                </Button>
              ) : (
                <Button
                  size="sm"
                  loading={busy === "enable-push"}
                  disabled={!initialized || !supported || (Boolean(busy) && busy !== "enable-push")}
                  onClick={() => void enablePush()}
                >
                  <Icon name="bell" className="h-4 w-4" />
                  开启提醒
                </Button>
              )}
              <Button
                variant="soft"
                size="sm"
                loading={busy === "test"}
                disabled={!subscribed || (Boolean(busy) && busy !== "test")}
                onClick={() => void sendTestNotification()}
              >
                发送测试通知
              </Button>
            </div>

            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              iPhone 需要先将应用添加到主屏幕，并在系统设置中允许通知。
            </p>
          </div>
        </div>
      </SectionCard>

      <div className="mb-3 mt-6">
        <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
          DATA
        </p>
        <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
          数据管理
        </h2>
      </div>

      <div className="divide-y divide-line overflow-hidden rounded-[24px] border border-line bg-surface shadow-card">
        <SettingRow
          icon="download"
          iconClassName="bg-brand-soft text-brand"
          title="导出 JSON 备份"
          description="包含课程、课时、测验、计划、笔记和 AI 记录"
          onClick={() => void exportData()}
          loading={busy === "export"}
          disabled={Boolean(busy) && busy !== "export"}
        />
        <SettingRow
          icon="upload"
          iconClassName="bg-accent-soft text-accent-deep"
          title="导入 JSON 备份"
          description="会先清空当前数据，再按备份恢复"
          onClick={() => {
            if (!busy) {
              fileInputRef.current?.click();
            }
          }}
          loading={busy === "import"}
          disabled={Boolean(busy) && busy !== "import"}
        />
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => void importDataFromFile(event)}
      />

      <div className="mb-3 mt-6">
        <p className="text-[10px] font-bold tracking-[0.18em] text-brand/70">
          ACCOUNT
        </p>
        <h2 className="mt-0.5 font-display text-[21px] font-semibold text-ink">
          账户
        </h2>
      </div>

      <SectionCard className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-paper text-ink-soft">
            <Icon name="lock" className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-ink">单人口令保护</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              所有页面和接口都需要口令登录。修改环境变量中的 APP_PASSCODE 会立即使旧登录失效。
            </p>
          </div>
        </div>
        <Button
          variant="danger"
          full
          className="mt-4"
          loading={busy === "logout"}
          disabled={Boolean(busy) && busy !== "logout"}
          onClick={() => void handleLogout()}
        >
          <Icon name="logOut" className="h-4 w-4" />
          退出登录
        </Button>
      </SectionCard>

      <p className="mt-6 text-center text-[10px] leading-relaxed text-muted">
        自学台 v0.1.0 · 数据保存在你自己的 Supabase 中
      </p>
    </div>
  );
}

function SettingRow({
  icon,
  iconClassName,
  title,
  description,
  onClick,
  loading,
  disabled,
}: {
  icon: "download" | "upload";
  iconClassName: string;
  title: string;
  description: string;
  onClick: () => void;
  loading: boolean;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="flex w-full items-center gap-3 px-4 py-4 text-left transition hover:bg-paper/50 active:bg-paper-deep/40 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] ${iconClassName}`}
      >
        {loading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          <Icon name={icon} className="h-[18px] w-[18px]" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block text-sm font-semibold text-ink">{title}</strong>
        <span className="mt-0.5 block text-[10.5px] leading-relaxed text-muted">
          {description}
        </span>
      </span>
      <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-muted" />
    </button>
  );
}
