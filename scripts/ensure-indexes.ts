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
 * **좌표 인덱스는 걸지 않는다.** 지도 범위로 찾는 기능(FN-034)은 영상에 달린
 * 장소(100곳 남짓)만 보므로 `_id` 인덱스로 이미 좁혀진다. 좌표는 그 뒤에
 * `mapX` · `mapY` 범위로 거른다 — 인덱스가 필요한 규모가 아니다.
 *
 * 한때 `location`(GeoJSON) 을 적재하고 2dsphere 를 걸었는데, `$geoWithin $box` 는
 * 2dsphere 를 타지 않아(explain 상 COLLSCAN) 걸어 둔 값을 쓰지 못했다. 소피 #80
 * 리뷰로 범위 질의로 바꿨고, 그래서 `location` 도 2dsphere 도 더는 쓰지 않는다.
 * DB 에 남아 있는 `places.location` 과 `location_2dsphere` 는 따로 지운다.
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

  // ── 영상 (트렌드)
  {
    collection: "curated_videos",
    name: "active_pickedAt",
    keys: { active: 1, pickedAt: -1 },
    why: "GET /api/videos — active 로 거르고 pickedAt 역순 (FN-096). category 는 거의 안 주므로 넣지 않는다 (소피 리뷰 #78)",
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
