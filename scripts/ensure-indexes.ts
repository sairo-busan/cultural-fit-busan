/**
 * 인덱스 걸기 — 홈 탭이 쓰는 질의가 컬렉션을 통째로 읽지 않게 한다.
 *
 * 지금까지 인덱스를 하나도 걸지 않았다(`_id` 는 자동). `places` 가 101,981행이라
 * 「이름으로 찾기」 한 번이 10만 행을 읽는다. 홈 탭에서 목록을 세 군데서 부르므로
 * 그대로 두면 한 화면에 30만 행이다.
 *
 * 돌리는 법 — `npx tsx --env-file=.env.local scripts/ensure-indexes.ts`
 *
 * 여러 번 돌려도 된다. 이미 있으면 MongoDB 가 그냥 지나간다(같은 이름 · 같은 키일
 * 때). 키가 같은데 이름만 다르면 오류가 나므로 이름을 명시해 둔다.
 *
 * **좌표 인덱스(2dsphere)는 여기서 만들지 않는다.** `places` 는 좌표를 `mapX` ·
 * `mapY` 두 숫자로 들고 있어서 GeoJSON 이 아니다. 2dsphere 를 걸려면 10만 행에
 * `location: { type: "Point", coordinates: [x, y] }` 를 새로 써야 한다. 지도 범위로
 * 찾는 기능(FN-034)을 만들 때 같이 하는 쪽이 맞다 — 지금은 쓰는 곳이 없다.
 * `--geo` 를 붙이면 그 적재까지 한다(아래 `backfillLocation`).
 */

import { MongoClient, type Db, type IndexSpecification, type CreateIndexesOptions } from "mongodb";

type IndexPlan = {
  collection: string;
  name: string;
  keys: IndexSpecification;
  options?: CreateIndexesOptions;
  /** 왜 거는지 — 쓰는 질의를 적어 둔다 */
  why: string;
};

const PLANS: IndexPlan[] = [
  // ── 큐레이션 (사이로픽)
  {
    collection: "curations",
    name: "active_kind_category_publishedAt",
    keys: { active: 1, kind: 1, category: 1, publishedAt: -1 },
    why: "GET /api/curations — active · kind · category 로 거르고 publishedAt 역순 (FN-092 · 094 · 104)",
  },
  {
    collection: "curations",
    name: "active_updatedAt",
    keys: { active: 1, updatedAt: -1 },
    why: "고친 순 정렬 (FN-046)",
  },
  {
    collection: "curations",
    name: "placeIds",
    keys: { placeIds: 1 },
    why: "장소 하나가 어느 글에 나왔는지 — 멀티키",
  },

  // ── 영상 (트렌드)
  {
    collection: "curated_videos",
    name: "active_category_pickedAt",
    keys: { active: 1, category: 1, pickedAt: -1 },
    why: "GET /api/videos — 목록 · 카테고리 집계 (FN-096)",
  },
  {
    collection: "curated_videos",
    name: "placeIds",
    keys: { placeIds: 1 },
    why: "장소 id 로 영상 찾기 — 지역(구) 분류가 이걸로 역추적한다 (FN-097). 멀티키",
  },

  // ── 장소
  {
    collection: "places",
    name: "title",
    keys: { title: 1 },
    why: "이름으로 장소 찾기 — 링크에서 찾은 장소를 DB 와 잇는다 (FN-127)",
  },
  {
    collection: "places",
    name: "addr1",
    keys: { addr1: 1 },
    why: "주소 앞머리로 구 거르기 (FN-097). 접두사 정규식은 인덱스를 탄다",
  },

  // ── 점수 · 설명 (장소 조회가 매번 함께 읽는다)
  {
    collection: "score_board",
    name: "contentId",
    keys: { contentId: 1 },
    why: "getPlacesByIds 가 contentId 로 점수를 찾는다",
  },
  {
    collection: "place_info",
    name: "placeId",
    keys: { placeId: 1 },
    why: "같은 조회에서 한 줄 설명을 찾는다",
  },
  {
    collection: "link_unmatched",
    name: "count_lastSeenAt",
    keys: { count: -1, lastSeenAt: -1 },
    why: "못 이은 이름을 많이 나온 순으로 본다 (scripts/unmatched-names.ts)",
  },
];

async function ensure(db: Db, plan: IndexPlan) {
  const collection = db.collection(plan.collection);
  try {
    const created = await collection.createIndex(plan.keys, {
      ...plan.options,
      name: plan.name,
      background: true,
    });
    console.log(`  ✓ ${plan.collection}.${created}`);
  } catch (error) {
    const message = (error as Error).message;
    console.log(`  ✗ ${plan.collection}.${plan.name} — ${message}`);
    return false;
  }
  return true;
}

/**
 * `mapX` · `mapY` 를 GeoJSON 으로 옮겨 적고 2dsphere 를 건다. `--geo` 를 붙여야 돈다.
 *
 * 10만 행에 필드를 하나 더하는 일이라 되돌리기가 번거롭다 — 쓰는 기능(FN-034)을
 * 만들 때 함께 돌린다. 좌표가 없는 곳(적재가 비워 둔 1곳)은 건너뛴다.
 */
async function backfillLocation(db: Db) {
  const places = db.collection("places");
  const missing = await places.countDocuments({
    mapX: { $ne: null },
    mapY: { $ne: null },
    location: { $exists: false },
  });
  console.log(`\n좌표 옮겨 적기 — 대상 ${missing.toLocaleString()}곳`);
  if (missing === 0) {
    console.log("  이미 다 돼 있다");
  } else {
    const result = await places.updateMany(
      { mapX: { $ne: null }, mapY: { $ne: null }, location: { $exists: false } },
      [{ $set: { location: { type: "Point", coordinates: ["$mapX", "$mapY"] } } }],
    );
    console.log(`  ✓ ${result.modifiedCount.toLocaleString()}곳`);
  }
  await ensure(db, {
    collection: "places",
    name: "location_2dsphere",
    keys: { location: "2dsphere" },
    why: "지도 범위로 장소 찾기 (FN-034)",
  });
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI 가 없습니다 — .env.local 을 확인하세요");

  const client = await new MongoClient(uri).connect();
  try {
    const db = client.db("cultural_fit_busan");

    console.log("인덱스 걸기\n");
    let ok = 0;
    for (const plan of PLANS) {
      console.log(`${plan.why}`);
      if (await ensure(db, plan)) ok += 1;
    }
    console.log(`\n${ok} / ${PLANS.length} 건`);

    if (process.argv.includes("--geo")) {
      await backfillLocation(db);
    } else {
      console.log("\n좌표 인덱스(2dsphere)는 건너뛴다. 필요하면 --geo 를 붙인다");
    }

    console.log("\n현재 인덱스");
    for (const name of [
      "curations",
      "curated_videos",
      "places",
      "score_board",
      "place_info",
      "link_unmatched",
    ]) {
      const list = await db.collection(name).indexes();
      console.log(`  ${name} — ${list.map((i) => i.name).join(" · ")}`);
    }
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
