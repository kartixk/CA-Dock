"use client";

import { Toast as Radix } from "radix-ui";
import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastContext = createContext<(message: string) => void>(() => {});

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([]);
  const nextId = useRef(0);
  const show = useCallback((message: string) => {
    const id = nextId.current++;
    setToasts((list) => [...list, { id, message }]);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      <Radix.Provider duration={3000} swipeDirection="left">
        {children}
        {toasts.map((t) => (
          <Radix.Root
            key={t.id}
            onOpenChange={(open) => {
              if (!open) setToasts((list) => list.filter((x) => x.id !== t.id));
            }}
            className="rounded bg-ink px-4 py-2 text-paper"
          >
            <Radix.Title>{t.message}</Radix.Title>
          </Radix.Root>
        ))}
        <Radix.Viewport className="fixed bottom-4 left-4 z-60 flex w-80 max-w-[calc(100vw-32px)] flex-col gap-2" />
      </Radix.Provider>
    </ToastContext.Provider>
  );
}
