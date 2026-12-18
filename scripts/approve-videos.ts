/**
 * 사람이 확인한 영상 후보를 `curated_videos` 에 넣는다 (FE-FEAT-021 Step 4).
 *
 * `import-videos.ts` 가 떨어뜨린 후보 파일을 읽는다. **사람이 먼저 손으로 고친다** —
 * 틀린 장소는 `places` 배열에서 지우고, 넣지 않을 영상은 파일에서 지운다.
 * 이 스크립트는 남아 있는 것만 넣는다.
 *
 * 장소가 0곳인 영상은 넣지 않는다 (12/7 결정 — 앱 안의 모든 영상에는 장소가 달려 있다).
 * 임베드 불가 영상도 넣지 않는다.
 *
 * 후보 파일의 `check` 가 null 이 아닌 줄은 **사람이 먼저 봐야 한다** — 이름이
 * 다르게 걸렸거나 같은 이름인 장소가 여럿이다. 주소를 보고 `placeId` 를 고치거나
 * 그 줄을 지운다. 이 스크립트는 `check` 를 보지 않는다(고친 뒤에도 값이 남으므로
 * 여기서 막으면 영원히 못 넣는다).
 *
 * **다시 실행해도 카테고리와 고른 시각을 지우지 않는다.** `--category` 를 준
 * 경우에만 카테고리를 바꾸고, `pickedAt` 은 처음 넣을 때만 찍는다 (12/17 소피 리뷰
 * 참고 — 전에는 `--category` 없이 다시 돌리면 둘 다 날아갔다).
 *
 * 실행:
 *   node --env-file=.env.local --import tsx scripts/approve-videos.ts docs/_internal/video-candidates/candidates-2026-12-10.json
 *   ... --category 시장      (이 파일의 영상 전부에 카테고리를 붙인다)
 *   ... --dry
 */

import fs from "node:fs";
import { MongoClient, type AnyBulkWriteOperation } from "mongodb";

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("MONGODB_URI가 설정되지 않았습니다");

type Candidate = {
  videoId: string;
  title: string;
  embeddable: boolean;
  places: { placeId: string; placeName: string }[];
};

type CuratedDoc = {
  _id: string;
  placeIds: string[];
  embeddable: boolean;
  pickedAt: Date;
  category: string | null;
  active: boolean;
};

async function main() {
  const argv = process.argv.slice(2);
  const file = argv.find((a) => !a.startsWith("--"));
  const dry = argv.includes("--dry");
  const categoryIndex = argv.indexOf("--category");
  // 플래그를 안 준 것과 「카테고리를 비워라」를 가른다 — 안 준 것은 그대로 둔다
  const category = categoryIndex >= 0 ? (argv[categoryIndex + 1] ?? null) : undefined;

  if (!file) {
    console.error("후보 파일 경로를 넘겨주세요.");
    process.exit(1);
  }

  const candidates: Candidate[] = JSON.parse(fs.readFileSync(file, "utf8"));
  const client = await new MongoClient(MONGODB_URI!).connect();
  const videos = client
    .db("cultural_fit_busan")
    .collection<{ _id: string } & Record<string, unknown>>("curated_videos");
  const places = client
    .db("cultural_fit_busan")
    .collection<{ _id: string } & Record<string, unknown>>("places");

  const ops: AnyBulkWriteOperation<{ _id: string } & Record<string, unknown>>[] = [];
  let noPlace = 0;
  let notEmbeddable = 0;
  let missingPlace = 0;

  for (const c of candidates) {
    if (!c.embeddable) {
      notEmbeddable++;
      continue;
    }
    if (!c.places?.length) {
      noPlace++;
      continue;
    }

    // 사람이 지운 장소 id 를 넣지 않도록, DB 에 실제로 있는 것만 남긴다
    const ids = [...new Set(c.places.map((p) => p.placeId))];
    const found = await places.find({ _id: { $in: ids } }).project({ _id: 1 }).toArray();
    const foundIds = new Set(found.map((f) => String(f._id)));
    const placeIds = ids.filter((id) => foundIds.has(id));
    missingPlace += ids.length - placeIds.length;

    if (placeIds.length === 0) {
      noPlace++;
      continue;
    }

    const set: Partial<Omit<CuratedDoc, "_id">> = {
      placeIds,
      embeddable: true,
      active: true,
      // `--category` 를 준 경우에만 덮는다. 안 주면 DB 에 있던 값을 그대로 둔다
      ...(category !== undefined ? { category } : {}),
    };
    ops.push({
      updateOne: {
        filter: { _id: c.videoId },
        update: {
          $set: set,
          // 고른 시각은 처음 넣을 때만. 다시 돌렸다고 목록 순서가 바뀌면 안 된다
          $setOnInsert: { pickedAt: new Date(), ...(category === undefined ? { category: null } : {}) },
        },
        upsert: true,
      },
    });
    console.log(` O ${c.videoId}  장소 ${placeIds.length}곳  ${c.title.slice(0, 40)}`);
  }

  if (!dry && ops.length) await videos.bulkWrite(ops, { ordered: false });

  const total = await videos.countDocuments({ active: true });
  await client.close();

  console.log("");
  console.log(`넣은 영상            ${dry ? "(dry) " : ""}${ops.length}`);
  console.log(`장소 없어 뺀 영상    ${noPlace}`);
  console.log(`임베드 불가로 뺀 것  ${notEmbeddable}`);
  console.log(`DB 에 없던 장소 id   ${missingPlace}`);
  console.log(`curated_videos 전체  ${total}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
