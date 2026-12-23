"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useStoredSnapshot } from "@/hooks/useStoredSnapshot";
import { apiUrl } from "@/lib/apiBase";
import { cf8FitScoreFromCode } from "@/lib/cf8Match";
import { fitBand } from "@/lib/placeDisplay";
import { readCf8Code } from "@/lib/storage";
import type { RecommendedPlace } from "@/types/place";

/**
 * 적합도 라벨만 붙인다.
 *
 * **장소를 잇는 일은 더 이상 여기서 하지 않는다** (FN-137, 12/23). 브라우저가
 * 받은 태깅 120곳과 맞추던 `matchCatalog` 를 걷어냈고, 서버가 `places`
 * 101,981곳과 맞춘 값(`place`)을 화면이 그대로 쓴다.
 *
 * 적합도는 CF8 점수라 태깅 120곳에만 있다. 그 밖의 가게는 라벨이 없다 — CF8 을
 * 껐으므로(REQ-006) 새로 채우지 않는다.
 */
export function useCatalog() {
  const tPlace = useTranslations("place");
  const cf8Code = useStoredSnapshot(readCf8Code, null);
  const [catalog, setCatalog] = useState<RecommendedPlace[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(apiUrl("/api/recommend?limit=120"))
      .then((res) => (res.ok ? (res.json() as Promise<RecommendedPlace[]>) : []))
      .then((all) => {
        if (!cancelled) setCatalog(all);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const find = (contentId: string | null) =>
    contentId ? catalog.find((p) => p.contentId === contentId) : undefined;

  /** "아주 잘 맞음" · "잘 맞음" 만. "무난함" 은 달지 않는다 — 후보를 고르는 화면에서 낮은 등급은 이유 없이 깎아내린다 */
  function fitLabel(contentId: string | null): string | null {
    const place = find(contentId);
    if (!place || !cf8Code) return null;
    const band = fitBand(cf8FitScoreFromCode(cf8Code, place));
    return band && band !== "fair" ? tPlace(`fit.${band}`) : null;
  }

  return { fitLabel };
}
