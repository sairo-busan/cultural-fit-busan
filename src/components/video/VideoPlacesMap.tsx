"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { KakaoMap, type MapPin } from "@/components/place/KakaoMap";
import type { RecommendedPlace } from "@/types/place";

/**
 * 영상 속 장소를 지도에 올린다 (FE-FEAT-021).
 *
 * 핀 번호는 **아래 목록 번호와 같다** — 영상에 나온 순서다. 그래서 「세 번째로 나온
 * 곳이 어디쯤인지」를 지도에서 바로 찾을 수 있다. 사진이 없는 자리를 지도가 메운다.
 *
 * 좌표는 공공데이터(상가(상권)정보 · TourAPI)에서 온 것이다. 카카오 지도 SDK 는
 * **그리는 데만** 쓰므로 응답 저장 금지 조항과 부딪히지 않는다.
 *
 * 좌표가 없는 장소는 핀을 만들지 않는다. 다만 **번호는 목록과 어긋나지 않게**
 * 원래 순서를 그대로 들고 간다 — 지도에 2 · 4 · 5 만 보이는 것이 1 · 2 · 3 으로
 * 다시 번호를 붙이는 것보다 낫다. 몇 곳이 빠졌는지는 아래에 적는다.
 */

type VideoPlacesMapProps = {
  places: RecommendedPlace[];
  /** 지금 고른 장소의 **목록 기준** 인덱스. 좌표가 없으면 -1 처럼 핀이 없을 수 있다 */
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
};

export function VideoPlacesMap({ places, selectedIndex, onSelectIndex }: VideoPlacesMapProps) {
  const t = useTranslations("video");
  const en = useLocale() === "en";

  /** 핀과 목록 인덱스를 잇는 표. 좌표 없는 장소가 섞여 있어 번호가 건너뛴다 */
  const { pins, pinToList } = useMemo(() => {
    const pins: MapPin[] = [];
    const pinToList: number[] = [];

    places.forEach((place, i) => {
      if (place.mapX === null || place.mapY === null) return;
      pins.push({
        x: place.mapX,
        y: place.mapY,
        on: true,
        label: en ? (place.titleEn ?? place.title) : place.title,
        n: i + 1,
        plain: true,
      });
      pinToList.push(i);
    });

    return { pins, pinToList };
  }, [places, en]);

  const missing = places.length - pins.length;
  if (pins.length === 0) return null;

  // 고른 장소가 핀이 없는 곳이면 지도에서는 아무것도 고르지 않은 상태로 둔다
  const selectedPin = pinToList.indexOf(selectedIndex);

  return (
    <section className="mt-6">
      <div
        className="h-60 overflow-hidden rounded-xl"
        role="group"
        aria-label={t("mapLabel")}
      >
        <KakaoMap
          pins={pins}
          selected={selectedPin < 0 ? 0 : selectedPin}
          onSelect={(pinIndex) => onSelectIndex(pinToList[pinIndex])}
          onMapClick={() => onSelectIndex(-1)}
          coverBottom={0}
          errorText={t("mapFailed")}
        />
      </div>
      {missing > 0 && (
        <p className="screen ds-caption mt-2 text-sub">{t("mapNoCoords", { count: missing })}</p>
      )}
    </section>
  );
}
