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
 * **이름만으로는 어느 가게인지 모른다.** 상가(상권)정보로 장소가 10만 곳이 되면서
 * 「옛날통닭」 같은 이름은 수십 곳이 됐고, 지금은 그중 하나가 자동으로 골라진다.
 * 그래서 후보마다 **주소 · 같은 이름인 장소 수 · 그 목록**을 같이 적고, 사람이 꼭
 * 봐야 하는 줄에는 `check` 에 이유를 적는다(12/17 소피 리뷰 #74). 터미널 맨 끝에
 * 그 줄만 모아 다시 보여준다.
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
import { buildIndex, matchName, nameKey, type NameMatch } from "../src/lib/placeNameMatch";

const YOUTUBE_KEY = process.env.YOUTUBE_API_KEY;
const MONGODB_URI = process.env.MONGODB_URI;

if (!YOUTUBE_KEY) throw new Error("YOUTUBE_API_KEY가 설정되지 않았습니다");
if (!MONGODB_URI) throw new Error("MONGODB_URI가 설정되지 않았습니다");

/** 유튜브가 한 번에 받는 id 수 */
const BATCH = 50;
const OUT_DIR = path.join(process.cwd(), "docs", "_internal", "video-candidates");

/** 큐레이션에서 믿는 단서. 해시태그 · 제목은 오탐이 많아 뺀다 */
const TRUSTED: LinkClue["kind"][] = ["pin", "stamp"];

/** 동명 가게를 터미널에 몇 줄까지 보여줄지. 전부는 후보 파일에 적는다 */
const TWIN_PREVIEW = 6;

type YouTubeItem = {
  id: string;
  snippet: { title: string; description?: string; channelTitle: string; publishedAt: string };
  contentDetails: { duration: string };
  status: { embeddable: boolean };
  statistics: { viewCount?: string };
};

/** 동명 가게를 사람이 고를 수 있게, 주소까지 같이 적는다 */
type SameNamePlace = { placeId: string; placeName: string; addr1: string | null };

type CandidatePlace = {
  placeId: string;
  placeName: string;
  /** 어느 가게인지 가르는 값. 이름만으로는 서면 가게와 해운대 가게가 구분되지 않는다 */
  addr1: string | null;
  clue: string;
  how: NameMatch["how"];
  evidence: string;
  /** 같은 이름(`nameKey` 기준)인 장소가 우리 DB 에 몇 곳인지. 1 이면 고를 것이 없다 */
  sameNameCount: number;
  /** 2곳 이상일 때만. 사람이 주소를 보고 골라 `placeId` 를 바꿔 끼운다 */
  sameNamePlaces?: SameNamePlace[];
  /**
   * 사람이 꼭 봐야 하는 이유. 볼 것이 없으면 null.
   *
   * 12/17 소피 리뷰에서 틀린 연결 5건이 모두 여기에 걸린다 — 부전시장→부전시장왕뽈떼기
   * · 옛날통닭앤탕→옛날통닭(수영구) · 시그니처펍 루프탑→시그니처(해운대) ·
   * 맛찬들왕소금구이해운대→소금구이 해운대 · 명품호떡→명품호떡 해운대.
   */
  check: string | null;
};

type Candidate = {
  videoId: string;
  title: string;
  channel: string;
  publishedAt: string;
  duration: string;
  viewCount: number;
  embeddable: boolean;
  /** 찾은 장소. 사람이 확인하고 틀린 것을 지우면 뺀다 */
  places: CandidatePlace[];
  /** 못 찾은 이름. 상가(상권)정보를 적재하면 줄어든다 */
  unmatched: { clue: string; evidence: string }[];
};

/**
 * 사람이 볼 이유를 적는다. 이름이 정확히 같고(`exact`) 동명도 없으면 볼 것이 없다.
 *
 * `exact` 가 아닌 것은 **어느 글자가 잘렸는지** 같이 적는다 — 「부전시장」이
 * 「부전시장왕뽈떼기」가 된 것은 그 차이를 보면 바로 보인다.
 */
function checkReason(clue: string, placeName: string, how: NameMatch["how"], sameNameCount: number): string | null {
  const reasons: string[] = [];
  if (how !== "exact") reasons.push(`이름이 다름(${how}): 「${clue}」 → 「${placeName}」`);
  if (sameNameCount >= 2) reasons.push(`같은 이름 ${sameNameCount}곳 — 주소로 골라야 함`);
  return reasons.length ? reasons.join(" · ") : null;
}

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
    .collection<{ _id: string; title: string; addr1: string | null }>("places")
    .find({})
    .project<{ _id: string; title: string; addr1: string | null }>({ title: 1, addr1: 1 })
    .toArray();
  const index = buildIndex(places.map((p) => ({ id: String(p._id), name: p.title })));

  /**
   * 같은 이름인 장소를 모아 둔다. 상가(상권)정보로 10만 곳이 되면서 「옛날통닭」
   * 같은 이름은 수십 곳이 됐다 — 지금은 그중 하나가 자동으로 골라지므로, 사람이
   * 주소를 보고 고를 수 있게 후보 파일에 같이 적는다 (12/17 소피 리뷰).
   */
  const sameName = new Map<string, SameNamePlace[]>();
  for (const p of places) {
    const key = nameKey(p.title);
    if (key.length < 2) continue;
    const list = sameName.get(key);
    const row = { placeId: String(p._id), placeName: p.title, addr1: p.addr1 ?? null };
    if (list) list.push(row);
    else sameName.set(key, [row]);
  }

  console.log(`우리 장소 ${index.length}곳으로 맞춘다 (이름이 겹치는 묶음 ${[...sameName.values()].filter((l) => l.length >= 2).length}개)`);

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

    const found = new Map<string, CandidatePlace>();
    const unmatched: Candidate["unmatched"] = [];

    for (const clue of clues) {
      const hit = matchName(clue.name, index);
      if (!hit) {
        unmatched.push({ clue: clue.name, evidence: clue.evidence });
        continue;
      }
      // 같은 장소를 가리키는 단서가 여럿이면 처음 근거만 남긴다
      if (!found.has(hit.place.id)) {
        const twins = sameName.get(hit.place.key) ?? [];
        found.set(hit.place.id, {
          placeId: hit.place.id,
          placeName: hit.place.name,
          addr1: twins.find((t) => t.placeId === hit.place.id)?.addr1 ?? null,
          clue: clue.name,
          how: hit.how,
          evidence: clue.evidence,
          sameNameCount: twins.length,
          ...(twins.length >= 2 ? { sameNamePlaces: twins } : {}),
          check: checkReason(clue.name, hit.place.name, hit.how, twins.length),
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
  /**
   * 사람이 꼭 봐야 하는 것을 끝에 모아 둔다. 후보 파일만 열면 수십 줄 중 어디를
   * 봐야 하는지 알 수 없다 — 12/17 소피 리뷰의 틀린 연결 5건이 전부 이 목록에 든다.
   */
  const needsCheck = candidates.flatMap((c) =>
    c.places.filter((p) => p.check).map((p) => ({ videoId: c.videoId, place: p })),
  );

  console.log("");
  console.log(`확인 필요                  ${needsCheck.length}개 / 찾은 ${matchTotal}개`);
  for (const { videoId, place } of needsCheck) {
    console.log(`  ${videoId}  ${place.check}`);
    console.log(`      → ${place.placeId}  ${place.placeName}  | ${place.addr1 ?? "주소없음"}`);
    // 「옛날통닭」은 34곳이다. 터미널에는 몇 줄만, 전부는 후보 파일에 있다
    const twins = (place.sameNamePlaces ?? []).filter((t) => t.placeId !== place.placeId);
    for (const twin of twins.slice(0, TWIN_PREVIEW)) {
      console.log(`        · ${twin.placeId}  ${twin.placeName}  | ${twin.addr1 ?? "주소없음"}`);
    }
    if (twins.length > TWIN_PREVIEW) {
      console.log(`        · … 외 ${twins.length - TWIN_PREVIEW}곳 (후보 파일의 sameNamePlaces 참고)`);
    }
  }

  console.log("");
  console.log(`후보 파일: ${outPath}`);
  console.log("사람이 확인한 뒤 curated_videos 에 넣는다. 이 스크립트는 DB 에 쓰지 않는다.");
  console.log("`check` 가 null 이 아닌 줄은 주소를 보고 placeId 를 고치거나 지운다.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
