import { getDb } from "@/lib/mongodb";
import { getPlacesByIds } from "@/lib/placesByIds";
import type { RecommendedPlace } from "@/types/place";

/**
 * 사이로 큐레이션 — **에디터(우리)가 직접 쓰는 글** (FE-FEAT-021).
 *
 * 영상과는 다른 것이다. 영상은 남이 만든 것을 골라 오고, 큐레이션은 우리가 쓴다.
 * 그래서 테이블도 따로 둔다 — `curated_videos` 는 영상 id 와 장소 id 만 들고,
 * 이쪽은 제목 · 본문 · 사진을 들고 있다.
 *
 * 1차 범위는 **보여질 칸**이다. 글은 사람이 쓰고(`scripts/upsert-curation.ts`),
 * 화면은 홈 히어로와 상세에서 읽는다. 관리 화면은 만들지 않는다 — 세 사람이
 * 쓰는 동안은 스크립트가 빠르다.
 */

/**
 * 누가 쓴 글인지 (FN-104 · REQ-114).
 *
 * 홈 사이로픽에는 `editor` 만 나온다. 사용자 글(FN-095)이 들어와도 홈이 섞이지
 * 않게 **저장할 때부터 갈라 둔다.** 나중에 거르면 글이 쌓인 뒤에 한 번 더
 * 옮겨 적어야 한다.
 */
export type CurationKind = "editor" | "user";

export type CurationDoc = {
  /** 주소에 쓰는 글자 id. 사람이 정한다 — `gwangalli-cafe-walk` */
  _id: string;
  /** 에디터 글 · 사용자 글 (FN-104) */
  kind: CurationKind;
  title: string;
  /** 목록 카드 한 줄. 제목 아래 들어간다 */
  summary: string;
  /** 본문. 단락 배열로 둔다 — 마크다운을 쓰면 화면마다 파서가 필요하다 */
  body: string[];
  /** 히어로 · 카드 사진 */
  coverImage: string | null;
  /** 글에서 다루는 장소. 순서는 글에 나온 순서 */
  placeIds: string[];
  /** 홈 카테고리 바와 잇는다 (시장 · 온천 …) */
  category: string | null;
  /** 지은이 표시. 「사이로 에디터」 같은 이름 */
  author: string | null;
  publishedAt: Date;
  /** 홈 히어로에 올릴 글. 여러 개면 최근 것이 앞 */
  hero: boolean;
  /** 내릴 때 지우지 않고 false */
  active: boolean;
};

/** 목록 · 히어로에 쓰는 모양. 본문은 빼서 응답을 작게 둔다 */
export type CurationListItem = {
  id: string;
  title: string;
  summary: string;
  coverImage: string | null;
  category: string | null;
  author: string | null;
  publishedAt: string;
  placeCount: number;
};

export type CurationDetail = Omit<CurationListItem, "placeCount"> & {
  body: string[];
  places: RecommendedPlace[];
};

const MAX_LIMIT = 50;

function toListItem(doc: CurationDoc): CurationListItem {
  return {
    id: doc._id,
    title: doc.title,
    summary: doc.summary,
    coverImage: doc.coverImage,
    category: doc.category,
    author: doc.author,
    publishedAt: doc.publishedAt.toISOString(),
    placeCount: doc.placeIds.length,
  };
}

/**
 * 큐레이션 목록. `hero: true` 만 보려면 `heroOnly` 를 켠다 — 홈 히어로가 쓴다.
 *
 * 글이 하나도 없을 때 **빈 배열을 돌려준다.** 화면은 빈 결과를 그릴 수 있어야
 * 한다. 글을 쓰기 전에 먼저 붙여 두는 칸이라 비어 있는 것이 정상이다.
 */
export async function getCurations(params: {
  limit?: number;
  category?: string;
  heroOnly?: boolean;
  /** 생략하면 에디터 글만 (FN-104). 홈은 생략한 채로 부른다 */
  kind?: CurationKind;
}): Promise<CurationListItem[]> {
  const db = await getDb();
  const docs = await db
    .collection<CurationDoc>("curations")
    .find({
      active: true,
      kind: params.kind ?? "editor",
      ...(params.heroOnly ? { hero: true } : {}),
      ...(params.category ? { category: params.category } : {}),
    })
    .sort({ publishedAt: -1 })
    .limit(Math.min(Math.max(params.limit ?? 20, 1), MAX_LIMIT))
    .toArray();

  return docs.map(toListItem);
}

/** 상세 — 본문과 글에서 다룬 장소 */
export async function getCuration(id: string): Promise<CurationDetail | null> {
  const db = await getDb();
  const doc = await db.collection<CurationDoc>("curations").findOne({ _id: id, active: true });
  if (!doc) return null;

  const places = await getPlacesByIds(doc.placeIds);
  const { placeCount: _drop, ...rest } = toListItem(doc);

  return { ...rest, body: doc.body, places };
}
