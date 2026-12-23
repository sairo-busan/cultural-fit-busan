/**
 * 이미 들어 있는 큐레이션 글을 새 모양으로 옮겨 적는다.
 *
 * 돌리는 법 — `npx tsx --env-file=.env.local scripts/migrate-curations.ts`
 * 먼저 보려면 `--dry` 를 붙인다.
 *
 * 하는 일
 *
 * 1. `kind` 가 없는 글에 `"editor"` 를 넣는다 (FN-104). 지금 들어 있는 글은
 *    전부 우리가 쓴 것이다. `kind` 가 없으면 홈 질의(`kind: "editor"`)에
 *    걸리지 않아 사이로픽이 통째로 비어 보인다.
 * 2. `updatedAt` 이 없는 글에 `publishedAt` 을 복사한다 (FN-046). 고친 적이
 *    없으니 쓴 날이 곧 고친 날이다.
 * 3. `blocks` 가 없는 글을 `body` 단락에서 만들어 넣는다 (FN-045). 단락마다
 *    `{ type: "p" }` 하나다. 사진 · 장소 블록은 사람이 글을 고치면서 넣는다.
 *
 * 여러 번 돌려도 된다 — 이미 있는 값은 건드리지 않는다.
 */

import { MongoClient } from "mongodb";

type Row = {
  _id: string;
  title?: string;
  kind?: string;
  body?: string[];
  blocks?: unknown[];
  publishedAt?: Date;
  updatedAt?: Date;
};

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI 가 없습니다 — .env.local 을 확인하세요");
  const dry = process.argv.includes("--dry");

  const client = await new MongoClient(uri).connect();
  try {
    const curations = client.db("cultural_fit_busan").collection<Row>("curations");
    const docs = await curations.find({}).toArray();
    console.log(`글 ${docs.length}건${dry ? " (dry)" : ""}\n`);

    let touched = 0;
    for (const doc of docs) {
      const set: Record<string, unknown> = {};

      if (doc.kind !== "editor" && doc.kind !== "user") set.kind = "editor";
      if (!doc.updatedAt) set.updatedAt = doc.publishedAt ?? new Date();
      if (!Array.isArray(doc.blocks) || doc.blocks.length === 0) {
        const paragraphs = (doc.body ?? []).map((text) => text.trim()).filter(Boolean);
        if (paragraphs.length > 0) set.blocks = paragraphs.map((text) => ({ type: "p", text }));
      }

      if (Object.keys(set).length === 0) {
        console.log(`  - ${doc._id} — 고칠 것 없음`);
        continue;
      }

      touched += 1;
      console.log(`  ✓ ${doc._id} — ${Object.keys(set).join(" · ")}`);
      if (!dry) await curations.updateOne({ _id: doc._id }, { $set: set });
    }

    console.log(`\n${touched} / ${docs.length} 건 고쳤다${dry ? " (dry — 쓰지 않았다)" : ""}`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
