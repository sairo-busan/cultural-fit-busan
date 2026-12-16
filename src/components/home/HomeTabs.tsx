"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

export const HOME_TABS = ["pick", "trend", "nearby", "talk"] as const;
export type HomeTab = (typeof HOME_TABS)[number];

export const tabId = (key: HomeTab) => `home-tab-${key}`;
export const panelId = "home-panel";

/** 화살표 키로 옆 탭으로 옮긴다 — 포커스가 간 탭이 곧 선택된다 */
export function HomeTabs({
  current,
  onSelect,
}: {
  current: HomeTab;
  onSelect: (key: HomeTab) => void;
}) {
  const t = useTranslations("home.tabs");
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const el = refs.current[HOME_TABS.indexOf(current)];
    if (!el) return;
    const measure = () => setBar({ left: el.offsetLeft, width: el.offsetWidth });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [current]);

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + HOME_TABS.length) % HOME_TABS.length;
    onSelect(HOME_TABS[next]);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={t("label")}
      data-sticky-tabs
      className="sticky top-[env(safe-area-inset-top,0px)] z-10 flex min-h-12 gap-5 overflow-x-auto overflow-y-hidden bg-page whitespace-nowrap shadow-[inset_0_-1px_0_var(--hair)] px-(--gutter)"
    >
      {HOME_TABS.map((key, i) => {
        const selected = key === current;
        return (
          <button
            key={key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={tabId(key)}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(key)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`relative flex items-center text-body font-medium ${selected ? "text-ink" : "text-sub"} ${
              selected && !bar ? "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-ink" : ""
            }`}
          >
            {t(key)}
          </button>
        );
      })}
      {bar && (
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-0.5 bg-ink transition-[transform,width] duration-200 ease-out motion-reduce:transition-none"
          style={{ width: bar.width, transform: `translateX(${bar.left}px)` }}
        />
      )}
    </div>
  );
}
