"use client";

import { useEffect, useId, useRef } from "react";
import { useModalStack } from "@/lib/modalStack";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  body: string;
  /** 계속하는 쪽 — 잉크 버튼 */
  primaryLabel: string;
  secondaryLabel: string;
  onPrimary: () => void;
  onSecondary: () => void;
  /** Esc · 배경 누름 */
  onClose: () => void;
  /** 되돌릴 수 없는 일(삭제)이면 처음 포커스를 취소에 */
  danger?: boolean;
};

/**
 * 확인 모달. 브라우저 기본 `<dialog>` 를 쓴다 — `showModal()` 이 포커스 가두기 ·
 * Esc 닫기 · 뒤 화면 비활성을 해 준다.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  primaryLabel,
  secondaryLabel,
  onPrimary,
  onSecondary,
  onClose,
  danger,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const primary = useRef<HTMLButtonElement>(null);
  const secondary = useRef<HTMLButtonElement>(null);
  useModalStack(open, onClose);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      (danger ? secondary : primary).current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open, danger]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2.5rem)] max-w-88 rounded-(--r-2xl) bg-page text-ink backdrop:bg-ink/40"
    >
      <div className="flex max-h-[90dvh] flex-col p-6">
        <div className="overflow-y-auto overscroll-contain">
          <h2 id={titleId} className="text-title-3 font-bold">
            {title}
          </h2>
          <p id={bodyId} className="mt-2 text-body text-sub">
            {body}
          </p>
        </div>
        <div className="mt-6 flex shrink-0 flex-col gap-2">
          <button
            type="button"
            ref={primary}
            onClick={onPrimary}
            className="min-h-12 rounded-(--r-lg) bg-primary text-body font-medium text-white transition-colors active:bg-primary-press"
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            ref={secondary}
            onClick={onSecondary}
            className="min-h-12 rounded-(--r-lg) text-body font-medium text-sub active:bg-surface"
          >
            {secondaryLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
