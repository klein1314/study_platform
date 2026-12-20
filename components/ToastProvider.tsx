"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Icon } from "@/components/Icon";

export type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

type ToastFunction = (message: string, tone?: ToastTone) => void;

const ToastContext = createContext<ToastFunction | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const toast = useCallback<ToastFunction>((message, tone = "success") => {
    idRef.current += 1;
    const id = idRef.current;
    setItems((current) => [...current, { id, message, tone }].slice(-4));

    window.setTimeout(
      () => {
        setItems((current) => current.filter((item) => item.id !== id));
      },
      tone === "error" ? 5000 : 3200,
    );
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[92px] z-[90] flex flex-col items-center gap-2 px-4"
        aria-live="polite"
        aria-atomic="true"
      >
        {items.map((item) => {
          const iconName =
            item.tone === "success"
              ? "checkCircle"
              : item.tone === "error"
                ? "alert"
                : "info";

          return (
            <div
              key={item.id}
              className={[
                "flex max-w-sm items-start gap-2.5 rounded-2xl px-4 py-3 text-xs font-medium leading-relaxed text-white shadow-[0_14px_36px_rgba(10,30,22,0.24)]",
                "animate-toast-in",
                item.tone === "error"
                  ? "bg-[#8f3a2b]"
                  : item.tone === "info"
                    ? "bg-[#1b3a32]"
                    : "bg-[#193f35]",
              ].join(" ")}
            >
              <Icon
                name={iconName}
                className="mt-0.5 h-4 w-4 shrink-0 text-[#f6c48c]"
              />
              <span>{item.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastFunction {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast 必须在 ToastProvider 内使用");
  }
  return context;
}
