"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { useModalStack } from "@/lib/modalStack";

export type MenuItem = {
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
};

/**
 * ⋯ 메뉴 바텀시트. `ConfirmDialog` 처럼 브라우저 `<dialog>` 를 써서
 * 포커스 가두기 · Esc 닫기 · 뒤 화면 비활성을 맡긴다.
 */
export function MenuSheet({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: MenuItem[];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useModalStack(open, onClose);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label="메뉴"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-screen-sm rounded-t-(--r-2xl) bg-page text-ink backdrop:bg-ink/40"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <div className="flex shrink-0 justify-end pt-3 pr-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="grid size-12 place-items-center rounded-full text-sub active:bg-surface"
          >
            <X size={24} strokeWidth={1.7} aria-hidden />
          </button>
        </div>
        <ul className="overflow-y-auto overscroll-contain px-5 pb-safe-cta">
          {items.map((item) => (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => {
                  ref.current?.close();
                  onClose();
                  item.onSelect();
                }}
                className="ds-body-1 flex min-h-13 w-full items-center gap-3 text-left text-ink"
              >
                {item.icon}
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
