/**
 * 큐레이션 영상 후보 만들기 (FE-FEAT-021 Step 3).
 *
 * 영상 id 를 받아 → 유튜브 `videos.list` 로 임베드 가능 여부를 확인하고 →
 * 설명란에서 장소 단서를 뽑아 → 우리 `places` 에서 이름으로 찾아 →
 * **후보 파일을 떨어뜨리고 멈춘다. DB 에 쓰지 않는다.**
 *
 * 사람이 확인한 뒤에만 `curated_videos` 에 넣는다. 자동 적재하지 않는 이유는
 * 12/10 실측이다 — 설명란 타임스탬프 목록(`stamp`)에서 뽑은 장소는 거의 정확한데,
 * 해시태그 · 제목(`tag` · `title`)에서 뽑은 20곳 중 절반 이상이 엉뚱했다
 * (해월치과병원 · 박준형피부과의원 · 노희영관세사사무소). 그래서 큐레이션에서는
 * `pin` · `stamp` 단서만 쓴다. 사용자가 직접 올린 링크(lab/link-save)는 사용자가
 * 후보를 눈으로 고르므로 지금처럼 전부 쓴다.
 *
 * 실행:
 *   node --env-file=.env.local --import tsx scripts/import-videos.ts <영상id ...>
 *   node --env-file=.env.local --import tsx scripts/import-videos.ts --file ids.txt
 *
 * 쿼터 — `videos.list` 는 50건에 1 unit 이다. `search.list`(100 unit)는 쓰지 않는다.
 */

import fs from "node:fs";
import path from "node:path";
import { MongoClient } from "mongodb";
import { youtubeClues, type LinkClue } from "../src/lib/linkClues";
import { buildIndex, matchName, type NameMatch } from "../src/lib/placeNameMatch";

const YOUTUBE_KEY = process.env.YOUTUBE_API_KEY;
const MONGODB_URI = process.env.MONGODB_URI;

if (!YOUTUBE_KEY) throw new Error("YOUTUBE_API_KEY가 설정되지 않았습니다");
if (!MONGODB_URI) throw new Error("MONGODB_URI가 설정되지 않았습니다");

/** 유튜브가 한 번에 받는 id 수 */
const BATCH = 50;
const OUT_DIR = path.join(process.cwd(), "docs", "_internal", "video-candidates");

/** 큐레이션에서 믿는 단서. 해시태그 · 제목은 오탐이 많아 뺀다 */
const TRUSTED: LinkClue["kind"][] = ["pin", "stamp"];

type YouTubeItem = {
  id: string;
  snippet: { title: string; description?: string; channelTitle: string; publishedAt: string };
  contentDetails: { duration: string };
  status: { embeddable: boolean };
  statistics: { viewCount?: string };
};

type Candidate = {
  videoId: string;
  title: string;
  channel: string;
  publishedAt: string;
  duration: string;
  viewCount: number;
  embeddable: boolean;
  /** 찾은 장소. 사람이 확인하고 `keep` 을 지우면 뺀다 */
  places: { placeId: string; placeName: string; clue: string; how: NameMatch["how"]; evidence: string }[];
  /** 못 찾은 이름. 상가(상권)정보를 적재하면 줄어든다 */
  unmatched: { clue: string; evidence: string }[];
};

function readIds(argv: string[]): string[] {
  const fileFlag = argv.indexOf("--file");
  const raw =
    fileFlag >= 0
      ? fs.readFileSync(argv[fileFlag + 1], "utf8").split(/\r?\n/)
      : argv.filter((a) => !a.startsWith("--"));

  const ids = raw
    .map((s) => s.trim())
    // 주소를 그대로 붙여도 받는다 — watch?v= · youtu.be/ · shorts/
    .map((s) => s.match(/(?:v=|youtu\.be\/|shorts\/)([\w-]{11})/)?.[1] ?? s)
    .filter((s) => /^[\w-]{11}$/.test(s));

  return [...new Set(ids)];
}

async function fetchVideos(ids: string[]): Promise<YouTubeItem[]> {
  const items: YouTubeItem[] = [];

  for (let i = 0; i < ids.length; i += BATCH) {
    const chunk = ids.slice(i, i + BATCH);
    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,contentDetails,status,statistics");
    url.searchParams.set("id", chunk.join(","));
    url.searchParams.set("key", YOUTUBE_KEY!);

    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`YouTube videos.list ${res.status} ${await res.text()}`);
    items.push(...((await res.json()).items ?? []));
  }

  return items;
}

