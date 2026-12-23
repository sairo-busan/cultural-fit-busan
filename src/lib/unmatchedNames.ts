/**
 * DB 장소와 못 이은 가게 이름을 모은다 (FN-127 후속).
 *
 * 왜 이름만 모으냐 — 카카오 로컬 API 가 준 주소 · 좌표는 저장할 수 없다(REQ-010).
 * 가게 이름은 카카오가 만든 값이 아니라 가게가 쓰는 상호라서 남길 수 있다.
 *
 * 왜 모으냐 — `places` 10만 건에 없는 가게가 어디서 반복해 빠지는지 알아야
 * 데이터를 어디부터 채울지 정할 수 있다. 술집 · 팝업 · 노점이 특히 없다.
 * 자주 나오는 이름부터 상가정보 재적재 대상에 넣거나 유나 태깅으로 넘긴다.
 *
 * 쌓이는 값에 **사람을 가리키는 것은 없다.** 이름과 횟수 · 시각뿐이고, 어떤
 * 링크에서 나왔는지도 적지 않는다 — 링크는 그 자체로 누가 무엇을 봤는지다.
 */

import { getDb } from "@/lib/mongodb";

/** 이름을 정규화한 값이 `_id` 다 — 같은 가게가 두 줄이 되지 않는다 */
type UnmatchedRow = {
  _id: string;
  name: string;
  count: number;
  firstSeenAt: Date;
  lastSeenAt: Date;
};

const COLLECTION = "link_unmatched";
/** 한 번에 받는 이름 수. 영상 하나의 후보 상한(30)보다 넉넉하게 */
const MAX_NAMES = 50;
const MAX_NAME_CHARS = 80;

/** 같은 가게를 띄어쓰기 차이로 두 줄 만들지 않는다 */
const squash = (s: string) => s.replace(/\s+/gu, "").toLowerCase();

/**
 * 못 이은 이름을 올린다. **실패해도 던지지 않는다** — 이건 기록이지 기능이 아니다.
 * 링크 저장이 이것 때문에 막히면 안 된다.
 */
export async function recordUnmatchedNames(names: string[]): Promise<void> {
  const cleaned = Array.from(
    new Set(
      names
        .map((n) => n.trim())
        .filter((n) => n.length > 0 && n.length <= MAX_NAME_CHARS),
    ),
  ).slice(0, MAX_NAMES);
  if (cleaned.length === 0) return;

  try {
    const db = await getDb();
    const now = new Date();
    await db.collection<UnmatchedRow>(COLLECTION).bulkWrite(
      cleaned.map((name) => ({
        updateOne: {
          filter: { _id: squash(name) },
          update: {
            $set: { name, lastSeenAt: now },
            $inc: { count: 1 },
            $setOnInsert: { firstSeenAt: now },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  } catch (error) {
    console.error("[link-unmatched] 기록 실패", error);
  }
}
