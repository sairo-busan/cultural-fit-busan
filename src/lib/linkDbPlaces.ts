import { after } from "next/server";
import { getDb } from "@/lib/mongodb";
import { buildIndex, matchNames, nameKey } from "@/lib/placeNameMatch";
import { recordUnmatchedNames } from "@/lib/unmatchedNames";

/**
 * 링크에서 찾은 장소를 **우리 DB 장소와 잇는다** (FN-127 · REQ-130).
 *
 * 12/17 회의의 「링크에서 찾은 장소가 DB 에 있으면 DB 정보를 표시」가 이것이다.
 * 카카오가 준 장소명 · 좌표는 **저장할 수 없다**(REQ-010 · 약관). 그래서 링크로
 * 담은 곳은 지금 이름만 남고, 눌러도 열 상세가 없다. DB 에 같은 가게가 있으면
 * 그쪽 id 를 붙여서 상세 · 사진 · 업종을 보여 준다.
 *
 * **이름만으로 맞추지 않는다.** `places` 가 101,981곳이라 「○○커피」 같은 이름은
 * 부산에 여럿이다 — 12/18 실측에서 「용호동할매팥빙수단팥죽본점」과 같은 이름이
 * 여섯 곳이었다. 그래서 이름으로 후보를 좁힌 뒤 **좌표로 확인한다.** 300m 밖이면
 * 같은 이름이어도 다른 가게로 본다.
 *
 * 못 찾으면 **못 찾은 채로 둔다.** 틀린 장소를 이어 붙이면 사용자가 담아 둔 곳이
 * 엉뚱한 가게로 바뀐다 — 빈칸보다 나쁘다(`placeNameMatch.ts` 와 같은 원칙).
 */

/** 같은 가게로 보는 거리. 건물 하나와 그 앞 길 정도 */
const SAME_PLACE_METERS = 300;

/** 이름 앞머리로 좁힐 때 쓰는 글자 수. 인덱스를 타려면 앞에서 고정돼야 한다 */
const PREFIX_CHARS = 3;

/** 한 번에 잇는 후보 수. 링크 하나가 DB 를 통째로 긁지 못하게 */
const MAX_CANDIDATES = 30;

const EARTH_RADIUS_M = 6371000;

export type LinkCandidate = {
  name: string;
  /** 경도 */
  x: number;
  /** 위도 */
  y: number;
};

export type LinkedPlace = {
  /** `places._id` — 저장할 때 이 값을 쓴다 */
  placeId: string;
  title: string;
  addr1: string | null;
  firstImage: string | null;
  /** 상가(상권)정보 업종 소분류. 「무슨 가게인지」 한 줄 */
  industry: string | null;
  /** 어떻게 맞췄는지. 실험 기록용 — 규칙을 조일지 판단한다 */
  how: "exact" | "prefix" | "branch" | "inside";
  /** 두 좌표 사이 거리(m). 반올림 */
  meters: number;
};