async function main() {
  const ids = readIds(process.argv.slice(2));
  if (ids.length === 0) {
    console.error("영상 id 를 넘겨주세요. 주소를 그대로 붙여도 됩니다.");
    process.exit(1);
  }
  console.log(`영상 ${ids.length}건 · videos.list ${Math.ceil(ids.length / BATCH)}회 (쿼터 ${Math.ceil(ids.length / BATCH)})`);

  const client = await new MongoClient(MONGODB_URI!).connect();
  const places = await client
    .db("cultural_fit_busan")
    .collection<{ _id: string; title: string }>("places")
    .find({})
    .project<{ _id: string; title: string }>({ title: 1 })
    .toArray();
  const index = buildIndex(places.map((p) => ({ id: String(p._id), name: p.title })));
  console.log(`우리 장소 ${index.length}곳으로 맞춘다`);

  const items = await fetchVideos(ids);
  const missing = ids.filter((id) => !items.some((it) => it.id === id));
  if (missing.length) console.log(`유튜브가 못 찾은 영상 ${missing.length}건: ${missing.join(" ")}`);

  const candidates: Candidate[] = [];
  let notEmbeddable = 0;
  let clueTotal = 0;
  let matchTotal = 0;

  for (const item of items) {
    if (!item.status.embeddable) {
      notEmbeddable++;
      console.log(` X 임베드 불가 — ${item.id} ${item.snippet.title.slice(0, 40)}`);
      continue;
    }

    const clues = youtubeClues(item.snippet.description ?? "").filter((c) =>
      TRUSTED.includes(c.kind),
    );
    clueTotal += clues.length;

    const found = new Map<string, Candidate["places"][number]>();
    const unmatched: Candidate["unmatched"] = [];

    for (const clue of clues) {
      const hit = matchName(clue.name, index);
      if (!hit) {
        unmatched.push({ clue: clue.name, evidence: clue.evidence });
        continue;
      }
      // 같은 장소를 가리키는 단서가 여럿이면 처음 근거만 남긴다
      if (!found.has(hit.place.id)) {
        found.set(hit.place.id, {
          placeId: hit.place.id,
          placeName: hit.place.name,
          clue: clue.name,
          how: hit.how,
          evidence: clue.evidence,
        });
      }
    }
    matchTotal += found.size;

    candidates.push({
      videoId: item.id,
      title: item.snippet.title,
      channel: item.snippet.channelTitle,
      publishedAt: item.snippet.publishedAt,
      duration: item.contentDetails.duration,
      viewCount: Number(item.statistics.viewCount ?? 0),
      embeddable: true,
      places: [...found.values()],
      unmatched,
    });

    const mark = found.size > 0 ? "O" : "·";
    console.log(
      ` ${mark} ${String(found.size).padStart(2)}곳 / 단서 ${String(clues.length).padStart(2)}  ${item.snippet.title.slice(0, 34)}` +
        (found.size ? `  → ${[...found.values()].map((p) => p.placeName).slice(0, 4).join(" · ")}` : ""),
    );
  }

  await client.close();

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const outPath = path.join(OUT_DIR, `candidates-${stamp}.json`);
  fs.writeFileSync(outPath, JSON.stringify(candidates, null, 2));

  const withPlaces = candidates.filter((c) => c.places.length > 0);
  const unmatchedNames = candidates.flatMap((c) => c.unmatched.map((u) => u.clue));

  console.log("");
  console.log(`임베드 불가로 뺀 영상      ${notEmbeddable}`);
  console.log(`장소가 붙은 영상           ${withPlaces.length} / ${candidates.length}`);
  console.log(`믿는 단서(pin·stamp)       ${clueTotal}개`);
  console.log(`우리 장소에서 찾은 것      ${matchTotal}개 (${clueTotal ? Math.round((matchTotal / clueTotal) * 100) : 0}%)`);
  console.log(`못 찾은 이름               ${unmatchedNames.length}개`);
  if (unmatchedNames.length) {
    console.log(`  ${[...new Set(unmatchedNames)].slice(0, 30).join(" · ")}`);
  }
  console.log("");
  console.log(`후보 파일: ${outPath}`);
  console.log("사람이 확인한 뒤 curated_videos 에 넣는다. 이 스크립트는 DB 에 쓰지 않는다.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
