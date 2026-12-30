/**
 * 영상 설명란에서 뽑은 이름을 우리 장소와 맞춘다.
 *
 * 카카오 로컬 검색을 쓰지 않는 이유는 약관이다 — 응답의 장소명 · 좌표를 저장할 수
 * 없어서, 검색 결과로 우리 DB 를 채울 수 없다. 그래서 공공데이터(TourAPI ·
 * 상가(상권)정보)를 미리 적재하고 이름을 여기서 맞춘다.
 *
 * 카카오와 결정적으로 다른 점 — 카카오는 무엇을 넣든 가장 비슷한 상호를 하나
 * 돌려준다. 「뉴스딱」이 「뉴스커피」가 되는 식이다. 여기서는 **못 찾으면 못 찾은
 * 채로 둔다.** 영상 속 장소는 사람이 확인한 뒤에만 큐레이션에 들어가므로, 틀린
 * 후보를 하나 끼우는 것이 빈칸보다 나쁘다.
 */

export type PlaceCandidate = {
  id: string;
  /** 비교용으로 공백 · 괄호를 지운 이름 */
  key: string;
  name: string;
};

export type NameMatch = {
  place: PlaceCandidate;
  how: "exact" | "prefix" | "branch" | "inside";
};

/**
 * 느슨한 규칙이 받아 줄 최소 길이. 상가정보를 적재하면 장소가 10만 곳이 되는데,
 * 그러면 짧은 이름은 **무엇이든 맞는 것이 생긴다.** 12/10 실측에서 「수영장」이
 * 「수영」, 「스위트룸」이 「스위트」, 「쿠키 영상」이 「쿠키」로 걸렸다.
 *
 * `prefix` — 짧은 쪽이 4자 이상일 때만
 * `inside` — 들어 있는 상호가 6자 이상일 때만. 4자로 두면 「거대돼지국밥」이
 *            「부산돼지국밥」(지역명을 떼면 「돼지국밥」)으로 걸린다
 */
const MIN_PREFIX = 4;
const MIN_INSIDE = 6;

/** 「부산 어린이대공원」 처럼 지역명이 앞에 붙은 표기를 벗긴다 */
const AREA_PREFIX = /^부산(광역시)?\s*/u;

/**
 * 상호가 아니라 **갈래 이름**인 단서. 길이 규칙으로는 못 거른다 —
 * 상가(상권)정보에 이 낱말을 그대로 상호로 쓴 가게가 실제로 있어서 `exact` 로
 * 걸린다. 12/17 소피 리뷰에서 흰여울 영상의 「16:20 편의점」이 동래구의
 * 「편의점」이라는 가게로 들어가 있었다.
 *
 * 영상 설명란은 「편의점」 · 「숙소」처럼 갈래만 적는 줄이 흔하다. 그 줄은 장소를
 * 가리키지 않으므로 아예 맞추지 않는다.
 */
const GENERIC_NAMES = new Set([
  "편의점",
  "카페",
  "숙소",
  "호텔",
  "식당",
  "맛집",
  "주차장",
  "화장실",
  "시장",
  "해변",
  "바다",
  "공항",
  "지하철",
  "버스",
]);

/** 상호 뒤에 붙는 지점 표기. 「모모스커피 부산본점」 ↔ 「모모스커피」 */
const BRANCH_SUFFIX =
  /(본점|직영점|지점|분점|[가-힣0-9]{1,8}점)$/u;

