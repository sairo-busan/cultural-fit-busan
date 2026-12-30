"use client";

import { useEffect, useId, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { KakaoMap } from "@/components/place/KakaoMap";
import { Button } from "@/components/ui/Button";
import { districtLabelEn } from "@/lib/placeDisplay";
import { useModalStack } from "@/lib/modalStack";
import type { RecommendedPlace } from "@/types/place";
import type { Locale } from "@/i18n/routing";

/**
 * 장소 상세 바텀시트 (FE-FEAT-022).
 *
 * **없는 것을 보여주지 않는다.** 영상에서 뽑은 장소는 대부분 상가(상권)정보에서
 * 오고, 그 데이터에는 사진 · 소개글 · 전화 · 영업시간 · 적합도가 전부 없다. 그래서
 * `/place/[id]`(TourAPI 장소용)로 보내면 거의 빈 화면이 된다. 가진 것만 보여주고
 * 없는 줄은 「정보 없음」을 적는 대신 **줄째로 뺀다** — 줄마다 적으면 시트가 없는
 * 것의 목록이 된다.
 *
 * 전체 화면이 아니라 시트인 이유는 누르는 맥락이 「저기가 어디야?」라서다.
 * 영상이 계속 재생되고, 데이터가 적은 것도 어색하지 않다.
 *
 * `<dialog>` 를 쓰는 이유 — `showModal()` 이 포커스 가두기 · Esc 닫기 · 뒤 화면
 * 비활성을 해 준다(`ConfirmDialog` 와 같은 규칙).
 */

type PlaceSheetProps = {
  /** 열 장소. `null` 이면 닫힌 상태다 */
  place: RecommendedPlace | null;
  /** 영상에 나온 순서. 영상 밖에서 열면 넘기지 않는다 */
  order?: number;
  saved: boolean;
  onToggleSave: (contentId: string) => void;
  onClose: () => void;
};

/** 좌표가 있으면 좌표로, 없으면 이름 검색으로 보낸다 */
function kakaoMapHref(place: RecommendedPlace, name: string): string {
  if (place.mapX !== null && place.mapY !== null) {
    return `https://map.kakao.com/link/map/${encodeURIComponent(name)},${place.mapY},${place.mapX}`;
  }
  return `https://map.kakao.com/?q=${encodeURIComponent(name)}`;
}

export function PlaceSheet({ place, order, saved, onToggleSave, onClose }: PlaceSheetProps) {
  const t = useTranslations("place.sheet");
  const locale = useLocale() as Locale;
  const en = locale === "en";
  const ref = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const open = place !== null;

  useModalStack(open, onClose);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // 처음 포커스는 닫기에 둔다 — 시트에서 제일 자주 하는 일이 닫는 것이다
      closeButton.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const name = place ? (en ? (place.titleEn ?? place.title) : place.title) : "";

  /**
   * 업종은 상가정보의 소분류(247종)가 제일 구체적이다. 없으면 TourAPI 장소이므로
   * 유나가 채운 `placeType` 10종을 쓴다. 둘 다 없으면 줄을 뺀다.
   */
  const kind = place?.industry ?? place?.placeType ?? null;

  /** 모든 장소가 부산이라 「부산광역시」는 매 줄 같은 말이어서 뗀다 */
  const where = place
    ? en
      ? districtLabelEn(place.addr1)
      : (place.addr1?.replace(/^부산(광역시)?\s*/u, "") ?? null)
    : null;

  const description = place ? (en ? place.whyEn : place.whyKo) : null;
  const hasCoords = place?.mapX !== null && place?.mapY !== null && place !== null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      /* 바텀시트 — 아래에 붙고 좌우로 꽉 찬다. `m-0 mt-auto` 가 없으면 가운데로 간다 */
      className="m-0 mt-auto max-h-[90dvh] w-full max-w-screen-sm rounded-t-(--r-2xl) bg-page text-ink backdrop:bg-ink/40 sm:mx-auto"
    >
      {place && (
        <div className="flex max-h-[90dvh] flex-col">
          {/* 손잡이는 장식이다 — 끌어내리는 동작은 붙이지 않았고 닫기 버튼이 늘 보인다 */}
          <div aria-hidden className="flex shrink-0 justify-center pt-2">
            <span className="h-1 w-9 rounded-full bg-line" />
          </div>

          <div className="overflow-y-auto overscroll-contain px-5 pt-4 pb-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {order !== undefined && (
                  <p className="ds-caption font-medium text-sub">{t("order", { order })}</p>
                )}
                <h2 id={titleId} className="ds-title-1 mt-0.5">
                  {name}
                </h2>
                {kind && <p className="ds-caption mt-1 text-sub">{kind}</p>}
                {where && <p className="ds-body-2 mt-1 text-sub">{where}</p>}
              </div>

              <button
                ref={closeButton}
                type="button"
                onClick={onClose}
                aria-label={t("close")}
                className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-full text-sub active:bg-surface"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-5" aria-hidden>
                  <path d="m6 6 12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            {description && <p className="ds-body-2 mt-4">{description}</p>}

            {/*
              좌표가 없으면 지도 칸을 아예 그리지 않는다. 빈 회색 네모를 두면
              「사진이 없어서 번호로 간」 이유와 같은 문제가 생긴다
            */}
            {hasCoords && (
              <div className="mt-4 h-40 overflow-hidden rounded-(--r-lg)">
                <KakaoMap
                  pins={[
                    { x: place.mapX as number, y: place.mapY as number, on: true, label: name, plain: true },
                  ]}
                  selected={0}
                  /* 핀이 하나뿐이라 고르고 말고가 없다 */
                  onSelect={() => {}}
                  onMapClick={() => {}}
                  coverBottom={0}
                  errorText={t("mapFailed")}
                />
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2">
              <Button
                variant={saved ? "secondary" : "primary"}
                aria-pressed={saved}
                onClick={() => onToggleSave(place.contentId)}
              >
                {saved ? t("saved") : t("save")}
              </Button>

              {/*
                외부 지도로 나가는 길. 시트 안 지도는 작아서 길 찾기에 쓸 수 없고,
                카카오맵으로 보내는 편이 사용자가 아는 도구를 쓰게 한다
              */}
              <a
                href={kakaoMapHref(place, name)}
                target="_blank"
                rel="noreferrer noopener"
                className="ds-title-2 inline-flex min-h-12 items-center justify-center rounded-(--r-lg) border border-sub px-4 text-center text-ink active:bg-surface"
              >
                {t("kakaoMap")}
              </a>

              {/*
                기존 장소 상세는 TourAPI 장소용이다. 사진 · 소개 · 도슨트 · 적합도가
                있는 곳(= `placeId` 가 있는 곳)에만 길을 연다. 상가정보 장소에
                이 버튼을 두면 빈 화면으로 보낸다
              */}
              {place.placeId && (
                <Link
                  href={`/place/${place.contentId}`}
                  className="ds-body-2 inline-flex min-h-12 items-center justify-center gap-1 text-sub active:bg-surface"
                >
                  {t("detail")}
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="size-4" aria-hidden>
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
