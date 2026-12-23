/**
 * 큐레이션 글을 넣거나 고친다 (FE-FEAT-021).
 *
 * 관리 화면을 만들지 않는 이유 — 세 사람이 쓰는 동안은 JSON 파일을 고쳐 올리는
 * 쪽이 빠르고, 글 모양이 아직 바뀐다. 화면이 필요해지면 그때 만든다.
 *
 * 글 파일은 `docs/curations/` 에 둬서 커밋한다 — 팀이 같이 고치고 리뷰할 수 있어야
 * 하는 내용이다(`docs/_internal/` 은 gitignore 된다).
 *
 * 글 파일 한 개 모양 (`docs/curations/*.json`)
 *
 * ```json
 * {
 *   "_id": "gwangalli-cafe-walk",
 *   "title": "광안리에서 커피만 마시는 하루",
 *   "summary": "바다를 등지고 앉는 카페 다섯 곳",
 *   "body": ["첫 단락", "둘째 단락"],
 *   "coverImage": null,
 *   "placeIds": ["sdsc:MA0101...", "2793181"],
 *   "category": "카페",
 *   "author": "사이로 에디터",
 *   "hero": true
 * }
 * ```
 *
 * `placeIds` 는 `/api/places/by-ids?ids=…` 로 확인하고 넣는다. DB 에 없는 id 는
 * 이 스크립트가 거른다 — 화면에서 조용히 사라지는 것보다 넣을 때 아는 쪽이 낫다.
 *
 * 실행:
 *   node --env-file=.env.local --import tsx scripts/upsert-curation.ts docs/curations/dadaepo-sunset.json
 *   ... --dry
 */

import fs from "node:fs";
import { MongoClient } from "mongodb";

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("MONGODB_URI가 설정되지 않았습니다");

type Input = {
  _id: string;
  /** 에디터 글 · 사용자 글 (FN-104). 생략하면 editor */
  kind?: "editor" | "user";
  title: string;
  summary: string;
  body: string[];
  coverImage?: string | null;
  placeIds?: string[];
  category?: string | null;
  author?: string | null;
  hero?: boolean;
  active?: boolean;
};

function check(input: Input) {
  const problems: string[] = [];
  if (!/^[a-z0-9-]{1,64}$/.test(input._id ?? "")) problems.push("_id 는 영소문자 · 숫자 · 하이픈만");
  if (input.kind && input.kind !== "editor" && input.kind !== "user") problems.push("kind 는 editor 또는 user");
  if (!input.title?.trim()) problems.push("title 이 비었다");
  if (!input.summary?.trim()) problems.push("summary 가 비었다");
  if (!Array.isArray(input.body) || input.body.length === 0) problems.push("body 가 비었다");
  return problems;
}

async function main() {
  const argv = process.argv.slice(2);
  const file = argv.find((a) => !a.startsWith("--"));
  const dry = argv.includes("--dry");

  if (!file) {
    console.error("글 파일 경로를 넘겨주세요.");
    process.exit(1);
  }

  const input: Input = JSON.parse(fs.readFileSync(file, "utf8"));
  const problems = check(input);
  if (problems.length) {
    console.error("고칠 것:");
    for (const p of problems) console.error(` - ${p}`);
    process.exit(1);
  }

  const client = await new MongoClient(MONGODB_URI!).connect();
  const db = client.db("cultural_fit_busan");
  const places = db.collection<{ _id: string } & Record<string, unknown>>("places");
  const curations = db.collection<{ _id: string } & Record<string, unknown>>("curations");

  const wanted = [...new Set(input.placeIds ?? [])];
  const found = wanted.length
    ? (await places.find({ _id: { $in: wanted } }).project({ _id: 1, title: 1 }).toArray())
    : [];
  const foundIds = new Set(found.map((f) => String(f._id)));
  const placeIds = wanted.filter((id) => foundIds.has(id));
  const missing = wanted.filter((id) => !foundIds.has(id));

  const doc = {
    // 글 파일은 우리가 쓰는 것이라 기본이 editor 다 (FN-104)
    kind: input.kind === "user" ? "user" : "editor",
    title: input.title.trim(),
    summary: input.summary.trim(),
    body: input.body.map((p) => p.trim()).filter(Boolean),
    coverImage: input.coverImage ?? null,
    placeIds,
    category: input.category ?? null,
    author: input.author ?? null,
    publishedAt: new Date(),
    hero: input.hero === true,
    active: input.active !== false,
  };

  if (!dry) {
    await curations.updateOne({ _id: input._id }, { $set: doc }, { upsert: true });
  }

  const total = await curations.countDocuments({ active: true });
  const heroes = await curations.countDocuments({ active: true, hero: true });
  await client.close();

  console.log(`${dry ? "(dry) " : ""}${input._id} — ${doc.title}`);
  console.log(`  ${doc.kind} · 단락 ${doc.body.length}개 · 장소 ${placeIds.length}곳 · 히어로 ${doc.hero ? "O" : "X"}`);
  for (const f of found) console.log(`    O ${String(f._id)}  ${String(f.title)}`);
  for (const id of missing) console.log(`    X ${id}  ← places 에 없어서 뺐다`);
  console.log(`curations 전체 ${total} (히어로 ${heroes})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
