export function LoadingState({
  label = "正在加载…",
  className = "py-20",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-muted ${className}`}
      role="status"
      aria-live="polite"
    >
      <span
        className="h-8 w-8 animate-spin rounded-full border-[2.5px] border-brand/15 border-t-brand"
        aria-hidden="true"
      />
      <span className="text-xs">{label}</span>
    </div>
  );
}
