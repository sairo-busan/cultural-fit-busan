"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useToast } from "@/contexts/ToastContext";

/** 지금 화면 탭만 아이콘을 채운다. lucide에 채운 모양이 없어 직접 그린다 */
const TABS = [
  {
    key: "home",
    href: "/home",
    line: (
      <>
        <path d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      </>
    ),
    filled: (
      <>
        <path
          d="M3 10a2 2 0 0 1 .7-1.5l7-6a2 2 0 0 1 2.6 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
          fill="currentColor"
        />
        <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" className="stroke-page" />
      </>
    ),
  },
  {
    key: "map",
    line: <path d="M3 11 22 2l-9 19-2-8z" />,
  },
  { key: "addLink" },
  {
    key: "saved",
    href: "/saved",
    line: <path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />,
    filled: <path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="currentColor" />,
  },
  {
    key: "me",
    line: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
      </>
    ),
  },
] as const;

const CELL = "flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-caption font-medium";

export function BottomTabBar() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const { show } = useToast();
  const comingSoon = () => show(t("comingSoon"));

  return (
    <nav
      data-tabbar
      className="fixed inset-x-0 bottom-0 z-50 border-t border-hair bg-page pb-[env(safe-area-inset-bottom,0px)]"
    >
      <div className="mx-auto flex max-w-screen-sm">
        {TABS.map((tab) => {
          if (tab.key === "addLink") {
            return (
              <button key={tab.key} type="button" onClick={comingSoon} className={CELL}>
                <span className="flex size-8 items-center justify-center rounded-full bg-ink text-white">
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    className="size-5"
                    aria-hidden
                  >
                    <path d="M10 4.2v11.6M4.2 10h11.6" />
                  </svg>
                </span>
                <span className="sr-only">
                  {t("addLink")}, {t("soon")}
                </span>
              </button>
            );
          }

          const active = "href" in tab && pathname.startsWith(tab.href);
          const icon = (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={active ? 2 : 1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-6"
              aria-hidden
            >
              {active && "filled" in tab ? tab.filled : tab.line}
            </svg>
          );

          if (!("href" in tab)) {
            return (
              <button key={tab.key} type="button" onClick={comingSoon} className={`${CELL} text-sub`}>
                {icon}
                <span>{t(tab.key)}</span>
                <span className="sr-only">, {t("soon")}</span>
              </button>
            );
          }

          return (
            <Link
              key={tab.key}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`${CELL} ${active ? "text-ink" : "text-sub"}`}
            >
              {icon}
              <span>{t(tab.key)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
