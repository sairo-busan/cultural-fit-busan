/**
 * 큐레이션에 넣을 영상 후보를 찾는다 (FE-FEAT-021 Step 3 앞단).
 *
 * **고르는 기준은 인기가 아니라 설명란이다.** 12/10 실측 — 설명란에 타임스탬프
 * 장소 목록(`stamp`)이나 `📍` 목록(`pin`)이 있는 영상만 장소가 제대로 뽑힌다.
 * 조회수 200만인 쇼츠는 설명란이 비어 있어서 아무것도 못 뽑는다.
 *
 * 그래서 `search.list` 로 넓게 긁고 → `videos.list` 로 설명란을 받아 →
 * **단서가 N개 이상인 영상만** 남긴다. 사람이 볼 목록을 줄이는 것이 목적이다.
 *
 * 쿼터 — `search.list` 는 한 번에 **100 units**(하루 10,000). 질의 수 × 100 이
 * 그날 예산이다. `videos.list` 는 50건에 1.
 *
 * 실행:
 *   node --env-file=.env.local --import tsx scripts/find-videos.ts
 *   node --env-file=.env.local --import tsx scripts/find-videos.ts --min-clues 5 --months 18
 *   node --env-file=.env.local --import tsx scripts/find-videos.ts --query "부산 맛집" --query "서면 카페"
 */

import fs from "node:fs";
import path from "node:path";
import { youtubeClues, type LinkClue } from "../src/lib/linkClues";

const YOUTUBE_KEY = process.env.YOUTUBE_API_KEY;
if (!YOUTUBE_KEY) throw new Error("YOUTUBE_API_KEY가 설정되지 않았습니다");

/**
 * 기본 질의. 「코스 · 맛집 · 1박2일」처럼 **여러 곳을 돌아보는 영상**을 노린다 —
 * 그런 영상이 설명란에 목록을 적는다. 「부산 여행」만 넣으면 반응 영상 · 뉴스가 섞인다.
 */
const DEFAULT_QUERIES = [
  "부산 맛집 코스",
  "부산 여행 1박2일 코스",
  "부산 카페 추천",
  "해운대 맛집",
  "광안리 맛집 카페",
  "서면 맛집",
  "전포 카페 거리",
  "남포동 자갈치 먹방 코스",
  "부산 가볼만한곳 추천",
  "기장 카페 드라이브",
  "영도 흰여울길 코스",
  "부산 로컬 맛집 투어",
];

/** 큐레이션에 쓸 만하다고 볼 최소 단서 수. 1~2개는 장소 하나 소개 영상이라 목록이 아니다 */
const DEFAULT_MIN_CLUES = 3;
/**
 * 「핫한 영상」을 어떻게 고르나 — 유튜브 API 에는 **급상승 정렬이 없다.**
 * `search.list` 의 `order` 는 relevance · date · viewCount · rating · title 뿐이고,
 * 급상승 목록(`videos.list?chart=mostPopular`)은 전국 인기 목록이라 「부산 여행」으로
 * 좁힐 수 없다.
 *
 * 그래서 **최근 기간 안에서 조회수순으로 긁고, 조회수 ÷ 업로드 후 일수**로 다시 세운다.
 * 반년 전 100만보다 2주 전 20만이 지금 뜨는 영상이다.
 */
const DEFAULT_ORDER = "viewCount";
const DEFAULT_MONTHS = 6;
const TRUSTED: LinkClue["kind"][] = ["pin", "stamp"];

/**
 * 부산 영상인지 제목으로 가른다. 「맛집 코스」 같은 질의가 오사카 · 전라도 · 경주 ·
 * 공주 영상을 함께 끌어온다 — 12/10 실측에서 89건 중 9건이 그랬다. 설명란에 목록이
 * 있으니 단서 필터로는 걸러지지 않는다.
 *
 * `釜山` 을 넣은 이유 — 일본어 제목의 부산 여행 영상이 있다.
 */
const BUSAN_PLACE = /부산|釜山|해운대|광안리|광안|서면|전포|남포동|영도|기장|송도|다대포|자갈치|감천|태종대|흰여울|동래|송정|용호|경성대|부전|구포|사상|초량|오륙도|밀락|이기대|암남/u;
const OUT_DIR = path.join(process.cwd(), "docs", "_internal", "video-candidates");

type SearchItem = { id?: { videoId?: string } };
type VideoItem = {
  id: string;
  snippet?: { title?: string; description?: string; channelTitle?: string; publishedAt?: string };
  contentDetails?: { duration?: string };
  status?: { embeddable?: boolean };
  statistics?: { viewCount?: string };
};

