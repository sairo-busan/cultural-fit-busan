import { getDb } from "@/lib/mongodb";
import { getPlacesByIds } from "@/lib/placesByIds";
import { getVideoMeta, type VideoMeta } from "@/lib/youtubeVideos";
import type { RecommendedPlace } from "@/types/place";

/**
 * 사이로가 고른 영상 (FE-FEAT-021 Step 4).
 *
 * `curated_videos` 에는 **영상 id 와 영상 속 장소 id 만** 둔다. 제목 · 썸네일 ·
 * 조회수는 유튜브에서 매번 받는다(`youtubeVideos.ts` 참고 — 약관 · 변하는 값).
 *
 * 12/7 회의 결정 — 트렌드 영상은 **장소가 뽑히는 것만** 넣는다. 그래서 목록에
 * 장소 0곳인 영상이 나오지 않는다. 적재 쪽(`scripts/approve-videos.ts`)이 막고,
 * 여기서도 한 번 더 막는다. 둘 중 하나가 뚫려도 화면에는 안 나온다.
 *
 * 유튜브를 부르지 못하면 `YouTubeUnavailableError` 가 여기를 그대로 통과해
 * 라우트에서 500 이 된다 — 화면은 「다시 시도」를 띄운다. 빈 목록 · 404 로
 * 바꾸지 않는다(그러면 고칠 수 있는 문제가 「없는 영상」으로 보인다).
 */

export type CuratedVideoDoc = {
  /** 유튜브 영상 id */
  _id: string;
  /** 영상에 나온 순서(타임스탬프 순)대로 둔다 */
  placeIds: string[];
  /** 적재 시점 임베드 가능 여부. 화면은 유튜브 응답을 다시 본다 */
  embeddable: boolean;
  pickedAt: Date;
  /** 홈 카테고리 바와 잇는다 (시장 · 온천 …). 아직 안 붙인 영상은 null */
  category: string | null;
  /** 내릴 때 지우지 않고 false */
  active: boolean;
};

export type VideoListItem = VideoMeta & {
  /** 영상 속 장소 수. 카드에 「장소 5곳」으로 보여준다 */
  placeCount: number;
  category: string | null;
};

export type VideoDetail = VideoMeta & {
  category: string | null;
  /** 영상에 나온 순서 */
  places: RecommendedPlace[];
};

const MAX_LIMIT = 50;

async function readDocs(filter: Partial<{ category: string }>, limit: number) {
  const db = await getDb();
  return db
    .collection<CuratedVideoDoc>("curated_videos")
    .find({
      active: true,
      // 장소가 없는 영상은 꺼내지 않는다 (12/7 결정)
      "placeIds.0": { $exists: true },
      ...(filter.category ? { category: filter.category } : {}),
    })
    .sort({ pickedAt: -1 })
    .limit(Math.min(Math.max(limit, 1), MAX_LIMIT))
    .toArray();
}

/**
 * 목록. 유튜브가 못 주는 영상(삭제 · 비공개)과 임베드 불가 영상은 **뺀다** —
 * 목록에서 누르면 못 보는 카드가 섞이는 쪽이 한 칸 비는 것보다 나쁘다.
 * 상세에서는 반대로 뺀 자리에 유튜브 링크를 보여준다.
 */
export async function getCuratedVideos(params: {
  limit?: number;
  category?: string;
}): Promise<VideoListItem[]> {
  const docs = await readDocs({ category: params.category }, params.limit ?? 20);
  if (docs.length === 0) return [];

  const metaById = await getVideoMeta(docs.map((d) => d._id));

  return docs.flatMap((doc) => {
    const meta = metaById.get(doc._id);
    if (!meta || !meta.embeddable) return [];
    return [{ ...meta, placeCount: doc.placeIds.length, category: doc.category }];
  });
}

/** 상세. 영상 하나 + 영상 속 장소 */
export async function getCuratedVideo(videoId: string): Promise<VideoDetail | null> {
  const db = await getDb();
  const doc = await db
    .collection<CuratedVideoDoc>("curated_videos")
    .findOne({ _id: videoId, active: true });
  if (!doc) return null;

  const [metaById, places] = await Promise.all([
    getVideoMeta([doc._id]),
    getPlacesByIds(doc.placeIds),
  ]);

  const meta = metaById.get(doc._id);
  // 유튜브가 못 주는 영상은 상세도 열지 않는다 — 제목조차 그릴 수 없다
  if (!meta) return null;

  return { ...meta, category: doc.category, places };
}

/** 홈 카테고리 바 — 영상이 있는 카테고리만, 많은 순 */
export async function getVideoCategories(): Promise<{ category: string; count: number }[]> {
  const db = await getDb();
  const rows = await db
    .collection<CuratedVideoDoc>("curated_videos")
    .aggregate<{ _id: string; count: number }>([
      { $match: { active: true, category: { $ne: null }, "placeIds.0": { $exists: true } } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ])
    .toArray();

  return rows.map((r) => ({ category: r._id, count: r.count }));
}
