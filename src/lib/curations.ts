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
  /**
   * 본문 블록 (FN-045). 단락만 있던 글에 사진과 장소를 섞으려고 둔다.
   *
   * `body` 를 지우지 않는다 — 지금 화면이 그걸 읽고 있다. 새로 만드는 화면은
   * `blocks` 만 읽는다. 글 하나에 두 벌이 들어 있는 동안은 `blocks` 가 정본이고,
   * `body` 는 `type: "p"` 블록만 추려 둔 것이다.
   */
  blocks?: StoredBlock[];
  /** 히어로 · 카드 사진 */
  coverImage: string | null;
  /** 글에서 다루는 장소. 순서는 글에 나온 순서 */
  placeIds: string[];
  /** 홈 카테고리 바와 잇는다 (시장 · 온천 …) */
  category: string | null;
  /** 지은이 표시. 「사이로 에디터」 같은 이름 */
  author: string | null;
  publishedAt: Date;
  /** 고친 날 (FN-046). 글을 고쳐도 publishedAt 은 그대로 둔다 */
  updatedAt?: Date;
  /** 글쓴이 계정 id. 에디터 글은 null — 로그인(FN-070) 뒤에 채운다 */
  authorId?: string | null;
  /** 글에 붙인 말 (FN-046). 카테고리와 달리 여러 개 */
  tags?: string[];
  /** 글에 나온 장소의 동 이름. 넣을 때 주소에서 뽑아 둔다 (FN-046) */
  areaNames?: string[];
  /** 홈 히어로에 올릴 글. 여러 개면 최근 것이 앞 */
  hero: boolean;
  /** 내릴 때 지우지 않고 false */
  active: boolean;
};

/**
 * 본문 블록 (FN-045).
 *
 * 저장할 때는 장소를 **id 로만** 둔다. 장소 이름 · 주소를 글 안에 복사해 두면
 * 장소가 고쳐져도 글이 옛 이름을 들고 있게 된다. 화면에 보낼 때(`CurationBlock`)
 * 장소를 통째로 붙여 보낸다 — 블록마다 장소를 따로 부르면 글 하나에 요청이
 * 열 번 간다.
 */
export type StoredBlock =
  | { type: "p"; text: string }
  | { type: "image"; url: string; caption?: string | null }
  | { type: "place"; placeId: string };

/** 화면에 보내는 블록. `place` 블록에만 장소가 붙어 온다 */
export type CurationBlock =
  | { type: "p"; text: string }
  | { type: "image"; url: string; caption: string | null }
  | { type: "place"; placeId: string; place: RecommendedPlace | null };

/**
 * 목록을 어떤 모양으로 받을지 (FN-092 · 093).
 *
 * `list` 는 **`coverImage` 를 아예 안 보낸다** — 줄 목록은 사진을 그리지 않는데
 * 10건 분량의 사진 주소를 보낼 이유가 없다. 필드를 `null` 로 보내지 않고 빼는
 * 이유는, 화면이 「사진이 없는 글」과 헷갈리지 않게 하려는 것이다.
 */
export type CurationView = "feed" | "list";

/** 목록 · 히어로에 쓰는 모양. 본문은 빼서 응답을 작게 둔다 */
export type CurationListItem = {
  id: string;
  title: string;
  summary: string;
  /** `view=list` 에서는 아예 오지 않는다 */
  coverImage?: string | null;
  category: string | null;
  author: string | null;
  authorId: string | null;
  publishedAt: string;
  updatedAt: string;
  placeCount: number;
  tags: string[];
  areaNames: string[];
};

export type CurationDetail = Omit<CurationListItem, "placeCount"> & {
  coverImage: string | null;
  /** 옛 화면이 읽는다. `blocks` 의 `p` 블록만 추린 것과 같다 */
  body: string[];
  blocks: CurationBlock[];
  places: RecommendedPlace[];
};

const MAX_LIMIT = 50;

function toListItem(doc: CurationDoc, view: CurationView = "feed"): CurationListItem {
  return {
    id: doc._id,
    title: doc.title,
    summary: doc.summary,
    // 줄 목록은 사진을 안 그린다 — 주소를 보내지 않는다 (FN-093)
    ...(view === "list" ? {} : { coverImage: doc.coverImage }),
    category: doc.category,
    author: doc.author,
    authorId: doc.authorId ?? null,
    publishedAt: doc.publishedAt.toISOString(),
    // 옛 글은 고친 적이 없다 — 쓴 날이 곧 고친 날이다
    updatedAt: (doc.updatedAt ?? doc.publishedAt).toISOString(),
    placeCount: doc.placeIds.length,
    tags: doc.tags ?? [],
    areaNames: doc.areaNames ?? [],
  };
}

/**
 * 저장된 블록에 장소를 붙인다. 글에 없는 장소 id(지워진 장소)는 `place: null` 로
 * 두고 블록은 남긴다 — 글의 단락 순서가 밀리지 않아야 한다.
 */
function toBlocks(stored: StoredBlock[], places: RecommendedPlace[]): CurationBlock[] {
  const byId = new Map(places.map((p) => [p.contentId, p]));
  return stored.map((block) => {
    if (block.type === "image") return { type: "image", url: block.url, caption: block.caption ?? null };
    if (block.type === "place") return { type: "place", placeId: block.placeId, place: byId.get(block.placeId) ?? null };
    return block;
  });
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
  /** 생략하면 피드 모양 (FN-092) */
  view?: CurationView;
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

  return docs.map((doc) => toListItem(doc, params.view));
}

/** 상세 — 본문과 글에서 다룬 장소 */
export async function getCuration(id: string): Promise<CurationDetail | null> {
  const db = await getDb();
  const doc = await db.collection<CurationDoc>("curations").findOne({ _id: id, active: true });
  if (!doc) return null;

  /**
   * 블록 안의 장소도 함께 불러온다. `placeIds` 에 없는 장소가 블록에만 있을 수
   * 있어서(글을 고치며 넣고 `placeIds` 를 안 고친 경우) 합쳐서 한 번에 찾는다.
   */
  const blockPlaceIds = (doc.blocks ?? []).flatMap((b) => (b.type === "place" ? [b.placeId] : []));
  const places = await getPlacesByIds([...new Set([...doc.placeIds, ...blockPlaceIds])]);
  const { placeCount: _drop, ...rest } = toListItem(doc);

  /**
   * `blocks` 가 없는 옛 글은 `body` 단락으로 만들어 보낸다 — 새 화면이 `blocks` 만
   * 읽어도 옛 글이 빈 화면이 되지 않는다.
   */
  const stored: StoredBlock[] =
    doc.blocks && doc.blocks.length > 0
      ? doc.blocks
      : doc.body.map((text) => ({ type: "p", text }));

  return {
    ...rest,
    coverImage: doc.coverImage,
    body: doc.body,
    blocks: toBlocks(stored, places),
    // 글에 달린 장소만 — 블록에만 있는 장소는 블록 안에 들어 있다
    places: places.filter((p) => doc.placeIds.includes(p.contentId)),
  };
}
