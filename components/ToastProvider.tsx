"use client";

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

type ToastItem = { id: string; title?: string; description?: string; ttl?: number };

const ToastContext = createContext<{ add: (t: Omit<ToastItem, "id">) => void } | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      add: (t: Omit<ToastItem, "id">) => {
        console.info("toast:", t);
      },
    };
  }
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const add = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).slice(2, 9);
    const ttl = toast.ttl ?? 3500;
    setToasts((t) => [...t, { id, ...toast, ttl }]);
    // auto remove
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, ttl + 200);
  }, []);

  const value = useMemo(() => ({ add }), [add]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="fixed right-4 top-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="toast-item bg-white shadow-md rounded p-3 w-80 border-l-4 border-blue-600"
          >
            <div className="font-medium">{t.title}</div>
            {t.description && <div className="text-sm text-slate-600 mt-1">{t.description}</div>}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
