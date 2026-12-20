"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Icon } from "@/components/Icon";
import { apiPost, errorMessage } from "@/lib/client/api";

export default function LoginPage() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = passcode.trim();
    if (!value) {
      setError("请输入访问口令");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const next =
        new URLSearchParams(window.location.search).get("next") ?? "/home";
      const data = await apiPost<{ ok: boolean; redirect: string }>(
        "/api/auth/login",
        { passcode: value, next },
      );
      router.replace(data.redirect || "/home");
      router.refresh();
    } catch (submitError) {
      setError(errorMessage(submitError));
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#0f392f] text-white">
      <div className="pointer-events-none absolute -right-28 -top-32 h-96 w-96 rounded-full bg-accent/70 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 top-1/3 h-64 w-64 rounded-full bg-[#2f8a73]/35 blur-3xl" />
      <div className="pointer-events-none absolute right-8 top-40 h-36 w-36 rounded-full border border-white/10" />
      <div className="pointer-events-none absolute right-16 top-48 h-20 w-20 rounded-full border border-white/10" />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-[max(28px,env(safe-area-inset-bottom))] pt-[max(40px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[15px] bg-[#fff6e9] text-brand-deep shadow-[0_10px_24px_rgba(4,22,17,0.24)]">
            <Icon name="bookOpen" className="h-[22px] w-[22px]" />
          </span>
          <div>
            <p className="font-display text-xl font-semibold leading-none">
              自学台
            </p>
            <p className="mt-1.5 text-[9px] font-semibold tracking-[0.2em] text-white/45">
              PERSONAL STUDY SPACE
            </p>
          </div>
        </div>

        <div className="mt-14 sm:mt-20">
          <p className="text-[10px] font-bold tracking-[0.25em] text-white/45">
            ONE STEP AT A TIME
          </p>
          <h1 className="mt-4 font-display text-[36px] font-semibold leading-[1.35] tracking-wide sm:text-[40px]">
            把今天的一小步，
            <br />
            <span className="text-[#ffb488]">攒成</span>明天的底气。
          </h1>
          <p className="mt-4 max-w-[300px] text-[13px] leading-relaxed text-white/60">
            课程、课时、测验和计划，都收进一个只属于你的学习空间。
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-auto rounded-[28px] border border-white/70 bg-[#fffdf8] p-5 text-ink shadow-[0_30px_70px_rgba(3,20,15,0.4)]"
        >
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[0.18em] text-brand/75">
                WELCOME BACK
              </p>
              <h2 className="mt-1 font-display text-[21px] font-semibold">
                进入你的学习空间
              </h2>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon name="lock" className="h-[18px] w-[18px]" />
            </span>
          </div>

          <label
            htmlFor="passcode"
            className="mb-1.5 block text-xs font-semibold text-ink-soft"
          >
            访问口令
          </label>
          <div
            className={[
              "flex items-center gap-2 rounded-2xl border bg-paper/70 px-4 transition focus-within:bg-white focus-within:ring-4",
              error
                ? "border-danger/40 focus-within:border-danger/50 focus-within:ring-danger/10"
                : "border-line focus-within:border-brand/35 focus-within:ring-brand/10",
            ].join(" ")}
          >
            <Icon name="lock" className="h-[18px] w-[18px] shrink-0 text-muted" />
            <input
              id="passcode"
              name="passcode"
              type={showPasscode ? "text" : "password"}
              value={passcode}
              onChange={(event) => {
                setPasscode(event.target.value);
                if (error) {
                  setError("");
                }
              }}
              placeholder="请输入 APP_PASSCODE"
              autoComplete="current-password"
              className="min-w-0 flex-1 bg-transparent py-3.5 text-[15px] text-ink outline-none placeholder:text-muted/60"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "login-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPasscode((current) => !current)}
              aria-label={showPasscode ? "隐藏口令" : "显示口令"}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep hover:text-ink-soft"
            >
              <Icon
                name={showPasscode ? "eyeOff" : "eye"}
                className="h-[18px] w-[18px]"
              />
            </button>
          </div>

          {error ? (
            <p
              id="login-error"
              role="alert"
              className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-danger"
            >
              <Icon name="alert" className="mt-[1px] h-3.5 w-3.5 shrink-0" />
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-bold text-white shadow-[0_12px_28px_rgba(31,107,90,0.28)] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <span
                  className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  aria-hidden="true"
                />
                正在验证…
              </>
            ) : (
              <>
                进入自学台
                <Icon name="arrowRight" className="h-4 w-4" />
              </>
            )}
          </button>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[10px] leading-relaxed text-muted">
            <Icon name="lock" className="h-3 w-3" />
            单人口令 · 数据保存在你的 Supabase
          </p>
        </form>
      </div>
    </div>
  );
}
