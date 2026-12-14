"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { TabScreen } from "@/components/common/TabScreen";
import { HomeHeader } from "./HomeHeader";
import { HomeTabs, panelId, tabId, type HomeTab } from "./HomeTabs";

/**
 * `pick` 은 「사이로 Pick」 탭 본문. 나머지 탭은 아직 내용이 없어 「곧 열려요」를 보인다.
 * 탭이 위에 붙은 채로 탭을 바꾸면 그 자리를 지킨다 — 본문이 짧아도 탭이 붙을 만큼 최소 높이를 둔다
 */
export function Home({ pick }: { pick: React.ReactNode }) {
  const [tab, setTab] = useState<HomeTab>("pick");
  const tNav = useTranslations("nav");
  const t = useTranslations("home");
  const header = useRef<HTMLDivElement>(null);
  const keepTabsOnTop = useRef(false);

  function select(key: HomeTab) {
    const headerH = header.current?.offsetHeight ?? 0;
    keepTabsOnTop.current = window.scrollY >= headerH;
    setTab(key);
  }

  useLayoutEffect(() => {
    if (!keepTabsOnTop.current) return;
    keepTabsOnTop.current = false;
    window.scrollTo(0, header.current?.offsetHeight ?? 0);
  }, [tab]);

  return (
    <TabScreen
      header={
        <>
          <div ref={header}>
            <HomeHeader />
          </div>
          <HomeTabs current={tab} onSelect={select} />
        </>
      }
    >
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(tab)}
        tabIndex={0}
        className="flex min-h-[calc(100dvh-3rem-var(--tabbar-h)-env(safe-area-inset-bottom,0px)-3rem)] flex-1 flex-col"
      >
        {tab === "pick" ? (
          pick
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
            <p className="text-title-3 font-bold">{tNav("comingSoon")}</p>
            <p className="mt-2 max-w-[30ch] text-body text-sub">{t("soonBody")}</p>
          </div>
        )}
      </div>
    </TabScreen>
  );
}
