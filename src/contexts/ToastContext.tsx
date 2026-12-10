"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react";
import { Toast, type ToastAction } from "@/components/ui/Toast";
import { isModalOpen, subscribeModals } from "@/lib/modalStack";

export type ToastOptions = {
  duration?: number;
  /** 이 자리에서만 할 수 있는 동작일 때. 닫기 · 동작을 누를 때까지 남는다 */
  persist?: boolean;
  /** 누르면 토스트가 바로 닫힌다 */
  action?: ToastAction;
};

type ToastItem = ToastOptions & {
  id: string;
  message: string;
};

type ToastContextValue = {
  show: (message: string, options?: ToastOptions) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

let seq = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<ToastItem | null>(null);
  const modalOpen = useSyncExternalStore(subscribeModals, isModalOpen, () => false);

  const removeToast = useCallback((id: string) => {
    setCurrent((c) => (c?.id === id ? null : c));
  }, []);

  // 한 번에 하나. 새 토스트가 바로 덮는다
  const show = useCallback((message: string, options?: ToastOptions) => {
    setCurrent({ id: `toast-${++seq}`, message, ...options });
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h,0px)+env(safe-area-inset-bottom,0px)+8px)] z-50 flex justify-center px-5"
      >
        {current && (
          <Toast
            key={current.id}
            id={current.id}
            message={current.message}
            action={current.action}
            duration={current.duration}
            persist={current.persist}
            paused={modalOpen}
            onClose={removeToast}
          />
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast는 ToastProvider 내부에서만 사용 가능합니다");
  }
  return context;
}
