import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/client/format";

import { Icon, type IconName } from "@/components/Icon";

export type ButtonVariant = "primary" | "soft" | "ghost" | "danger" | "accent";
export type ButtonSize = "sm" | "md";

export const inputClass =
  "w-full rounded-2xl border border-line bg-paper/60 px-4 py-3 text-[15px] text-ink outline-none transition placeholder:text-muted/70 focus:border-brand/40 focus:bg-white focus:ring-4 focus:ring-brand/10";

export const textareaClass = cn(
  inputClass,
  "min-h-[100px] resize-y leading-relaxed",
);

export const selectClass = cn(inputClass, "appearance-none pr-10");

export const labelClass =
  "mb-1.5 block text-xs font-semibold tracking-wide text-ink-soft";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-white shadow-[0_10px_24px_rgba(31,107,90,0.22)] hover:bg-brand/95",
  soft: "bg-brand-soft text-brand hover:bg-brand-soft/80",
  ghost:
    "border border-line bg-white/70 text-ink-soft hover:bg-paper-deep/70",
  danger: "bg-danger-soft text-danger hover:bg-danger-soft/80",
  accent:
    "bg-accent text-white shadow-[0_10px_24px_rgba(242,140,91,0.25)] hover:bg-accent/95",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3 text-xs",
  md: "min-h-[46px] px-4 text-sm",
};

export function buttonClassName({
  variant = "primary",
  size = "md",
  full = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  className?: string;
} = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-2xl font-semibold leading-none transition duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
    buttonVariants[variant],
    buttonSizes[size],
    full && "w-full",
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  full = false,
  loading = false,
  type = "button",
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={buttonClassName({ variant, size, full, className })}
      {...props}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : null}
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  tone = "ghost",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  tone?: "ghost" | "danger" | "brand";
}) {
  const tones = {
    ghost: "text-ink-soft hover:bg-paper-deep/80",
    danger: "text-danger hover:bg-danger-soft",
    brand: "text-brand hover:bg-brand-soft",
  } as const;

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50",
        tones[tone],
        className,
      )}
      {...props}
    >
      <Icon name={icon} className="h-[18px] w-[18px]" />
    </button>
  );
}

type BadgeTone = "neutral" | "brand" | "accent" | "danger" | "gold";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  const tones: Record<BadgeTone, string> = {
    neutral: "bg-paper-deep/80 text-ink-soft",
    brand: "bg-brand-soft text-brand",
    accent: "bg-accent-soft text-accent-deep",
    danger: "bg-danger-soft text-danger",
    gold: "bg-gold-soft text-[#946817]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold leading-none tracking-wide",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SectionCard({
  children,
  className,
  variant = "surface",
}: {
  children: ReactNode;
  className?: string;
  variant?: "surface" | "plain";
}) {
  return (
    <section
      className={cn(
        "rounded-[24px] p-4",
        variant === "surface" && "border border-line bg-surface shadow-card",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function ErrorNotice({
  message,
  onRetry,
  className,
}: {
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-[20px] border border-danger/15 bg-danger-soft px-4 py-3.5 text-sm text-danger",
        className,
      )}
    >
      <Icon name="alert" className="mt-0.5 h-[18px] w-[18px] shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="leading-relaxed">{message}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex items-center gap-1 text-xs font-bold underline underline-offset-4"
          >
            重试
          </button>
        ) : null}
      </div>
    </div>
  );
}