export function nameKey(raw: string): string {
  const squashed = raw
    // 「아이하시 (수제젓가락공예)」 처럼 괄호 설명이 붙은 이름이 있다
    .replace(/\([^)]*\)/gu, "")
    .replace(/[\s·・.,'"“”‘’\-–—_]/gu, "")
    .toLowerCase();

  /**
   * 지역명을 떼는 것은 「부산 어린이대공원」 ↔ 「어린이대공원」 을 맞추기 위한
   * 것이다. 그런데 떼고 나서 이름이 짧아지면 흔한 낱말이 되어 버린다 —
   * 「부산밀면」이 「밀면」이 되면 「밀면식당」에 걸린다. 떼서 4자 미만이면 그냥 둔다.
   */
  const bare = squashed.replace(AREA_PREFIX, "");
  return bare.length >= 4 ? bare : squashed;
}

/** 지점 표기를 뗀 이름. 뗄 것이 없으면 null */
function withoutBranch(key: string): string | null {
  const stripped = key.replace(BRANCH_SUFFIX, "");
  // 지점 표기만 남은 이름(「본점」)은 상호가 아니다
  return stripped !== key && stripped.length >= 2 ? stripped : null;
}

export function buildIndex(places: { id: string; name: string }[]): PlaceCandidate[] {
  return places.flatMap((p) => {
    const key = nameKey(p.name);
    return key.length >= 2 ? [{ id: p.id, key, name: p.name }] : [];
  });
}

/**
 * 이름 하나를 맞춘다. 단계마다 조건이 느슨해지지만 어느 단계도 「비슷한 것 아무거나」
 * 로 내려가지 않는다 — 두 이름이 한쪽으로 완전히 포함될 때만 맞다고 본다.
 *
 * 1. `exact`  — 공백 · 괄호를 지우면 같다
 * 2. `prefix` — 한쪽이 다른 쪽으로 시작한다 (「할매재첩국 부산본점」 ↔ 「할매재첩국」)
 * 3. `branch` — 양쪽에서 지점 표기를 떼면 같다 (「모모스커피 부산본점」 ↔ 「모모스커피 전포점」)
 * 4. `inside` — 우리 상호가 영상 쪽 이름 안에 통째로 들어 있다
 *               (「용호동할매팥빙수단팥죽본점」 ⊃ 「할매팥빙수단팥죽」). 영상 설명은
 *               동 이름을 앞에 붙여 적는 일이 많아서 `prefix` 로는 안 걸린다.
 *               반대 방향(우리 이름이 더 긴 경우)은 받지 않는다 — 「밀면식당」 이
 *               「초량밀면식당가」 를 끌어오는 쪽을 막는다
 *
 * 후보가 여럿이면 이름이 가장 짧은 것을 고른다 — 「경주집」 을 찾는데 「경주집본점
 * 2호점」 이 먼저 걸리는 쪽을 막는다.
 */
export function matchName(raw: string, index: PlaceCandidate[]): NameMatch | null {
  const key = nameKey(raw);
  if (key.length < 2) return null;
  // 갈래 이름은 상호가 아니다. 같은 글자를 상호로 쓴 가게가 있어도 맞추지 않는다
  if (GENERIC_NAMES.has(key)) return null;

  const shortest = (list: PlaceCandidate[]) =>
    list.reduce((a, b) => (a.key.length <= b.key.length ? a : b));

  const exact = index.filter((p) => p.key === key);
  if (exact.length) return { place: shortest(exact), how: "exact" };

  // 짧은 쪽이 4자 미만이면 받지 않는다. 장소가 10만 곳이면 두 글자는 무엇이든 맞는다 —
  // 「수영장」이 「수영」, 「은해갈치」가 「은해」, 「쿠키 영상」이 「쿠키」로 걸렸다
  const prefix = index.filter(
    (p) =>
      Math.min(p.key.length, key.length) >= MIN_PREFIX &&
      (p.key.startsWith(key) || key.startsWith(p.key)),
  );
  if (prefix.length) return { place: shortest(prefix), how: "prefix" };

  const bare = withoutBranch(key);
  if (bare) {
    const branch = index.filter((p) => (withoutBranch(p.key) ?? p.key) === bare);
    if (branch.length) return { place: shortest(branch), how: "branch" };
  }

  const inside = index.filter((p) => p.key.length >= MIN_INSIDE && key.includes(p.key));
  // 여기서는 가장 긴 상호를 고른다 — 포함된 이름이 길수록 우연히 겹친 것이 아니다
  if (inside.length) {
    return { place: inside.reduce((a, b) => (a.key.length >= b.key.length ? a : b)), how: "inside" };
  }

  return null;
}
