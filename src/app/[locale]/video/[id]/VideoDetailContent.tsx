"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { AppHeader } from "@/components/common/AppHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { ItemBoundary } from "@/components/common/ItemBoundary";
import { Skeleton } from "@/components/common/Skeleton";
import { PlaceSheet } from "@/components/place/PlaceSheet";
import { VideoPlaceRow } from "@/components/video/VideoPlaceRow";
import { VideoPlacesMap } from "@/components/video/VideoPlacesMap";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { LikeButton } from "@/components/ui/LikeButton";
import { useLikes } from "@/hooks/useLikes";
import { useSavedPlaces } from "@/hooks/useSavedPlaces";
import { useRouter } from "@/i18n/navigation";
import { apiUrl } from "@/lib/apiBase";
import type { VideoDetail } from "@/lib/curatedVideos";

/**
 * 영상 상세 (FE-FEAT-021 Step 6 · 7).
 *
 * 12/7 결정 — **영상 재생과 영상 속 장소만** 보여준다. 요약 · 언어별 설명 ·
 * 코스 단계는 넣지 않는다(유튜브 API 로는 안 나올 수 있다).
 *
 * 저장은 `useSavedPlaces` 를 쓴다 — 저장 탭 · 추천 피드와 **같은 목록**이다.
 * 토스트 · 되돌리기가 거기 들어 있어서 여기서 다시 쓰지 않는다. 장소 id 가
 * TourAPI contentId 든 상가정보(`sdsc:`)든 같은 방식으로 저장된다.
 */

type State =
  | { kind: "loading" }
  | { kind: "ready"; video: VideoDetail }
  | { kind: "notFound" }
  | { kind: "failed" };

