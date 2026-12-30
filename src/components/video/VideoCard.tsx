"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { durationSeconds } from "@/lib/youtubeVideos";
import type { VideoListItem } from "@/lib/curatedVideos";

/**
 * 영상 카드 (FE-FEAT-021 Step 5).
 *
 * 쇼츠와 일반 영상은 비율이 다르다 — 쇼츠는 9:16, 일반은 16:9. 한 비율로 맞추면
 * 한쪽이 잘리거나 위아래가 빈다. 그래서 `isShort` 로 갈라 그린다.
 *
 * 카드에 **장소 수**를 적는다. 12/7 결정으로 모든 영상에 장소가 달려 있으니,
 * 이 숫자가 「눌러서 얻는 것」을 그 자리에서 알려 준다.
 */

/** `PT12M34S` → `12:34` */
function durationLabel(iso: string): string {
  const total = durationSeconds(iso);
  if (total <= 0) return "";
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

function viewLabel(count: number, en: boolean): string {
  if (en) {
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
    if (count >= 1_000) return `${Math.round(count / 1_000)}K`;
    return String(count);
  }
  if (count >= 10_000) return `${(count / 10_000).toFixed(count >= 100_000 ? 0 : 1)}만`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}천`;
  return String(count);
}

export function VideoCard({ video, en }: { video: VideoListItem; en: boolean }) {
  const t = useTranslations("video");
  const duration = durationLabel(video.duration);

  return (
    <Link
      href={`/video/${video.videoId}`}
      className="flex w-full flex-col gap-2 transition-opacity active:opacity-70"
    >
      <div
        className={`relative overflow-hidden rounded-xl bg-surface ${
          video.isShort ? "aspect-[9/16]" : "aspect-video"
        }`}
      >
        {video.thumbnail && (
          <Image
            src={video.thumbnail}
            alt=""
            fill
            // 쇼츠 썸네일은 16:9 로 오고 위아래에 검은 띠가 있다. 가운데를 채워 띠를 자른다
            className="object-cover"
            sizes="(max-width: 640px) 50vw, 320px"
          />
        )}
        {video.isShort ? (
          <span className="ds-caption absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 font-semibold text-white">
            {t("shorts")}
          </span>
        ) : (
          duration && (
            <span className="ds-caption absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 font-semibold text-white tabular-nums">
              {duration}
            </span>
          )
        )}
      </div>

      <div className="min-w-0">
        <p className="ds-body-2 line-clamp-2 font-semibold">{video.title}</p>
        <p className="ds-caption mt-1 truncate text-sub">
          {video.channelTitle}
          {video.viewCount > 0 && ` · ${t("views", { count: viewLabel(video.viewCount, en) })}`}
        </p>
        <p className="ds-caption mt-0.5 font-semibold text-sub-on-surface">
          {t("placeCount", { count: video.placeCount })}
        </p>
      </div>
    </Link>
  );
}
