/**
 * 트렌드 탭의 키워드 섹션 (FN-096 · REQ-121).
 *
 * **섹션은 우리가 정해 코드에 둔다.** 사용자가 만들 수 없고, 유튜브 인기순도
 * 아니다 — 우리가 승인한 영상 안에서만 고른다(REQ-020).
 *
 * 영상에 카테고리 필터를 두지 않기로 한 것(REQ-125)과 어긋나지 않는다. 영상
 * 하나에 여러 종류의 장소가 나와서 **영상을 한 업종에 넣을 수 없다**는 것이
   그 결정의 이유였다. 그래서 여기서도 영상을 나누지 않고, **그 업종의 장소가
 * 여러 곳 나오는 영상**을 모은다. 한 영상이 「맛집」과 「카페」에 같이 나올 수 있다.
 *
 * 장소 한 곳만 걸려도 넣으면 거의 모든 영상이 모든 섹션에 들어간다 — 부산 영상은
 * 대개 밥집 한 곳은 지나간다. 그래서 `minPlaces` 를 둔다.
 */

/** 섹션 안에서 쓰는 장소 정보. 점수 · 설명은 필요 없어서 받지 않는다 */
export type PlaceFacet = {
  id: string;
  /** 상가(상권)정보 업종 소분류. TourAPI 장소는 null */
  industry: string | null;
  /** TourAPI 분류 코드. 39 음식점 · 38 쇼핑 · 12 관광지 … */
  contentTypeId: string | null;
  addr1: string | null;
  title: string;
};

export type VideoSection = {
  key: string;
  /** 화면 제목. 「인기」라는 말을 쓰지 않는다 (FN-098) */
  label: string;
  /** 이 섹션에 넣으려면 조건에 맞는 장소가 몇 곳 나와야 하는지 */
  minPlaces: number;
  /** 장소 조건. `hot` 처럼 장소를 안 보는 섹션은 없다(null) */
  matches: ((place: PlaceFacet) => boolean) | null;
  /** 조회수 순으로 정렬할지. `hot` 만 true (FN-098) */
  byViews: boolean;
};

/** 업종 이름에 들어가면 음식점으로 본다. 소분류 이름이 길어서 조각으로 맞춘다 */
const FOOD_WORDS = [
  "한정식", "백반", "분식", "김밥", "만두", "국수", "칼국수", "냉면", "밀면",
  "회", "초밥", "횟집", "해산물", "구이", "찜", "족발", "보쌈", "치킨", "피자",
  "경양식", "중국집", "일식", "양식", "주점", "음식점", "뷔페", "곱창", "탕",
];

const CAFE_WORDS = ["카페", "커피", "빵", "도넛", "떡", "한과", "아이스크림", "디저트"];

const MARKET_WORDS = ["시장", "소매업", "상점", "기념품"];

function hasWord(words: string[], text: string | null) {
  if (!text) return false;
  return words.some((word) => text.includes(word));
}

export const VIDEO_SECTIONS: Record<string, VideoSection> = {
  /**
   * 지금 핫한 영상 (FN-098 · REQ-120).
   *
   * 승인된 영상을 조회수 순으로 둔다. 후보를 고르는 일(조회수 · 좋아요로 긁어
   * 설명란 단서가 있는 것만 남기기)은 `scripts/find-videos.ts` 가 이미 하고,
   * 여기서는 **승인이 끝난 것 안에서만** 줄을 세운다.
   */
  hot: { key: "hot", label: "지금 핫한 영상", minPlaces: 0, matches: null, byViews: true },

  "busan-food": {
    key: "busan-food",
    label: "맛집 모아보기",
    minPlaces: 2,
    matches: (p) => p.contentTypeId === "39" || hasWord(FOOD_WORDS, p.industry),
    byViews: false,
  },

  cafe: {
    key: "cafe",
    label: "카페 모아보기",
    minPlaces: 2,
    matches: (p) => hasWord(CAFE_WORDS, p.industry),
    byViews: false,
  },

  market: {
    key: "market",
    label: "시장 모아보기",
    minPlaces: 2,
    matches: (p) =>
      p.title.includes("시장") || p.contentTypeId === "38" || hasWord(MARKET_WORDS, p.industry),
    byViews: false,
  },
};

export const VIDEO_SECTION_KEYS = Object.keys(VIDEO_SECTIONS);

/**
 * 부산의 구 · 군 16곳. 들어온 값이 이 안에 있는지만 본다.
 *
 * 목록을 두는 이유는 **아무 글자나 주소 맞춤에 넣지 않으려는 것**이다. 「서울」을
 * 넣으면 늘 빈 결과가 나오는데, 그건 「그 구에 영상이 없다」가 아니라 잘못 부른
 * 것이다. 화면이 그 둘을 구분할 수 있어야 한다 — 모르는 값은 400 이다.
 */
export const BUSAN_DISTRICTS = [
  "중구", "서구", "동구", "영도구", "부산진구", "동래구", "남구", "북구",
  "해운대구", "사하구", "금정구", "강서구", "연제구", "수영구", "사상구", "기장군",
] as const;

/**
 * 주소가 이 구(군)인지. 「부산 수영구 …」 · 「부산광역시 수영구 …」 둘 다 온다.
 *
 * 구 이름을 통째로 맞춘다 — 「동구」로 「동래구」가 걸리면 안 된다. 그래서 주소에서
 * 구 이름을 먼저 뽑고 나서 견준다.
 */
export function districtOf(addr1: string | null): string | null {
  if (!addr1) return null;
  return addr1.match(/([가-힣]+[구군])(?:\s|$)/u)?.[1] ?? null;
}

/** 지도 범위 — `bbox=minLon,minLat,maxLon,maxLat` (FN-034) */
export type BoundingBox = {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
};

/**
 * 지도 범위 파싱. 모양이 틀리면 `null` — 라우트가 400 으로 막는다.
 *
 * 부산 밖으로는 막지 않는다. 지도를 부산 밖으로 밀면 결과가 빈 배열이 되는 게
 * 맞고, 오류를 주면 화면이 「잘못 불렀다」로 읽는다. 다만 **지구 밖 좌표와
 * 뒤집힌 범위는 막는다** — 그건 부를 때 틀린 것이다.
 */
export function parseBbox(raw: string | null): BoundingBox | null {
  if (!raw) return null;
  const parts = raw.split(",").map((s) => Number(s.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;

  const [minLon, minLat, maxLon, maxLat] = parts;
  if (minLon < -180 || maxLon > 180 || minLat < -90 || maxLat > 90) return null;
  if (minLon >= maxLon || minLat >= maxLat) return null;

  return { minLon, minLat, maxLon, maxLat };
}
