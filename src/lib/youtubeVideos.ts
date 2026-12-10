/**
 * 유튜브 영상 메타데이터 (FE-FEAT-021 Step 4).
 *
 * 제목 · 썸네일 · 조회수를 **DB 에 쌓지 않는다.** 유튜브 약관이 메타데이터 캐시를
 * 제한하고, 조회수는 계속 바뀐다. `videos.list` 는 50건에 쿼터 1 이라 매번 불러도
 * 싸다 — 하루 10,000 units 중 1 이다. 대신 서버 메모리에 짧게 캐시해서 같은 화면을
 * 여러 사람이 열 때 중복 호출을 막는다.
 *
 * `search.list` 는 쓰지 않는다. 100 units 라 화면에서 부르면 하루 100번에 끝난다.
 * 큐레이션 영상은 `curated_videos` 에서 꺼낸다.
 */

/** 한 번에 받는 id 수 — 유튜브 상한 */
const BATCH = 50;
const CACHE_TTL_MS = 10 * 60_000;
const TIMEOUT_MS = 10_000;

export type VideoMeta = {
  videoId: string;
  title: string;
  channelTitle: string;
  publishedAt: string;
  /** 가장 큰 썸네일. maxres 는 없는 영상이 있어 단계적으로 내려간다 */
  thumbnail: string | null;
  /** ISO 8601 (`PT3M24S`) */
  duration: string;
  /** 60초 이하면 세로 화면으로 그린다 */
  isShort: boolean;
  viewCount: number;
  /**
   * 임베드 가능 여부. 적재할 때 확인했어도 올린 사람이 언제든 바꿀 수 있어서
   * 화면을 그릴 때마다 다시 본다 — false 면 플레이어 대신 유튜브 링크를 보여준다
   */
  embeddable: boolean;
};

type YouTubeItem = {
  id: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    publishedAt?: string;
    thumbnails?: Record<string, { url?: string } | undefined>;
  };
  contentDetails?: { duration?: string };
  status?: { embeddable?: boolean };
  statistics?: { viewCount?: string };
};

const cache = new Map<string, { meta: VideoMeta; cachedAt: number }>();

/** `PT1H2M3S` → 초 */
export function durationSeconds(iso: string): number {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
  if (!m) return 0;
  const [, d, h, min, s] = m;
  return Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(min ?? 0) * 60 + Number(s ?? 0);
}

type Thumbnails = Record<string, { url?: string } | undefined>;

/** 큰 것부터 내려간다 — `maxres` 가 없는 영상이 흔하다 */
function pickThumbnail(thumbnails: Thumbnails | undefined): string | null {
  for (const size of ["maxres", "standard", "high", "medium", "default"]) {
    const url = thumbnails?.[size]?.url;
    if (url) return url;
  }
  return null;
}

function toMeta(item: YouTubeItem): VideoMeta {
  const duration = item.contentDetails?.duration ?? "PT0S";
  return {
    videoId: item.id,
    title: item.snippet?.title ?? "",
    channelTitle: item.snippet?.channelTitle ?? "",
    publishedAt: item.snippet?.publishedAt ?? "",
    thumbnail: pickThumbnail(item.snippet?.thumbnails),
    duration,
    isShort: durationSeconds(duration) > 0 && durationSeconds(duration) <= 60,
    viewCount: Number(item.statistics?.viewCount ?? 0),
    // 값이 없으면 임베드 가능으로 보지 않는다 — 깨진 플레이어보다 링크가 낫다
    embeddable: item.status?.embeddable === true,
  };
}

/**
 * id 여러 개의 메타데이터를 받는다. 캐시에 있는 것은 건너뛰고 모자란 것만 부른다.
 * 유튜브가 못 찾은 영상(삭제 · 비공개)은 결과에서 빠진다 — 화면도 같이 빠뜨린다.
 */
export async function getVideoMeta(videoIds: string[]): Promise<Map<string, VideoMeta>> {
  const key = process.env.YOUTUBE_API_KEY;
  const now = Date.now();
  const found = new Map<string, VideoMeta>();
  const missing: string[] = [];

  for (const id of videoIds) {
    const hit = cache.get(id);
    if (hit && now - hit.cachedAt < CACHE_TTL_MS) found.set(id, hit.meta);
    else missing.push(id);
  }

  if (missing.length === 0) return found;
  if (!key) {
    console.error("[youtubeVideos] YOUTUBE_API_KEY 없음 — 영상 메타데이터를 받지 못한다");
    return found;
  }

  for (let i = 0; i < missing.length; i += BATCH) {
    const chunk = missing.slice(i, i + BATCH);
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,contentDetails,status,statistics");
    url.searchParams.set("id", chunk.join(","));
    url.searchParams.set("key", key);

    try {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) {
        console.error(`[youtubeVideos] videos.list ${res.status}`);
        continue;
      }
      for (const item of ((await res.json()).items ?? []) as YouTubeItem[]) {
        const meta = toMeta(item);
        cache.set(item.id, { meta, cachedAt: now });
        found.set(item.id, meta);
      }
    } catch (error) {
      console.error("[youtubeVideos]", error);
    }
  }

  return found;
}
