/**
 * DB 장소와 못 이은 가게 이름을 많이 나온 순으로 본다 (FN-127 후속).
 *
 *   npx tsx --env-file=.env.local scripts/unmatched-names.ts [개수]
 *
 * 여기 자주 올라오는 이름이 `places` 에 채울 다음 대상이다. 상가정보에 있는데
 * 이름이 달라 못 맞춘 것인지, 아예 없는 것인지는 이름으로 한 번 검색해 보면 된다.
 */

import { MongoClient } from "mongodb";

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI 없음");
  const limit = Number(process.argv[2] ?? 30);

  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db("cultural_fit_busan");
    const rows = await db
      .collection("link_unmatched")
      .find({})
      .sort({ count: -1, lastSeenAt: -1 })
      .limit(Number.isFinite(limit) && limit > 0 ? limit : 30)
      .toArray();

    if (rows.length === 0) {
      console.log("못 이은 이름이 아직 없다");
      return;
    }

    const total = await db.collection("link_unmatched").countDocuments();
    console.log(`못 이은 이름 ${total} 가지 · 위 ${rows.length} 개\n`);
    for (const r of rows) {
      const last = new Date(r.lastSeenAt).toISOString().slice(0, 10);
      console.log(`${String(r.count).padStart(4)}회  ${r.name}  (마지막 ${last})`);
    }
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
