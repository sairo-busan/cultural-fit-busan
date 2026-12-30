import { getDb } from "@/lib/mongodb";
import { getPlacesByIds } from "@/lib/placesByIds";
import {
  districtOf,
  VIDEO_SECTIONS,
  type PlaceFacet,
  type VideoSection,
  type BoundingBox,
} from "@/lib/videoSections";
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

type PlaceRow = {
  _id: string;
  title: string;
  addr1: string | null;
  indsLclsNm?: string | null;
  indsMclsNm?: string | null;
  indsSclsNm?: string | null;
  contentTypeId?: string | null;
  lclsSystm2?: string | null;
};

/**
 * 영상 속 장소를 가볍게 읽는다 — 섹션 · 지역 분류에 쓴다 (FN-096 · 097).
 *
 * `getPlacesByIds` 를 쓰지 않는 이유는 그쪽이 점수(`score_board`)와 한 줄
 * 설명(`place_info`)까지 함께 읽기 때문이다. 여기서는 업종 · 주소만 있으면 된다.
 */
async function readPlaceFacets(ids: string[]): Promise<Map<string, PlaceFacet>> {
  if (ids.length === 0) return new Map();
  const db = await getDb();
  const rows = await db
    .collection<PlaceRow>("places")
    .find({ _id: { $in: ids } })
    .project<PlaceRow>({
      _id: 1,
      title: 1,
      addr1: 1,
      indsLclsNm: 1,
      indsMclsNm: 1,
      indsSclsNm: 1,
      contentTypeId: 1,
      lclsSystm2: 1,
    })
    .toArray();

  return new Map(
    rows.map((row) => [
      row._id,
      {
        id: row._id,
        title: row.title ?? "",
        addr1: row.addr1 ?? null,
        industryLarge: row.indsLclsNm ?? null,
        industryMiddle: row.indsMclsNm ?? null,
        industry: row.indsSclsNm ?? null,
        contentTypeId: row.contentTypeId ?? null,
        tourCategory: row.lclsSystm2 ?? null,
      },
    ]),
  );
}

/**
 * 섹션 · 지역으로 영상을 거른다.
 *
 * 영상을 지우지 않고 **맞는 장소가 몇 곳인지** 세어 거른다. 장소 한 곳만 걸려도
 * 넣으면 부산 영상은 거의 다 모든 섹션에 들어간다 (`videoSections.ts` 참고).
 */
function filterByPlaces(
  docs: CuratedVideoDoc[],
  facets: Map<string, PlaceFacet>,
  section: VideoSection | null,
  sigungu: string | null,
) {
  if (!section?.matches && !sigungu) return docs;

  return docs.filter((doc) => {
    const places = doc.placeIds.flatMap((id) => {
      const facet = facets.get(id);
      return facet ? [facet] : [];
    });

    if (sigungu) {
      // 지역은 한 곳만 그 구에 있어도 「그 구가 나오는 영상」이다 (FN-097)
      if (!places.some((p) => districtOf(p.addr1) === sigungu)) return false;
    }

    if (section?.matches) {
      const hits = places.filter(section.matches).length;
      if (hits < section.minPlaces) return false;
    }

    return true;
  });
}

/**
 * 지도 범위 안에 있는 장소만 추린다 (FN-034).
 *
 * `mapX`(경도) · `mapY`(위도) 를 그대로 범위로 거른다. 한때 GeoJSON `location` 에
 * `$geoWithin $box` 를 썼는데, `$box` 는 2dsphere 인덱스를 타지 않아(explain 상
 * COLLSCAN) 적재해 둔 값을 쓰지 못했다 — 소피 #80 리뷰. 어차피 `_id` 로 영상에
 * 달린 장소(100곳 남짓)만 보므로 좌표 인덱스가 필요한 규모가 아니고, 필드를
 * 하나 덜 들고 가는 쪽이 어긋날 자리도 없다.
 */
async function readPlaceIdsInBox(ids: string[], box: BoundingBox): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const db = await getDb();
  const rows = await db
    .collection<{ _id: string }>("places")
    .find({
      _id: { $in: ids },
      mapX: { $gte: box.minLon, $lte: box.maxLon },
      mapY: { $gte: box.minLat, $lte: box.maxLat },
    })
    .project<{ _id: string }>({ _id: 1 })
    .toArray();
  return new Set(rows.map((r) => r._id));
}

/**
 * 목록. 유튜브가 못 주는 영상(삭제 · 비공개)과 임베드 불가 영상은 **뺀다** —
 * 목록에서 누르면 못 보는 카드가 섞이는 쪽이 한 칸 비는 것보다 나쁘다.
 * 상세에서는 반대로 뺀 자리에 유튜브 링크를 보여준다.
 */
export async function getCuratedVideos(params: {
  limit?: number;
  category?: string;
  /** 키워드 섹션 키 (FN-096 · 098). 모르는 키는 라우트에서 400 으로 막는다 */
  section?: string;
  /** 구(군) 이름 — 「수영구」. 그 구의 장소가 나오는 영상만 (FN-097) */
  sigungu?: string;
  /** 지도 범위. 그 안에 장소가 하나라도 있는 영상만 (FN-034) */
  bbox?: BoundingBox | null;
}): Promise<VideoListItem[]> {
  const section = params.section ? (VIDEO_SECTIONS[params.section] ?? null) : null;
  const wanted = Math.min(Math.max(params.limit ?? 20, 1), MAX_LIMIT);

  /**
   * 거르기 전에 **더 많이 읽는다.** 섹션 · 지역 · 임베드 불가로 빠지는 영상이
   * 있어서, 원하는 수만큼 읽으면 걸러진 뒤 모자란다. 승인된 영상이 아직 적어
   * (11건) 전부 읽어도 부담이 없다.
   */
  const needsPlaces = Boolean(section?.matches || params.sigungu || params.bbox);
  const docs = await readDocs(
    { category: params.category },
    needsPlaces || section?.byViews ? MAX_LIMIT : wanted,
  );
  if (docs.length === 0) return [];

  const facets = needsPlaces
    ? await readPlaceFacets([...new Set(docs.flatMap((d) => d.placeIds))])
    : new Map<string, PlaceFacet>();

  let picked = filterByPlaces(docs, facets, section, params.sigungu?.trim() || null);
  if (picked.length === 0) return [];

  /**
   * 지도 범위는 업종 · 구 이름과 달리 **좌표로만 판정한다** — 주소 글자가 아니라
   * 지도에 보이는 자리가 기준이다. 범위 안에 장소가 하나라도 있으면 남긴다.
   * 「이 지역에서 검색」은 그 화면에 보이는 것을 찾는 일이라, 두 곳을 요구하면
   * 지도를 좁혔을 때 아무것도 안 나온다.
   */
  if (params.bbox) {
    const inBox = await readPlaceIdsInBox(
      [...new Set(picked.flatMap((d) => d.placeIds))],
      params.bbox,
    );
    picked = picked.filter((doc) => doc.placeIds.some((id) => inBox.has(id)));
    if (picked.length === 0) return [];
  }

  const metaById = await getVideoMeta(picked.map((d) => d._id));

  const items = picked.flatMap((doc) => {
    const meta = metaById.get(doc._id);
    if (!meta || !meta.embeddable) return [];
    return [{ ...meta, placeCount: doc.placeIds.length, category: doc.category }];
  });

  // 조회수 순은 유튜브가 준 값으로만 매긴다 — 우리가 들고 있는 값이 아니다 (FN-098)
  if (section?.byViews) items.sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));

  return items.slice(0, wanted);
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
