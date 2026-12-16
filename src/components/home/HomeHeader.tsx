"use client";

import { useTranslations } from "next-intl";
import { ChevronDown, Search, Sun } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useToast } from "@/contexts/ToastContext";

/** 날씨는 목업 값이다. 실제 날씨를 붙이기 전까지 누르면 「곧 열려요」 */
export function HomeHeader() {
  const t = useTranslations("home");
  const tNav = useTranslations("nav");
  const { show } = useToast();
  const comingSoon = () => show(tNav("comingSoon"));

  return (
    <header className="pt-[env(safe-area-inset-top,0px)]">
      <div className="flex min-h-14 items-center justify-between px-(--gutter)">
        <Link href="/home" className="ds-title-2 font-bold tracking-wider text-ink">
          SAIRO
        </Link>
        <div className="flex items-center">
          <button
            type="button"
            onClick={comingSoon}
            className="flex min-h-12 items-center gap-0.5 text-label font-medium text-ink"
          >
            {t("weatherCity")}
            <Sun size={16} strokeWidth={1.7} aria-hidden />
            {t("weatherTemp")}
            <ChevronDown size={16} strokeWidth={1.7} className="text-sub" aria-hidden />
            <span className="sr-only">, {tNav("soon")}</span>
          </button>
          <button
            type="button"
            onClick={comingSoon}
            className="-mr-3.5 -ml-0.5 flex size-12 items-center justify-center text-ink"
          >
            <Search size={20} strokeWidth={1.7} aria-hidden />
            <span className="sr-only">
              {t("search")}, {tNav("soon")}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
