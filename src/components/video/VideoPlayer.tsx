"use client";

import Image from "next/image";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";

/**
 * 영상 플레이어 (FE-FEAT-021 Step 6).
 *
 * **`embeddable` 이 false 면 플레이어를 그리지 않는다.** 12/10 실측에서 부산 여행
 * 영상 25건 중 1건이 임베드 금지였다 — 그대로 iframe 을 넣으면 「동영상을 재생할
 * 수 없습니다」만 뜬다. 그 자리에 썸네일과 유튜브 링크를 둔다.
 *
 * 임베드 가능한 영상도 **누를 때까지 iframe 을 만들지 않는다.** 유튜브 iframe 은
 * 무겁고, 목록에서 상세로 들어온 사람이 다 재생하는 것도 아니다. 먼저 썸네일을
 * 보여주고 누르면 바꾼다.
 *
 * `youtube-nocookie.com` 을 쓰는 이유 — 재생 전까지 추적 쿠키를 심지 않는다.
 * 개인정보처리방침이 「분석 도구를 사용하지 않습니다」라고 적고 있다.
 */

type VideoPlayerProps = {
  videoId: string;
  title: string;
  thumbnail: string | null;
  embeddable: boolean;
  /** 쇼츠는 9:16 이다. 16:9 틀에 넣으면 좌우가 비고 작아진다 */
  isShort: boolean;
};

export function VideoPlayer({ videoId, title, thumbnail, embeddable, isShort }: VideoPlayerProps) {
  const t = useTranslations("video");
  const [playing, setPlaying] = useState(false);

  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const ratio = isShort ? "aspect-[9/16]" : "aspect-video";

  if (playing) {
    return (
      <div className={`${ratio} w-full overflow-hidden bg-black`}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
          title={t("playerTitle", { title })}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="size-full border-0"
        />
      </div>
    );
  }

  return (
    <div className={`relative ${ratio} w-full overflow-hidden bg-surface`}>
      {thumbnail && (
        <Image src={thumbnail} alt="" fill className="object-cover" sizes="100vw" priority />
      )}

      {embeddable ? (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={t("playerTitle", { title })}
          className="absolute inset-0 grid place-items-center bg-black/20 transition-colors active:bg-black/35"
        >
          <span className="grid size-16 place-items-center rounded-full bg-black/60">
            <Play size={28} strokeWidth={1.5} className="ml-0.5 fill-white text-white" />
          </span>
        </button>
      ) : (
        /**
         * 누를 수 없는 회색 버튼을 두지 않는다 (DESIGN.md 원칙 6 — 「흐림은 비활성이
         * 아니다」). 왜 안 되는지 적고, 할 수 있는 일을 준다.
         */
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 px-6 text-center">
          <p className="ds-body-2 font-semibold text-white">{t("notEmbeddable")}</p>
          <a
            href={watchUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="ds-body-2 inline-flex min-h-12 items-center rounded-xl bg-white px-5 font-semibold text-ink transition-opacity active:opacity-80"
          >
            {t("openOnYouTube")}
          </a>
        </div>
      )}
    </div>
  );
}
