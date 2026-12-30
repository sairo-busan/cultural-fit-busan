"use client";

import { useLocale } from "next-intl";
import { SaveButton } from "@/components/place/SaveButton";
import { districtLabel, districtLabelEn } from "@/lib/placeDisplay";
import type { RecommendedPlace } from "@/types/place";

/**
 * 영상 속 장소 한 줄 (FE-FEAT-021).
 *
 * **사진 칸을 두지 않는다.** 영상에서 뽑은 장소는 대부분 상가(상권)정보에서 오고,
 * 그 데이터에는 사진이 없다 — 99,742곳 중 0곳이다. 공공데이터를 더 찾아봐도
 * 부산 음식점 사진은 2021년 자료 하나뿐이라 쓸 수 없다. 사진 칸을 두면 거의
 * 모든 행이 빈 회색 네모가 되고, 그건 사진이 있는 몇 곳만 특별해 보이게 만든다.
 *
 * 대신 **영상에 나온 순서**를 앞에 세운다. 영상을 보면서 「세 번째로 나온 곳」을
 * 찾는 것이 이 화면에서 하는 일이라, 번호가 사진보다 쓸모 있다.
 *
 * 저장 탭의 `PlaceRow` 와 따로 두는 이유 — 거기는 TourAPI 장소가 많아 사진이
 * 있고(1,988 / 2,239), 번호가 아니라 저장 시각 · 적합도를 보여준다.
 */

type VideoPlaceRowProps = {
  place: RecommendedPlace;
  /** 영상에 나온 순서. 1부터 */
  order: number;
  saved: boolean;
  onToggleSave: (contentId: string) => void;
  /** 줄을 누르면 장소 시트를 연다 (FE-FEAT-022) */
  onOpen: () => void;
};

export function VideoPlaceRow({ place, order, saved, onToggleSave, onOpen }: VideoPlaceRowProps) {
  const en = useLocale() === "en";
  const title = en ? (place.titleEn ?? place.title) : place.title;
  const description = en ? place.whyEn : place.whyKo;

  /**
   * 한국어에서는 주소를 그대로 보여 준다 — 그게 장소를 찾는 값이다. 다만 모든 장소가
   * 부산이라 「부산광역시」는 매 줄 같은 말이어서 뗀다.
   * 영어에서는 한글 주소가 읽히지 않으므로 구 이름만 둔다.
   */
  const where = en
    ? districtLabelEn(place.addr1)
    : (place.addr1?.replace(/^부산(광역시)?\s*/u, "") ?? districtLabel(place.addr1));

  const body = (
    <>
      {/*
        번호는 글자이지 장식이 아니다 — 영상에서 찾을 자리를 가리킨다.
        `tabular-nums` 로 두 자리가 돼도 왼쪽 선이 흔들리지 않게 한다.
      */}
      <span className="ds-title-2 w-6 shrink-0 pt-px text-right tabular-nums text-sub">
        {order}
      </span>

      <div className="min-w-0">
        <p className="ds-title-2">{title}</p>
        {where && <p className="ds-caption mt-0.5 truncate text-sub">{where}</p>}
        {description && <p className="ds-body-2 mt-1 line-clamp-2">{description}</p>}
      </div>
    </>
  );

  return (
    <div className="flex items-start gap-3 py-3.5">
      {/*
        다른 화면으로 가지 않고 시트를 연다 — 영상이 계속 재생돼야 하고, 상가정보
        장소는 `/place/[id]` 로 보내면 거의 빈 화면이 된다 (FE-FEAT-022)
      */}
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-start gap-3 text-left transition-opacity active:opacity-70"
      >
        {body}
      </button>

      <SaveButton
        saved={saved}
        onToggle={() => onToggleSave(place.contentId)}
        placeName={title}
        onScrim={false}
        className="-mt-2 -mr-[14px]"
      />
    </div>
  );
}
