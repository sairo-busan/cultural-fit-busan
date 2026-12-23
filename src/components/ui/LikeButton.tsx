"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * 좋아요 토글 (FN-125).
 *
 * 저장 버튼(`SaveButton`)과 **형태로 가른다** — 저장은 책갈피, 좋아요는 하트다.
 * 둘이 한 화면에 나란히 서는 자리가 있어서(영상 상세), 색이나 크기로만 가르면
 * 어느 쪽을 눌렀는지 알기 어렵다.
 *
 * 누른 상태는 채움과 테두리로 가른다. 밝기로 가르면 사진 위에서 안 읽힌다.
 * 보이는 아이콘은 22px 이고 누르는 영역은 48px 이다 — 저장 버튼과 같다.
 */

type LikeButtonProps = {
  liked: boolean;
  onToggle: () => void;
  /** 무엇에 좋아요를 누르는지. 스크린리더가 읽는다 */
  label: string;
  /** 어두운 스크림 위인가. 아니면 밝은 맨바탕이라 먹색으로 간다 */
  onScrim?: boolean;
  className?: string;
};

export function LikeButton({
  liked,
  onToggle,
  label,
  onScrim = false,
  className,
}: LikeButtonProps) {
  const t = useTranslations("like");

  /**
   * 누르는 순간에만 튄다. 취소까지 축하하면 무엇이 좋은 일인지 흐려진다.
   * 클래스를 붙였다 떼는 방식이라 연달아 누르면 처음부터 다시 돈다.
   */
  const [popping, setPopping] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={t(liked ? "remove" : "add", { name: label })}
      onClick={(event) => {
        // 카드 안에서는 이 버튼이 링크 안에 있다 — 좋아요가 이동을 일으키면 안 된다
        event.preventDefault();
        event.stopPropagation();

        if (!liked) {
          if (timer.current) clearTimeout(timer.current);
          setPopping(false);
          // 한 프레임 뒤에 붙여야 클래스 제거가 반영되어 애니메이션이 다시 돈다
          requestAnimationFrame(() => setPopping(true));
          timer.current = setTimeout(() => setPopping(false), 440);
        }

        onToggle();
      }}
      className={`grid size-12 place-items-center ${className ?? ""}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill={liked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinejoin="round"
        className={`size-5.5 ${
          onScrim ? "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]" : "text-ink"
        } ${popping ? "animate-save-press" : "transition-transform active:scale-90"}`}
        aria-hidden
      >
        <path d="M12 20.3l-1.2-1.1C6.3 15.2 3.5 12.6 3.5 9.4 3.5 6.9 5.4 5 7.9 5c1.4 0 2.8.7 3.6 1.8l.5.7.5-.7C13.3 5.7 14.7 5 16.1 5 18.6 5 20.5 6.9 20.5 9.4c0 3.2-2.8 5.8-7.3 9.8z" />
      </svg>
    </button>
  );
}