export function VideoDetailContent() {
  const t = useTranslations("video");
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const videoId = params.id;

  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  /**
   * 지도에서 고른 장소의 목록 인덱스. -1 은 아무것도 고르지 않은 상태다.
   * 핀을 누르면 그 줄로 스크롤한다 — 장소가 열 곳이면 지도만 봐서는 어느 줄인지 모른다.
   */
  const [selected, setSelected] = useState(-1);
  /**
   * 시트를 연 장소의 목록 인덱스. `selected`(지도에서 고른 줄)와 **따로 둔다** —
   * 핀을 누를 때마다 시트가 덮으면 지도를 못 본다 (FE-FEAT-022 결정).
   */
  const [sheetIndex, setSheetIndex] = useState(-1);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const { ids, toggle } = useSavedPlaces();
  const { liked, toggle: toggleLike } = useLikes();

  useEffect(() => {
    let cancelled = false;
    setState({ kind: "loading" });

    fetch(apiUrl(`/api/videos/${videoId}`))
      .then(async (res) => {
        if (res.status === 404) return { kind: "notFound" as const };
        if (!res.ok) throw new Error(`영상 상세 ${res.status}`);
        return { kind: "ready" as const, video: (await res.json()) as VideoDetail };
      })
      .then((next) => {
        if (!cancelled) setState(next);
      })
      .catch(() => {
        if (!cancelled) setState({ kind: "failed" });
      });

    return () => {
      cancelled = true;
    };
  }, [videoId, attempt]);

  // 영상을 바꾸면 고른 것도 시트도 지운다
  useEffect(() => {
    setSelected(-1);
    setSheetIndex(-1);
  }, [videoId]);

  const selectFromMap = useCallback((index: number) => {
    setSelected(index);
    if (index < 0) return;
    // 지도가 화면 위에 있어 줄이 아래로 밀려 있다. 가운데로 당겨 온다
    rows.current[index]?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  const back = useCallback(
    () => (window.history.length > 1 ? router.back() : router.push("/feed")),
    [router],
  );

  const shell = (children: React.ReactNode) => (
    <div className="mx-auto flex min-h-full w-full max-w-screen-sm flex-col pb-12">
      <AppHeader onBack={back} />
      {children}
    </div>
  );

  if (state.kind === "loading") {
    return shell(
      <>
        <div className="aspect-video w-full animate-pulse bg-surface" />
        <div className="screen mt-4">
          <div className="h-5 w-3/4 animate-pulse rounded bg-surface" />
          <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-surface" />
        </div>
        <div className="screen mt-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-start gap-3 py-3.5" aria-hidden>
              <Skeleton className="h-4 w-6 shrink-0" />
              <div className="min-w-0 flex-1">
                <Skeleton className="h-4 w-[60%]" />
                <Skeleton className="mt-2 h-3 w-[75%]" />
              </div>
            </div>
          ))}
        </div>
      </>,
    );
  }

  if (state.kind === "notFound" || state.kind === "failed") {
    // 빈 결과와 오류는 다르다 — 없어진 영상은 돌아갈 곳을, 실패는 다시 시도를 준다
    const failed = state.kind === "failed";
    return shell(
      <div className="flex flex-1 items-center">
        <EmptyState
          title={failed ? t("loadFailed") : t("notFound")}
          body={failed ? t("loadFailedBody") : t("notFoundBody")}
          actionLabel={failed ? t("retry") : t("goHome")}
          {...(failed
            ? { onAction: () => setAttempt((n) => n + 1) }
            : { actionHref: "/feed" })}
        />
      </div>,
    );
  }

  const { video } = state;

  return shell(
    <>
      <VideoPlayer
        videoId={video.videoId}
        title={video.title}
        thumbnail={video.thumbnail}
        embeddable={video.embeddable}
        isShort={video.isShort}
      />

      <div className="screen mt-4 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="ds-title-1">{video.title}</h1>
          <p className="ds-caption mt-1 text-sub">{video.channelTitle}</p>
        </div>
        {/*
          좋아요는 제목 옆에 둔다 (FN-125). 영상 하나에 하나뿐이라 목록이 아니라
          제목 줄에 붙는 것이 맞고, 누르는 영역(48px)이 제목 글 폭을 뺏지 않게
          오른쪽 여백 쪽으로 밀어 둔다.
        */}
        <LikeButton
          liked={liked("video", video.videoId)}
          onToggle={() => toggleLike("video", video.videoId)}
          label={video.title}
          className="-mr-3 -mt-2.5 shrink-0"
        />
      </div>

      <VideoPlacesMap
        places={video.places}
        selectedIndex={selected}
        onSelectIndex={selectFromMap}
      />

      <div className="screen mt-8 flex items-baseline justify-between gap-3">
        <h2 className="ds-title-2">{t("placesTitle")}</h2>
        <span className="ds-caption shrink-0 font-semibold text-sub tabular-nums">
          {t("placesCount", { count: video.places.length })}
        </span>
      </div>

      {video.places.length === 0 ? (
        // 12/7 결정으로 장소 0곳인 영상은 목록에 안 나오지만, 장소가 지워졌을 수 있다.
        // 할 일이 없는 자리라 버튼을 두지 않는다 — 안내만 한다
        <p className="screen ds-body-2 mt-4 text-sub">{t("placesEmpty")}</p>
      ) : (
        /**
         * `.screen` 안에 둬야 한다. 저장 버튼이 `-mr-3.5` 로 글 칸 밖에 있어서,
         * 좌우 여백을 주는 조상이 없으면 390px 에서 14px 넘친다
         */
        <ul className="screen mt-1 divide-y divide-hair">
          {video.places.map((place, i) => (
            <li
              key={place.contentId}
              ref={(el) => {
                rows.current[i] = el;
              }}
              /* 지도에서 고른 줄을 바탕색으로 알린다. 테두리로 하면 줄 높이가 흔들린다 */
              className={
                selected === i ? "-mx-[--gutter] bg-surface px-[--gutter] transition-colors" : undefined
              }
            >
              {/* 한 행이 터져도 목록 전체가 사라지지 않게 — 저장 탭과 같은 규칙 */}
              <ItemBoundary>
                <VideoPlaceRow
                  place={place}
                  order={i + 1}
                  saved={ids.has(place.contentId)}
                  onToggleSave={toggle}
                  onOpen={() => setSheetIndex(i)}
                />
              </ItemBoundary>
            </li>
          ))}
        </ul>
      )}

      <PlaceSheet
        place={video.places[sheetIndex] ?? null}
        order={sheetIndex >= 0 ? sheetIndex + 1 : undefined}
        saved={sheetIndex >= 0 ? ids.has(video.places[sheetIndex].contentId) : false}
        onToggleSave={toggle}
        onClose={() => setSheetIndex(-1)}
      />
    </>,
  );
}
