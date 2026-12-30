import { NextRequest, NextResponse } from "next/server";
import {
  commentClues,
  detectProvider,
  googlePlaceName,
  isAllowedHost,
  ogTitle,
  readLimited,
  SHORT_HOSTS,
  titleClues,
  youtubeClues,
  youtubeVideoId,
  type LinkClue,
  type LinkProvider,
} from "@/lib/linkClues";
import { searchKakao, type KakaoPlace } from "@/lib/kakaoLocal";
import { scanVideo, VIDEO_SCAN_MAX_SECONDS } from "@/lib/geminiVideo";

const MAX_HOPS = 5;
/** 링크 하나에서 검색하는 단서 · 돌려주는 후보 수. 타임라인이 15~20줄인 영상이 흔하다 */
const MAX_CLUES = 30;
const MAX_CANDIDATES = 30;
/** 장소 후보가 아닌 카카오 업종 */
const RESIDENTIAL = /빌라|주택|아파트|오피스텔|주거/;
/** 카카오에 한꺼번에 보내는 검색 수 */
const BATCH = 10;
const TIMEOUT_MS = 5000;
const MAX_BODY_BYTES = 1024 * 1024;

type Candidate = KakaoPlace & Pick<LinkClue, "evidence" | "kind">;

const squash = (s: string) => s.replace(/\s/g, "").toLowerCase();

function sharesBigram(a: string, b: string): boolean {
  const [x, y] = [squash(a), squash(b)];
  for (let i = 0; i < x.length - 1; i++) if (y.includes(x.slice(i, i + 2))) return true;
  return false;
}

const KIND_ORDER: Record<LinkClue["kind"], number> = { pin: 0, map: 0, video: 0, stamp: 1, title: 2, tag: 3 };

type ResolveResult = {
  provider: LinkProvider;
  url: string;
  title: string | null;
  /** 출처 영상 썸네일(YouTube). L2 시트 머리에 한 번 보여 준다 */
  thumbnail?: string;
  candidates: Candidate[];
  /** 후보를 어디서 얻었는지. 화면에 배지로 한 번 보여 준다 */
  source?: "description" | "comment" | "video";
  /** 영상을 읽었을 때만. 실험 기록용 — 과금 구조 검토에 쓴다 */
  scan?: { tokensIn: number; tokensOut: number; ms: number; fps: number; found: number };
  /** 후보가 비었을 때 원인. 화면에는 쓰지 않고 실험 기록용 */
  reason?: string;
};

/**
 * GET /api/link-resolve?url=
 * 링크 하나에서 부산 장소 후보를 찾는다(lab/link-save 실험).
 * 허용 호스트 밖으로는 요청을 보내지 않는다 — 단축 링크의 중간 hop 도 같다.
 */
export async function GET(request: NextRequest) {
  if (process.env.LINK_LAB_ENABLED !== "true") return new NextResponse(null, { status: 404 });
  const raw = request.nextUrl.searchParams.get("url")?.trim();

  let input: URL;
  try {
    input = new URL(raw ?? "");
  } catch {
    return NextResponse.json({ error: "url 이 올바르지 않습니다" }, { status: 400 });
  }
  if (input.protocol !== "https:") {
    return NextResponse.json({ error: "https 링크만 받습니다" }, { status: 400 });
  }

  /*
    실험용 — `mode=video` 면 설명란을 건너뛰고 영상만 읽는다. 두 경로를 같은
    링크로 비교할 때 쓴다.

    **개발 환경에서만 받는다** (소피 리뷰 #76). 이 경로는 영상마다 Gemini 를
    부르고 한 건에 3,890원이 나가는데, 가드가 `LINK_LAB_ENABLED` 하나뿐이라
    켜진 환경에서는 주소만 알면 누구나 과금을 일으킬 수 있었다. 운영에서
    비교가 필요해지면 영상별 캐시와 하루 상한을 먼저 두고 연다.
  */
  const videoOnly =
    process.env.NODE_ENV !== "production" &&
    request.nextUrl.searchParams.get("mode") === "video";

  const result: ResolveResult = { provider: "other", url: input.href, title: null, candidates: [] };

  try {
    const { url, html, blocked } = await follow(input);
    result.provider = detectProvider(url);
    // 저장은 url 로 중복을 막는다. youtu.be · shorts · &feature= 처럼 모양이 달라도 같은 영상은 한 주소로
    const videoId = result.provider === "youtube" ? youtubeVideoId(url) : null;
    result.url = videoId ? `https://www.youtube.com/watch?v=${videoId}` : url.href;

    const { title, thumbnail, clues, seconds, from, reason } = await cluesFor(result.provider, url, html);
    result.title = title;
    result.thumbnail = thumbnail;
    result.reason = blocked ? "허용 밖 호스트로 이동해 중단" : reason;
    result.candidates = videoOnly ? [] : await toCandidates(clues);
    if (result.candidates.length) result.source = from ?? "description";

    // 설명란에서 못 찾으면 영상 자체를 읽는다. 설명란이 비어 있는 쇼츠가 흔하다
    if (!result.candidates.length && videoId) {
      const scan = await scanVideo(videoId, seconds ?? null);
      if (scan) {
        result.scan = scan.usage;
        result.candidates = await toCandidates(
          scan.places.map((p) => ({
            name: p.name,
            evidence: `영상 ${timecode(p.startSec)} “${p.name}”`,
            kind: "video" as const,
          })),
        );
        if (result.candidates.length) {
          result.source = "video";
          result.reason = undefined;
        } else if (scan.places.length) {
          // 영상에서는 찾았는데 카카오에서 부산 장소로 안 붙는다 — 대개 부산 밖 영상이다
          result.reason = `영상에서 ${scan.places.length}곳을 찾았지만 부산 장소가 아님`;
        }
      } else if (seconds != null && seconds > VIDEO_SCAN_MAX_SECONDS) {
        result.reason = "영상이 길어 자동 인식을 건너뜀";
      } else {
        result.reason = "영상 분석 실패";
      }
    }

    if (!process.env.KAKAO_REST_API_KEY) result.reason ??= "서버 설정 없음";
    if (!result.candidates.length && !result.reason) {
      result.reason = clues.length ? "카카오에서 맞는 곳 없음" : "단서 없음";
    }
  } catch (error) {
    console.error("[link-resolve]", error);
    result.reason = "링크 처리 실패";
  }

  return NextResponse.json(result);
}

