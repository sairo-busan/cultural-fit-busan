"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * 잠깐 떴다 사라지는 알림.
 *
 * 질문을 담지 않는다 — 몇 초 뒤 없어지므로 답할 틈이 없다. 할 일이 있으면
 * 서술 + 버튼 하나로 준다("저장한 곳에 담았어요 · 보기").
 */

export type ToastAction = {
  label: string;
  onAct: () => void;
};

type ToastProps = {
  id: string;
  message: string;
  action?: ToastAction;
  duration?: number;
  /** true 면 닫기 · 동작을 누를 때까지 남는다 */
  persist?: boolean;
  /** 모달이 열려 있는 동안 숨기고 남은 시간을 멈춘다 */
  paused?: boolean;
  onClose: (id: string) => void;
};

const ON_INK =
  "grid min-h-12 min-w-12 shrink-0 place-items-center px-2 focus-visible:outline-white focus-visible:-outline-offset-4";

export function Toast({
  id,
  message,
  action,
  duration = 3000,
  persist,
  paused,
  onClose,
}: ToastProps) {
  const t = useTranslations("toast");
  const [visible, setVisible] = useState(false);
  const left = useRef(duration);

  useEffect(() => {
    if (paused) {
      setVisible(false);
      return;
    }
    if (left.current <= 0) {
      onClose(id);
      return;
    }
    requestAnimationFrame(() => setVisible(true));
    if (persist) return;

    const start = Date.now();
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onClose(id), 300);
    }, left.current);

    return () => {
      clearTimeout(timer);
      left.current -= Date.now() - start;
    };
  }, [id, persist, paused, onClose]);

  return (
    <div
      className={`pointer-events-auto flex min-h-12 flex-wrap w-full max-w-88 items-center gap-2 rounded-(--r-lg) bg-ink px-4 text-label font-medium text-white transition-all duration-300 ${
        visible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
      }`}
    >
      <p className="min-w-0 flex-1 basis-40 py-3">{message}</p>

      {(action || persist) && (
        <div className="-mr-2 ml-auto flex shrink-0">
          {action && (
            <button
              type="button"
              onClick={() => {
                action.onAct();
                onClose(id);
              }}
              className={`${ON_INK} font-bold`}
            >
              {action.label}
            </button>
          )}
          {persist && (
            <button
              type="button"
              onClick={() => onClose(id)}
              aria-label={t("close")}
              className={ON_INK}
            >
              <X size={20} strokeWidth={1.5} aria-hidden />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
