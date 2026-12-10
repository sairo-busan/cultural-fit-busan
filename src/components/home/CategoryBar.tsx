"use client";

import { useTranslations } from "next-intl";
import {
  Bath, Beer, Coffee, Landmark, LayoutGrid, ShoppingBag, Store, Telescope, UtensilsCrossed, Waves,
} from "lucide-react";
import { useToast } from "@/contexts/ToastContext";

const CATEGORIES = [
  ["market", Store],
  ["cafe", Coffee],
  ["food", UtensilsCrossed],
  ["sea", Waves],
  ["shopping", ShoppingBag],
  ["culture", Landmark],
  ["nightMarket", Beer],
  ["spa", Bath],
  ["view", Telescope],
  ["all", LayoutGrid],
] as const;

export function CategoryBar() {
  const t = useTranslations("home.categories");
  const tNav = useTranslations("nav");
  const { show } = useToast();

  return (
    <ul className="mt-8 grid grid-cols-5 gap-x-2 gap-y-4">
      {CATEGORIES.map(([key, Icon]) => (
        <li key={key}>
          <button
            type="button"
            onClick={() => show(tNav("comingSoon"))}
            className="flex w-full flex-col items-center gap-2 text-caption font-medium"
          >
            <span className="flex size-14 items-center justify-center rounded-(--r-xl) bg-surface">
              <Icon size={28} strokeWidth={1.7} aria-hidden />
            </span>
            {t(key)}
          </button>
        </li>
      ))}
    </ul>
  );
}
