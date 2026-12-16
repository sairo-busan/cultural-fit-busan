import { useEffect, useRef } from "react";

/** 열린 모달의 닫기 함수 — 연 순서대로 쌓인다 */
const stack: (() => void)[] = [];
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

/** 맨 위 모달을 닫는다. 열린 모달이 없으면 false */
export function closeTopModal(): boolean {
  const top = stack.at(-1);
  if (!top) return false;
  top();
  return true;
}

export function isModalOpen(): boolean {
  return stack.length > 0;
}

export function subscribeModals(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** 열려 있는 동안 모달을 목록에 올린다. 안드로이드 뒤로 가기는 맨 위 모달부터 닫는다 */
export function useModalStack(open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const entry = () => close.current();
    stack.push(entry);
    notify();
    return () => {
      stack.splice(stack.indexOf(entry), 1);
      notify();
    };
  }, [open]);
}

// MainActivity 가 뒤로 가기 때 부른다
if (typeof window !== "undefined") {
  (window as Window & { __sairoBack?: () => boolean }).__sairoBack = closeTopModal;
}
