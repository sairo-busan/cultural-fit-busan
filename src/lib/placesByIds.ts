import { getDb } from "@/lib/mongodb";
import type { Place, PlaceInfoItem, RecommendedPlace } from "@/types/place";

/**
 * 저장한 장소를 id 로 조회한다.
 *
 * `/api/recommend` 은 `score_board`(118행) 에 있는 곳만 돌려준다 — CF8 점수가 있는
 * 큐레이션 장소다. 그런데 `places` 에는 2,239곳이 있어서, 그 밖의 장소를 저장하면
 * 저장 탭이 카탈로그에서 못 찾고 행을 버린다(`savedFolders.ts` 의 `savedRows`).
 * 「저장했다」는 토스트는 떴는데 저장 탭에 없는 상태가 된다.
 *
 * 그래서 저장 목록은 추천 상위 N 이 아니라 **저장한 id** 로 조회해야 한다.
 * 점수가 없는 장소는 점수 자리를 null 로 채워 돌려준다 — 저장 탭은 사진 · 이름 ·
 * 주소만 쓰고, 적합도가 없는 행은 이미 맨 아래로 보낸다(`visibleRows`).
 *
 * id 체계 — 접두사가 없으면 TourAPI `contentId` 다. 기존에 저장해 둔 id 가 전부
 * 접두사 없는 형태라 이 규칙을 바꾸면 사용자의 저장 목록이 깨진다. 다른 출처는
 * `sdsc:{bizesId}` 처럼 접두사를 붙인다.
 */

/** 한 번에 조회하는 id 수. 저장 폴더가 아무리 커도 이 정도면 덮는다 */
export const MAX_IDS = 300;

const SOURCE_PREFIX = /^([a-z]+):(.+)$/;

type PlaceDoc = {
  _id: string;
  contentTypeId: string;
  title: string;
  addr1: string | null;
  addr2: string;
  mapX: number | null;
  mapY: number | null;
  firstImage: string | null;
  customImage?: string | null;
  images?: string[];
  homepage: string | null;
  overview: string | null;
  tel: string | null;
  cpyrhtDivCd: string | null;
  info?: PlaceInfoItem[];
  eventStartDate?: string;
  eventEndDate?: string;
  barrierFree?: boolean | null;
  /** 상가(상권)정보로 들어온 장소에만 있다. 없으면 TourAPI 출처다 */
  source?: "tour" | "sdsc";
  /** 상가(상권)정보 업종 소분류. 장소 시트에서 「무슨 가게인지」 한 줄로 쓴다 */
  indsSclsNm?: string | null;
};

type ScoreBoardDoc = {
  placeId: string;
  contentId: string | null;
  calmnessScore: number | null;
  energyScore: number | null;
  localScore: number | null;
  landmarkScore: number | null;
  stayDeeplyScore: number | null;
  diverseExperienceScore: number | null;
  soloScore: number | null;
  coupleFriendScore: number | null;
  parentsScore: number | null;
  kidsScore: number | null;
  petScore: number | null;
  sunnyScore: number | null;
  rainyScore: number | null;
  cloudyScore: number | null;
  springScore: number | null;
  summerScore: number | null;
  autumnScore: number | null;
  winterScore: number | null;
  morningScore: number | null;
  afternoonScore: number | null;
  eveningScore: number | null;
  indoorOutdoor: "INDOOR" | "OUTDOOR" | "MIXED" | null;
  petAllowed?: boolean | null;
  placeType?: Place["placeType"];
  petCondition?: string | null;
};

type PlaceInfoDoc = {
  placeId: string;
  placeName: string | null;
  placeDesc: string | null;
  placeNameEn?: string | null;
  placeDescEn?: string | null;
};

const INDOOR_OUTDOOR_MAP: Record<string, "indoor" | "outdoor" | "mixed"> = {
  INDOOR: "indoor",
  OUTDOOR: "outdoor",
  MIXED: "mixed",
};

/**
 * 쉼표로 이어 붙인 id 를 읽는다. 빈 값 · 중복 · 공백은 버리고, 순서는 처음 나온
 * 순서를 지킨다. 길이를 제한하는 이유는 하나의 요청이 DB 를 통째로 긁지 못하게
 * 하는 것이다 — `$in` 에 그대로 들어간다.
 */
export function parseIds(raw: string | null): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const id = part.trim();
    // 접두사 구분자(:)와 영숫자 · 하이픈 · 밑줄만 받는다. 정규식 메타문자를 거른다
    if (!id || !/^[A-Za-z0-9:_-]{1,64}$/.test(id)) continue;
    seen.add(id);
    if (seen.size >= MAX_IDS) break;
  }
  return [...seen];
}

/**
 * id 그대로 `places._id` 를 찾는다. 접두사 없는 id 는 TourAPI, 접두사가 있으면
 * 그 접두사를 포함한 문자열이 그대로 `_id` 다 (`sdsc:12345`).
 */
