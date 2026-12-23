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

type StoredBlock =
  | { type: "p"; text: string }
  | { type: "image"; url: string; caption?: string | null }
  | { type: "place"; placeId: string };

type Input = {
  _id: string;
  /** 에디터 글 · 사용자 글 (FN-104). 생략하면 editor */
  kind?: "editor" | "user";
  title: string;
  summary: string;
  /** 단락만 있는 옛 모양. `blocks` 를 쓰면 안 적어도 된다 */
  body?: string[];
  /** 본문 블록 (FN-045). 단락 · 사진 · 장소를 섞어 적는다 */
  blocks?: StoredBlock[];
  /** 글에 붙이는 말 (FN-046). 카테고리와 달리 여러 개 */
  tags?: string[];
  coverImage?: string | null;
  placeIds?: string[];
  category?: string | null;
  author?: string | null;
  hero?: boolean;
  active?: boolean;
};

/**
 * 본문 단락. `blocks` 를 적었으면 거기서 추리고, 아니면 `body` 를 쓴다.
 *
 * `body` 를 계속 채우는 이유 — 지금 화면이 그걸 읽고 있다 (FN-045). 글 하나에
 * 두 벌이 들어 있는 동안은 `blocks` 가 정본이고 `body` 는 거기서 뽑아 둔 것이다.
 */
function paragraphsOf(input: Input): string[] {
  const fromBlocks = (input.blocks ?? []).flatMap((b) =>
    b.type === "p" && b.text?.trim() ? [b.text.trim()] : [],
  );
  if (fromBlocks.length > 0) return fromBlocks;
  return (input.body ?? []).map((p) => p.trim()).filter(Boolean);
}

function check(input: Input) {
  const problems: string[] = [];
  if (!/^[a-z0-9-]{1,64}$/.test(input._id ?? "")) problems.push("_id 는 영소문자 · 숫자 · 하이픈만");
  if (input.kind && input.kind !== "editor" && input.kind !== "user") problems.push("kind 는 editor 또는 user");
  if (!input.title?.trim()) problems.push("title 이 비었다");
  if (!input.summary?.trim()) problems.push("summary 가 비었다");

  const paragraphs = paragraphsOf(input);
  if (paragraphs.length === 0) problems.push("body · blocks 둘 다 비었다");

  for (const [i, block] of (input.blocks ?? []).entries()) {
    const at = `blocks[${i}]`;
    if (block?.type === "p") {
      if (!block.text?.trim()) problems.push(`${at} 단락이 비었다`);
    } else if (block?.type === "image") {
      if (!/^https?:\/\//.test(block.url ?? "")) problems.push(`${at} 사진 주소가 http(s) 가 아니다`);
    } else if (block?.type === "place") {
      if (!/^[A-Za-z0-9:_-]{1,64}$/.test(block.placeId ?? "")) problems.push(`${at} 장소 id 모양이 아니다`);
    } else {
      problems.push(`${at} type 은 p · image · place 중 하나`);
    }
  }
  return problems;
}

/**
 * 주소에서 동 · 읍 · 면 이름만 뽑는다. 「부산광역시 사하구 다대동 …」 → 「다대동」.
 * 없으면 구 이름으로 떨어뜨린다. 같은 이름은 한 번만, 주소에 나온 순서를 지킨다.
 */
function areaNamesOf(addrs: (string | null)[]): string[] {
  const names: string[] = [];
  for (const addr of addrs) {
    if (!addr) continue;
    const dong = addr.match(/([가-힣]+(?:\d+)?(?:동|읍|면))(?:\s|$)/u)?.[1];
    const gu = addr.match(/([가-힣]+(?:구|군))(?:\s|$)/u)?.[1];
    const name = dong ?? gu;
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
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

  // 블록 안의 장소도 함께 확인한다 — 글에만 있고 placeIds 에 없는 장소가 생긴다
  const blockPlaceIds = (input.blocks ?? []).flatMap((b) => (b.type === "place" ? [b.placeId] : []));
  const wanted = [...new Set([...(input.placeIds ?? []), ...blockPlaceIds])];
  const found = wanted.length
    ? (await places.find({ _id: { $in: wanted } }).project({ _id: 1, title: 1, addr1: 1 }).toArray())
    : [];
  const foundIds = new Set(found.map((f) => String(f._id)));
  // `placeIds` 는 글에 달린 장소 목록이다 — 블록 안에만 있는 장소를 여기 섞지 않는다
  const placeIds = (input.placeIds ?? []).filter((id) => foundIds.has(id));
  const missing = wanted.filter((id) => !foundIds.has(id));

  const paragraphs = paragraphsOf(input);
  const blocks: StoredBlock[] =
    input.blocks && input.blocks.length > 0
      ? input.blocks
      : paragraphs.map((text) => ({ type: "p", text }));

  const doc = {
    // 글 파일은 우리가 쓰는 것이라 기본이 editor 다 (FN-104)
    kind: input.kind === "user" ? "user" : "editor",
    title: input.title.trim(),
    summary: input.summary.trim(),
    body: paragraphs,
    blocks,
    coverImage: input.coverImage ?? null,
    placeIds,
    category: input.category ?? null,
    author: input.author ?? null,
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean),
    // 글에 나온 장소의 동 이름. 넣을 때 뽑아 둔다 — 목록에서 장소를 다시 부르지 않으려고
    areaNames: areaNamesOf(found.map((f) => (f.addr1 as string | null) ?? null)),
    hero: input.hero === true,
    active: input.active !== false,
    updatedAt: new Date(),
  };

  if (!dry) {
    /**
     * `publishedAt` 은 처음 넣을 때만 쓴다 (FN-046). 전에는 고칠 때마다 다시 써서,
     * 오타 하나만 고쳐도 글이 목록 맨 앞으로 올라왔다. 고친 날은 `updatedAt` 이다.
     */
    await curations.updateOne(
      { _id: input._id },
      { $set: doc, $setOnInsert: { publishedAt: new Date() } },
      { upsert: true },
    );
  }

  const total = await curations.countDocuments({ active: true });
  const heroes = await curations.countDocuments({ active: true, hero: true });
  await client.close();

  console.log(`${dry ? "(dry) " : ""}${input._id} — ${doc.title}`);
  console.log(
    `  ${doc.kind} · 블록 ${doc.blocks.length}개(단락 ${doc.body.length}) · 장소 ${placeIds.length}곳 · 히어로 ${doc.hero ? "O" : "X"}`,
  );
  if (doc.areaNames.length) console.log(`  동네 ${doc.areaNames.join(" · ")}`);
  if (doc.tags.length) console.log(`  태그 ${doc.tags.join(" · ")}`);
  for (const f of found) console.log(`    O ${String(f._id)}  ${String(f.title)}`);
  for (const id of missing) console.log(`    X ${id}  ← places 에 없어서 뺐다`);
  console.log(`curations 전체 ${total} (히어로 ${heroes})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