/**
 * 영상 주인이 쓴 댓글에서 장소 단서를 뽑는다. 설명란과 같은 규칙으로 읽는다.
 * 유튜브 API 에 "고정됨" 표시가 없어 `relevance` 순 앞쪽 + 채널 본인 작성으로 좁힌다.
 * 댓글을 막아둔 영상은 403 이라 조용히 빈 배열을 돌려준다.
 */
async function ownerCommentClues(videoId: string, channelId: string, key: string): Promise<LinkClue[]> {
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&order=relevance` +
        `&maxResults=20&textFormat=plainText&videoId=${videoId}&key=${key}`,
      { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (!res.ok) return [];

    type Thread = {
      snippet?: {
        topLevelComment?: {
          snippet?: { textOriginal?: string; authorChannelId?: { value?: string } };
        };
      };
    };
    const threads: Thread[] = (await res.json()).items ?? [];
    const mine = threads
      .map((t) => t.snippet?.topLevelComment?.snippet)
      .filter((c) => c?.authorChannelId?.value === channelId)
      .slice(0, 2); // 고정 댓글은 앞에 온다. 뒤쪽 자문자답까지 긁지 않는다

    // 설명은 단서만 뽑고 버린다 — 댓글도 같다(저장하지 않음)
    return mine.flatMap((c) => commentClues(c?.textOriginal ?? ""));
  } catch {
    return [];
  }
}

/** 92 → "1:32" */
function timecode(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

/** `PT1H2M3S` → 초. 못 읽으면 null */
function isoSeconds(iso: unknown): number | null {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(typeof iso === "string" ? iso : "");
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : null;
}

/**
 * 단축 링크를 따라간다. 지도 장소 페이지는 og:title 을 읽어야 하므로 마지막 본문도 돌려준다.
 * 허용 호스트가 아니면 따라가지도, 본문을 받지도 않는다.
 */
async function follow(start: URL): Promise<{ url: URL; html: string | null; blocked?: boolean }> {
  let url = start;

  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (!isAllowedHost(url.hostname) || url.protocol !== "https:") return { url, html: null, blocked: hop > 0 };

    const isShort = SHORT_HOSTS.includes(url.hostname);
    const needsBody = !isShort && (detectProvider(url) === "kakaomap" || detectProvider(url) === "navermap");
    if (!isShort && !needsBody) return { url, html: null };

    const res = await fetch(url, {
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SAIRO-lab)" },
    });

    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    return { url, html: needsBody && res.ok ? await readLimited(res, MAX_BODY_BYTES) : null };
  }

  throw new Error("리다이렉트가 너무 깁니다");
}

async function cluesFor(
  provider: LinkProvider,
  url: URL,
  html: string | null,
): Promise<{
  title: string | null;
  thumbnail?: string;
  clues: LinkClue[];
  /** 영상 길이(초). 유튜브만. 영상 분석의 fps 와 길이 상한에 쓴다 */
  seconds?: number | null;
  /** 단서를 어디서 얻었는지 — 설명란이 비면 고정 댓글을 본다 */
  from?: "description" | "comment";
  reason?: string;
}> {
  switch (provider) {
    case "youtube": {
      const key = process.env.YOUTUBE_API_KEY;
      const id = youtubeVideoId(url);
      if (!key) return { title: null, clues: [], reason: "서버 설정 없음" };
      if (!id) return { title: null, clues: [], reason: "영상 ID 없음" };

      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${id}&key=${key}`,
        { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) },
      );
      if (!res.ok) {
        console.error("[link-resolve] YouTube API", res.status);
        return { title: null, clues: [], reason: "영상 정보를 받지 못함" };
      }

      const item = (await res.json()).items?.[0];
      const snippet = item?.snippet;
      if (!snippet) return { title: null, clues: [], reason: "영상 없음" };

      // 설명은 단서만 뽑고 버린다(저장하지 않음)
      const fromDescription = youtubeClues(`${snippet.description ?? ""}`);
      // 요즘은 설명란 대신 고정 댓글에 장소를 적는 채널이 많다. 설명란이 빌 때만 본다(쿼터 1유닛)
      const fromComment = fromDescription.length ? [] : await ownerCommentClues(id, snippet.channelId, key);

      return {
        title: snippet.title ?? null,
        thumbnail: snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.default?.url,
        seconds: isoSeconds(item?.contentDetails?.duration),
        from: fromComment.length ? "comment" : "description",
        clues: [...fromDescription, ...fromComment, ...titleClues(snippet.title ?? "")],
      };
    }
    case "googlemap": {
      const name = googlePlaceName(url);
      return { title: name, clues: name ? [{ name, evidence: `구글 지도 “${name}”`, kind: "map" }] : [] };
    }
    case "kakaomap":
    case "navermap": {
      const name = html ? ogTitle(html) : null;
      const label = provider === "kakaomap" ? "카카오맵" : "네이버 지도";
      return {
        title: name,
        clues: name ? [{ name, evidence: `${label} “${name}”`, kind: "map" }] : [],
        reason: html ? undefined : "장소 페이지 본문 없음",
      };
    }
    default:
      return { title: null, clues: [], reason: "자동 후보 대상 아님" };
  }
}