export async function getPlacesByIds(ids: string[]): Promise<RecommendedPlace[]> {
  if (ids.length === 0) return [];

  const db = await getDb();
  const placeDocs = await db
    .collection<PlaceDoc>("places")
    .find({ _id: { $in: ids } })
    .toArray();
  if (placeDocs.length === 0) return [];

  // 점수 · 한 줄 설명은 큐레이션 장소(118곳)에만 있다. 찾은 장소 몫만 조회한다
  const contentIds = placeDocs.filter((p) => !SOURCE_PREFIX.test(p._id)).map((p) => p._id);
  const scores = contentIds.length
    ? await db
        .collection<ScoreBoardDoc>("score_board")
        .find({ contentId: { $in: contentIds } })
        .toArray()
    : [];
  const scoreByContentId = new Map(
    scores.flatMap((s) => (s.contentId ? [[s.contentId, s] as const] : [])),
  );
  const infos = scores.length
    ? await db
        .collection<PlaceInfoDoc>("place_info")
        .find({ placeId: { $in: scores.map((s) => s.placeId) } })
        .toArray()
    : [];
  const infoByPlaceId = new Map(infos.map((i) => [i.placeId, i]));

  const byId = new Map(placeDocs.map((p) => [p._id, p]));

  // 요청한 순서대로 돌려준다. 호출한 쪽이 Map 을 만들어 쓰더라도 순서가 있으면 디버깅이 쉽다
  return ids.flatMap((id) => {
    const place = byId.get(id);
    // 제목이 없으면 그릴 수 없다. 주소 · 좌표는 없어도 이름은 보여준다 —
    // 저장해 둔 곳이 화면에서 조용히 사라지는 쪽이 더 나쁘다
    if (!place || !place.title) return [];

    const score = scoreByContentId.get(id) ?? null;
    const info = score ? (infoByPlaceId.get(score.placeId) ?? null) : null;

    return [toRecommendedPlace(place, score, info)];
  });
}

function toRecommendedPlace(
  place: PlaceDoc,
  score: ScoreBoardDoc | null,
  info: PlaceInfoDoc | null,
): RecommendedPlace {
  return {
    contentId: place._id,
    contentTypeId: place.contentTypeId,
    // 카드 제목은 DB_02 place_name 이 정본. 없으면 TourAPI title (recommend.ts 와 같은 규칙)
    title: info?.placeName ?? place.title,
    addr1: place.addr1,
    addr2: place.addr2,
    mapX: place.mapX,
    mapY: place.mapY,
    firstImage: place.firstImage ?? place.customImage ?? null,
    images: place.images ?? [],
    homepage: place.homepage,
    overview: place.overview,
    tel: place.tel,
    cpyrhtDivCd: place.cpyrhtDivCd,
    info: place.info ?? [],
    industry: place.indsSclsNm ?? null,
    eventStartDate: place.eventStartDate ?? null,
    eventEndDate: place.eventEndDate ?? null,

    weatherType: score?.indoorOutdoor ? INDOOR_OUTDOOR_MAP[score.indoorOutdoor] : null,
    placeType: score?.placeType ?? null,
    petCondition: score?.petCondition ?? null,
    whyKo: info?.placeDesc ?? null,
    whyEn: info?.placeDescEn ?? null,

    placeId: score?.placeId ?? null,

    calmnessScore: score?.calmnessScore ?? null,
    energyScore: score?.energyScore ?? null,
    localScore: score?.localScore ?? null,
    landmarkScore: score?.landmarkScore ?? null,
    stayDeeplyScore: score?.stayDeeplyScore ?? null,
    diverseExperienceScore: score?.diverseExperienceScore ?? null,

    soloScore: score?.soloScore ?? null,
    coupleFriendScore: score?.coupleFriendScore ?? null,
    parentsScore: score?.parentsScore ?? null,
    kidsScore: score?.kidsScore ?? null,
    petScore: score?.petScore ?? null,

    sunnyScore: score?.sunnyScore ?? null,
    rainyScore: score?.rainyScore ?? null,
    cloudyScore: score?.cloudyScore ?? null,
    springScore: score?.springScore ?? null,
    summerScore: score?.summerScore ?? null,
    autumnScore: score?.autumnScore ?? null,
    winterScore: score?.winterScore ?? null,
    morningScore: score?.morningScore ?? null,
    afternoonScore: score?.afternoonScore ?? null,
    eveningScore: score?.eveningScore ?? null,

    isRestaurant: place.contentTypeId === "39",
    barrierFree: place.barrierFree ?? null,
    petAllowed: score?.petAllowed ?? null,

    titleEn: info?.placeNameEn ?? null,

    // Fit 점수 · 근거는 클라이언트(recommendEngine.ts)가 계산한다
    fitScore: 0,
    reasons: [],
    tags: [],
    distanceMin: null,
  };
}
