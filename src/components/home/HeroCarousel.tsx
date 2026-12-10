"use client";

import { useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/contexts/ToastContext";
import type { HeroCard } from "./heroMock";

/** 마지막 카드를 맨 앞에 두고 첫 카드가 가운데 오게 스크롤해, 왼쪽에 마지막 카드가 살짝 보인다. 끝에서 처음으로 이어지지는 않는다 */
export function HeroCarousel({ cards }: { cards: HeroCard[] }) {
  const t = useTranslations("home.hero");
  const tNav = useTranslations("nav");
  const { show } = useToast();
  const soon = () => show(tNav("comingSoon"));
  const list = useRef<HTMLUListElement>(null);
  const ordered = cards.length > 2 ? [cards[cards.length - 1], ...cards.slice(0, -1)] : cards;

  useLayoutEffect(() => {
    const ul = list.current;
    if (!ul || cards.length <= 2) return;
    const [last, first] = ul.children as HTMLCollectionOf<HTMLElement>;
    ul.scrollLeft = first.offsetLeft - last.offsetLeft;
  }, [cards]);

  return (
    <section className="pt-6" aria-labelledby="home-hero-title">
      <h2 id="home-hero-title" className="mb-3 text-title-3 font-bold">
        {t("title")}
      </h2>
      <ul
        ref={list}
        className="-mx-(--gutter) flex snap-x snap-mandatory gap-3 overflow-x-auto px-[calc(50%+var(--gutter)-126px)] [scrollbar-width:none]">
        {ordered.map((card) => (
          <li key={card.id} className="shrink-0 snap-center">
            <button
              type="button"
              onClick={soon}
              className="relative flex h-84 w-63 flex-col justify-end overflow-hidden rounded-(--r-2xl) bg-surface p-5 text-left text-white"
            >
              {card.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.image} alt="" className="absolute inset-0 size-full object-cover" />
              )}
              <span className="absolute inset-0 bg-linear-to-t from-ink/80 via-ink/60 via-65% to-transparent" aria-hidden />
              {card.placeCount != null && (
                <span className="absolute top-4 left-4 rounded-full bg-page px-2.5 py-1 text-caption font-medium text-ink">
                  {t("places", { count: card.placeCount })}
                </span>
              )}
              <span className="relative flex flex-col">
                {card.category && <span className="text-caption font-medium">{card.category}</span>}
                <span className="mt-0.5 line-clamp-2 text-title-2 font-bold whitespace-pre-line">{card.title}</span>
                {card.summary && <span className="mt-0.5 truncate text-label-sm">{card.summary}</span>}
                {card.author && <span className="mt-0.5 text-caption-sm font-medium text-white/80">{card.author}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