/** 단서마다 부산 안에서 카카오 검색 1건. 같은 곳은 처음 근거만 남긴다 */
async function toCandidates(clues: LinkClue[]): Promise<Candidate[]> {
  if (!clues.length) return [];

  // 한도 안에서 작성자가 장소로 적은 줄부터 쓴다
  const ordered = [...clues].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]).slice(0, MAX_CLUES);
  const hits: (Candidate | null)[] = [];
  for (let i = 0; i < ordered.length; i += BATCH) {
    hits.push(...(await Promise.all(ordered.slice(i, i + BATCH).map(searchClue))));
  }

  const byId = new Map<string, Candidate>();
  for (const hit of hits) {
    if (hit && !byId.has(hit.kakaoId)) byId.set(hit.kakaoId, hit);
  }
  return [...byId.values()].slice(0, MAX_CANDIDATES);
}

/** 단서 하나 → 카카오 검색, 부산 주소 · 주거시설 아닌 첫 결과 */
async function searchClue(clue: LinkClue): Promise<Candidate | null> {
  try {
    // 같은 이름의 빌라 · 아파트가 첫 결과로 오는 일이 있다("씨메르") — 주거시설은 건너뛴다
    // 검색 사각형에 김해 일부가 걸친다 — 주소가 부산인 곳만
    const usable = (await searchKakao(clue.name, 5)).filter(
      (p) => !RESIDENTIAL.test(p.category ?? "") && p.addr?.startsWith("부산"),
    );
    // 첫 결과가 이름이 전혀 다른 곳일 때가 있다 — "부산타워" 를 치면 용두산공원이 1위, 부산타워가 2위다.
    // 이름이 겹치는 곳을 먼저 고르고, 없으면 지금처럼 첫 결과를 쓴다
    const place = usable.find((p) => sharesBigram(clue.name, p.name)) ?? usable[0];
    if (!place) return null;
    // 단서와 가게 이름이 두 글자도 안 겹치면 엉뚱한 곳이다 — "광복로" → "올리브영 남포점". 영어 단서는 한글 이름과 비교할 수 없어 뺀다
    if (clue.kind !== "map" && /[가-힣]/u.test(clue.name) && !sharesBigram(clue.name, place.name)) return null;
    // 해시태그는 "#부산여행" 으로 케이블카가 나오는 식이라, 이름에 태그가 그대로 들어 있을 때만 쓴다
    if (clue.kind === "tag" && !squash(place.name).includes(squash(clue.name))) return null;
    // 제목 목록엔 음식 이름이 섞인다("떡볶이"). 가게 이름과 단서가 한쪽으로 시작할 때만 — "신발원만두" ↔ "신발원"
    if (clue.kind === "title") {
      const [a, b] = [squash(place.name), squash(clue.name)];
      if (!a.startsWith(b) && !b.startsWith(a)) return null;
    }
    return { ...place, evidence: clue.evidence, kind: clue.kind };
  } catch {
    return null;
  }
}
