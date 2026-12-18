"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AppHeader } from "@/components/common/AppHeader";
import { ItemBoundary } from "@/components/common/ItemBoundary";
import { Skeleton } from "@/components/common/Skeleton";
import { VideoCard } from "@/components/video/VideoCard";
import { apiUrl } from "@/lib/apiBase";
import type { VideoListItem } from "@/lib/curatedVideos";

/**
 * 영상 목록 (실험 · 팀 공유용).
 *
 * 12/7 결정으로 **장소가 붙은 영상만** 들어온다. 그래서 카드마다 장소 수를 적는다 —
 * 누르면 무엇을 얻는지 그 자리에서 보인다.
 *
 * 쇼츠와 일반 영상의 비율이 달라 카드 높이가 제각각이다. 2열 그리드에서 줄이
 * 어긋나지 않게 `items-start` 로 위를 맞춘다.
 */

type State =
  | { kind: "loading" }
  | { kind: "ready"; videos: VideoListItem[] }
  | { kind: "failed" };

export function VideosLabContent() {
  const t = useTranslations("video");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ kind: "loading" });

    fetch(apiUrl("/api/videos?limit=50"))
      .then(async (res) => {
        if (!res.ok) throw new Error(`영상 목록 ${res.status}`);
        return (await res.json()) as VideoListItem[];
      })
      .then((videos) => {
        if (!cancelled) setState({ kind: "ready", videos });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: "failed" });
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const en = locale === "en";

  return (
    <div className="mx-auto flex min-h-full w-full max-w-screen-sm flex-col pb-12">
      <AppHeader logo />

      <div className="screen">
        <h1 className="ds-display pt-3">{t("listTitle")}</h1>
        <p className="ds-caption mt-1 text-sub">{t("listNote")}</p>
      </div>

      {state.kind === "loading" && (
        <div className="screen mt-6 grid grid-cols-2 items-start gap-x-3 gap-y-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i}>
              <Skeleton className="aspect-video w-full rounded-xl" />
              <Skeleton className="mt-2 h-4 w-[90%]" />
              <Skeleton className="mt-1.5 h-3 w-[60%]" />
            </div>
          ))}
        </div>
      )}

      {state.kind === "failed" && (
        <div className="screen mt-10 text-center">
          <p className="ds-body-1">{t("loadFailed")}</p>
          <p className="ds-body-2 mt-1 text-sub">{t("loadFailedBody")}</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="ds-title-2 mt-4 inline-flex min-h-12 items-center rounded-xl bg-primary px-6 text-white transition-colors active:bg-primary-press"
          >
            {t("retry")}
          </button>
        </div>
      )}

      {state.kind === "ready" &&
        (state.videos.length === 0 ? (
          <p className="screen ds-body-2 mt-10 text-center text-sub">{t("listEmpty")}</p>
        ) : (
          <>
            <p className="screen ds-caption mt-6 font-semibold text-sub tabular-nums">
              {t("listCount", { count: state.videos.length })}
            </p>
            <ul className="screen mt-2 grid grid-cols-2 items-start gap-x-3 gap-y-6">
              {state.videos.map((video) => (
                <li key={video.videoId}>
                  <ItemBoundary>
                    <VideoCard video={video} en={en} />
                  </ItemBoundary>
                </li>
              ))}
            </ul>
          </>
        ))}
    </div>
  );
}
