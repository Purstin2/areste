"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle, Info, WarningCircle, X } from "@phosphor-icons/react";

type Tone = "success" | "info" | "error";
type ToastItem = { id: number; title: string; body?: string; tone: Tone };

const ToastCtx = createContext<(t: Omit<ToastItem, "id" | "tone"> & { tone?: Tone }) => void>(() => {});

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((t: Omit<ToastItem, "id" | "tone"> & { tone?: Tone }) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-3), { id, tone: t.tone ?? "success", title: t.title, body: t.body }]);
    window.setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4200);
  }, []);

  const value = useMemo(() => push, [push]);

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-6 md:right-6 md:items-end">
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96, transition: { duration: 0.18 } }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line-2 bg-surface-2/95 p-4 shadow-[var(--shadow-lg)] backdrop-blur-xl"
            >
              {t.tone === "success" && <CheckCircle weight="fill" className="mt-0.5 size-5 shrink-0 text-mint" />}
              {t.tone === "info" && <Info weight="fill" className="mt-0.5 size-5 shrink-0 text-butter" />}
              {t.tone === "error" && <WarningCircle weight="fill" className="mt-0.5 size-5 shrink-0 text-danger" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{t.title}</p>
                {t.body && <p className="mt-0.5 text-[13px] leading-snug text-ink-3">{t.body}</p>}
              </div>
              <button
                type="button"
                aria-label="Fechar"
                className="text-ink-4 hover:text-ink"
                onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))}
              >
                <X className="size-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