async function yt<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("key", YOUTUBE_KEY!);

  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`${path} ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function args(name: string): string[] {
  const out: string[] = [];
  process.argv.forEach((a, i) => {
    if (a === `--${name}` && process.argv[i + 1]) out.push(process.argv[i + 1]);
  });
  return out;
}

async function main() {
  const queries = args("query").length ? args("query") : DEFAULT_QUERIES;
  const minClues = Number(arg("min-clues") ?? DEFAULT_MIN_CLUES);
  const months = Number(arg("months") ?? DEFAULT_MONTHS);
  const order = arg("order") ?? DEFAULT_ORDER;
  const publishedAfter = new Date(Date.now() - months * 30 * 864e5).toISOString();

  console.log(`질의 ${queries.length}개 · 최근 ${months}개월 · ${order} 순 · 단서 ${minClues}개 이상`);
  console.log(`search.list 쿼터 ${queries.length * 100} units (하루 10,000)\n`);

  const ids = new Set<string>();
  for (const q of queries) {
    const res = await yt<{ items?: SearchItem[] }>("search", {
      part: "id",
      q,
      type: "video",
      regionCode: "KR",
      relevanceLanguage: "ko",
      order,
      maxResults: "50",
      publishedAfter,
    });
    const found = (res.items ?? []).flatMap((i) => (i.id?.videoId ? [i.id.videoId] : []));
    found.forEach((id) => ids.add(id));
    console.log(` ${q.padEnd(22)} ${String(found.length).padStart(3)}건  누적 ${ids.size}`);
  }

  const all = [...ids];
  console.log(`\n영상 ${all.length}건 · videos.list ${Math.ceil(all.length / 50)}회\n`);

  const kept: {
    videoId: string;
    title: string;
    channel: string;
    publishedAt: string;
    viewCount: number;
    clues: number;
    duration: string;
    /** 조회수 ÷ 업로드 후 일수 — 지금 뜨는 정도 */
    perDay: number;
    days: number;
  }[] = [];
  let noClue = 0;
  let notEmbeddable = 0;
  let notBusan = 0;

  for (let i = 0; i < all.length; i += 50) {
    const res = await yt<{ items?: VideoItem[] }>("videos", {
      part: "snippet,contentDetails,status,statistics",
      id: all.slice(i, i + 50).join(","),
    });

    for (const item of res.items ?? []) {
      if (item.status?.embeddable !== true) {
        notEmbeddable++;
        continue;
      }
      if (!BUSAN_PLACE.test(item.snippet?.title ?? "")) {
        notBusan++;
        continue;
      }
      const clues = youtubeClues(item.snippet?.description ?? "").filter((c) =>
        TRUSTED.includes(c.kind),
      );
      if (clues.length < minClues) {
        noClue++;
        continue;
      }
      const views = Number(item.statistics?.viewCount ?? 0);
      const published = item.snippet?.publishedAt ?? "";
      // 올린 날 올린 영상이 분모 0 이 되지 않게 최소 1일로 본다
      const days = Math.max(1, Math.round((Date.now() - new Date(published).getTime()) / 864e5));
      kept.push({
        videoId: item.id,
        title: item.snippet?.title ?? "",
        channel: item.snippet?.channelTitle ?? "",
        publishedAt: published.slice(0, 10),
        viewCount: views,
        clues: clues.length,
        duration: item.contentDetails?.duration ?? "",
        perDay: Math.round(views / days),
        days,
      });
    }
  }

  // 지금 뜨는 순으로 세운다. 단서 수는 이미 걸러낸 조건이라 정렬 기준으로 쓰지 않는다
  const sortKey = arg("sort") ?? "perDay";
  kept.sort((a, b) =>
    sortKey === "views" ? b.viewCount - a.viewCount : b.perDay - a.perDay || b.viewCount - a.viewCount,
  );

  console.log("조회수/일   조회수    일수 단서  날짜        채널 / 제목");
  for (const k of kept) {
    console.log(
      ` ${String(k.perDay).padStart(8)} ${String(k.viewCount).padStart(9)} ${String(k.days).padStart(5)} ${String(k.clues).padStart(4)}  ${k.publishedAt}  ${k.channel.slice(0, 12).padEnd(13)} ${k.title.slice(0, 40)}`,
    );
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const idsPath = path.join(OUT_DIR, `found-ids-${stamp}.txt`);
  fs.writeFileSync(idsPath, kept.map((k) => k.videoId).join("\n") + "\n");

  console.log("");
  console.log(`찾은 영상            ${all.length}`);
  console.log(`임베드 불가로 뺀 것  ${notEmbeddable}`);
  console.log(`제목에 부산 지명 없어 뺀 것  ${notBusan}`);
  console.log(`단서 ${minClues}개 미만으로 뺀 것  ${noClue}`);
  console.log(`남은 후보            ${kept.length}`);
  console.log("");
  console.log(`영상 id 목록: ${idsPath}`);
  console.log(`다음: node --env-file=.env.local --import tsx scripts/import-videos.ts --file ${idsPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