type PlaceRow = {
  _id: string;
  title: string;
  addr1: string | null;
  firstImage: string | null;
  customImage?: string | null;
  indsSclsNm?: string | null;
  mapX: number | null;
  mapY: number | null;
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function metersBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/** 정규식 메타문자를 막는다 — 이름이 그대로 질의에 들어간다 */
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 이름으로 후보를 좁힌다.
 *
 * 두 번 묻는다 — 먼저 이름 그대로(`$in`, `title` 인덱스를 그대로 탄다), 그래도
 * 없으면 앞 세 글자로 시작하는 것들(`^앞머리`, 앞이 고정된 정규식도 인덱스를
 * 탄다). 「신발원만두」 ↔ 「신발원」처럼 한쪽이 긴 경우를 두 번째가 잡는다.
 */
async function readNamedPlaces(names: string[]): Promise<PlaceRow[]> {
  const db = await getDb();
  const places = db.collection<PlaceRow>("places");
  const projection = {
    _id: 1,
    title: 1,
    addr1: 1,
    firstImage: 1,
    customImage: 1,
    indsSclsNm: 1,
    mapX: 1,
    mapY: 1,
  } as const;

  const exact = await places
    .find({ title: { $in: names } })
    .project<PlaceRow>(projection)
    .toArray();

  const foundKeys = new Set(exact.map((row) => nameKey(row.title)));
  const unresolved = names.filter((name) => !foundKeys.has(nameKey(name)));
  if (unresolved.length === 0) return exact;

  const prefixes = [
    ...new Set(
      unresolved
        .map((name) => nameKey(name).slice(0, PREFIX_CHARS))
        .filter((prefix) => prefix.length === PREFIX_CHARS),
    ),
  ];
  if (prefixes.length === 0) return exact;

  const byPrefix = await places
    .find({ $or: prefixes.map((prefix) => ({ title: new RegExp(`^${escapeRegex(prefix)}`, "u") })) })
    .project<PlaceRow>(projection)
    // 앞머리가 흔하면(「부산…」) 수천 건이 걸린다. 이름 맞추기는 그중에서만 한다
    .limit(500)
    .toArray();

  const seen = new Set(exact.map((row) => row._id));
  return [...exact, ...byPrefix.filter((row) => !seen.has(row._id))];
}

/**
 * 후보마다 DB 장소를 하나씩 돌려준다. 못 찾은 자리는 `null` 이고 **순서는 그대로**
 * 다 — 부르는 쪽이 후보 목록과 짝을 맞춰 쓴다.
 */
export async function linkCandidatesToPlaces(
  candidates: LinkCandidate[],
): Promise<(LinkedPlace | null)[]> {
  if (candidates.length === 0) return [];

  const used = candidates.slice(0, MAX_CANDIDATES);
  const names = [...new Set(used.map((c) => c.name.trim()).filter(Boolean))];
  if (names.length === 0) return used.map(() => null);

  const rows = await readNamedPlaces(names);
  if (rows.length === 0) return used.map(() => null);

  const byId = new Map(rows.map((row) => [row._id, row]));
  const index = buildIndex(rows.map((row) => ({ id: row._id, name: row.title })));

  const linked = used.map((candidate) => {
    const found = matchNames(candidate.name, index);
    if (!found) return null;

    /**
     * 같은 이름이 여럿이면 **가장 가까운 지점**을 고른다 (소피 리뷰 #82).
     *
     * 전에는 이름이 가장 짧은 하나만 골라 그것만 거리를 쟀다. 그래서
     * 「배비장보쌈 해운대」가 남구 지점으로 좁혀진 뒤 300m 를 넘어 떨어져,
     * 해운대 좌표를 줬는데도 빈칸이 됐다.
     *
     * 좌표가 없는 장소는 건너뛴다 — 같은 이름이 여럿인데 확인할 방법이 없으면
     * 틀릴 수 있고, 틀린 쪽이 빈칸보다 나쁘다.
     */
    let best: { row: PlaceRow; meters: number } | null = null;
    for (const place of found.places) {
      const row = byId.get(place.id);
      if (!row || row.mapX == null || row.mapY == null) continue;

      const meters = metersBetween(candidate.y, candidate.x, row.mapY, row.mapX);
      if (meters > SAME_PLACE_METERS) continue;
      if (!best || meters < best.meters) best = { row, meters };
    }
    if (!best) return null;

    return {
      placeId: best.row._id,
      title: best.row.title,
      addr1: best.row.addr1,
      firstImage: best.row.firstImage ?? best.row.customImage ?? null,
      industry: best.row.indsSclsNm ?? null,
      how: found.how,
      meters: best.meters,
    };
  });

  // 한도 밖 후보는 이어 붙이지 않은 자리로 채운다 — 짝이 어긋나면 화면이 엉킨다
  return [...linked, ...candidates.slice(MAX_CANDIDATES).map(() => null)];
}

/**
 * 카카오 장소 목록에 우리 DB 장소를 붙인다 (FN-127 · 137).
 *
 * 링크에서 찾은 후보와 이름으로 직접 찾은 결과가 **같은 규칙으로 이어져야 한다** —
 * 화면이 두 경로를 한 목록에 섞어 보여주기 때문이다. 그래서 두 라우트가 이 함수
 * 하나를 쓴다.
 *
 * 실패해도 던지지 않는다. 잇기는 부가 정보라, DB 가 죽어도 장소 검색과 링크
 * 저장 자체는 되어야 한다.
 *
 * **못 이은 이름 모으기(FN-139)는 `recordMisses` 를 켠 쪽에서만 한다.** 이름으로
 * 직접 찾는 경로(`/api/place-search`)까지 세면 순위가 「자주 빠지는 이름」이
 * 아니라 「자주 검색된 이름」이 된다 — 소피 리뷰 #82.
 */
export async function attachDbPlaces<T extends { name: string; x: number; y: number }>(
  items: T[],
  options: { recordMisses?: boolean } = {},
): Promise<(T & { place: LinkedPlace | null })[]> {
  if (items.length === 0) return [];

  try {
    const linked = await linkCandidatesToPlaces(
      items.map((item) => ({ name: item.name, x: item.x, y: item.y })),
    );
    if (options.recordMisses) {
      const missed = items.filter((_, i) => !linked[i]).map((item) => item.name);
      // 응답을 기다리게 하지 않되 날려 버리지도 않는다 — `after` 가 응답 뒤에 돌린다
      if (missed.length) after(() => recordUnmatchedNames(missed));
    }
    return items.map((item, i) => ({ ...item, place: linked[i] ?? null }));
  } catch (error) {
    console.error("[linkDbPlaces] 장소 잇기", error);
    return items.map((item) => ({ ...item, place: null }));
  }
}
