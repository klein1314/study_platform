"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Modal } from "@/components/Modal";
import { Button } from "@/components/ui";

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: "danger" | "primary";
}

type ConfirmFunction = (options: ConfirmOptions) => Promise<boolean>;

interface DialogState {
  options: ConfirmOptions;
  resolve: (value: boolean) => void;
}

const ConfirmContext = createContext<ConfirmFunction | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const dialogRef = useRef<DialogState | null>(null);

  const confirm = useCallback<ConfirmFunction>((options) => {
    return new Promise<boolean>((resolve) => {
      dialogRef.current?.resolve(false);
      const next = { options, resolve };
      dialogRef.current = next;
      setDialog(next);
    });
  }, []);

  const settle = useCallback((value: boolean) => {
    const current = dialogRef.current;
    if (!current) {
      return;
    }
    dialogRef.current = null;
    current.resolve(value);
    setDialog(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog ? (
        <Modal
          open
          onClose={() => settle(false)}
          title={dialog.options.title}
        >
          <p className="whitespace-pre-line text-sm leading-relaxed text-ink-soft">
            {dialog.options.message}
          </p>
          <div className="mt-6 flex gap-2.5">
            <Button
              variant="ghost"
              full
              onClick={() => settle(false)}
            >
              {dialog.options.cancelText ?? "取消"}
            </Button>
            <Button
              variant={dialog.options.tone === "primary" ? "primary" : "danger"}
              full
              onClick={() => settle(true)}
            >
              {dialog.options.confirmText ?? "确认"}
            </Button>
          </div>
        </Modal>
      ) : null}
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFunction {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error("useConfirm 必须在 ConfirmProvider 内使用");
  }
  return context;
}
