/**
 * 소상공인시장진흥공단 상가(상권)정보 API 클라이언트 (공공데이터포털 15012005).
 *
 * 앱 런타임에서는 쓰지 않는다 — 적재 스크립트 전용이다. 화면은 우리 `places` 만 읽는다.
 * 카카오 · 네이버를 쓰지 않는 이유는 약관이다(응답 저장 불가). 이 데이터는
 * 「이용허락범위 제한 없음」이라 적재해서 쓸 수 있다.
 *
 * 키는 `SDSC_API_KEY` — `TOUR_API_KEY` 와 별개다.
 */

const BASE = "https://apis.data.go.kr/B553077/api/open/sdsc2";

/**
 * 공공데이터포털은 같은 키를 두 가지로 보여 준다 — 인코딩 키(`%2B` 가 섞인 것)와
 * 디코딩 키. 인코딩 키를 그대로 `URLSearchParams` 에 넣으면 `%` 가 다시 `%25` 로
 * 인코딩돼서 인증이 깨진다. 그래서 퍼센트 인코딩처럼 보이면 한 번 풀어 둔다.
 */
export function normalizeKey(raw: string): string {
  const key = raw.trim().replace(/^"|"$/g, "");
  if (!/%[0-9A-Fa-f]{2}/.test(key)) return key;
  try {
    return decodeURIComponent(key);
  } catch {
    return key;
  }
}

export function getKey(): string {
  const raw = process.env.SDSC_API_KEY;
  if (!raw?.trim()) {
    throw new Error(
      "SDSC_API_KEY 가 설정되지 않았습니다. 공공데이터포털 15012005 활용신청 뒤 .env.local 에 넣으세요",
    );
  }
  return normalizeKey(raw);
}

export type SdscStore = {
  /** 상가업소번호 — 고유키 */
  bizesId: string;
  bizesNm: string;
  brchNm?: string;
  indsLclsCd?: string;
  indsLclsNm?: string;
  indsMclsCd?: string;
  indsMclsNm?: string;
  indsSclsCd?: string;
  indsSclsNm?: string;
  ksicNm?: string;
  rdnmAdr?: string;
  lnoAdr?: string;
  ctprvnNm?: string;
  signguNm?: string;
  adongNm?: string;
  /** WGS84 경도 */
  lon?: string | number;
  /** WGS84 위도 */
  lat?: string | number;
};

export type SdscPage = {
  items: SdscStore[];
  totalCount: number;
  resultCode: string;
  resultMsg: string;
};

/**
 * 오퍼레이션 이름은 상세 페이지에 한글명만 있고 영문 경로가 적혀 있지 않다.
 * 그래서 이름을 바꿀 수 있게 상수로 모아 둔다 — `check-sdsc.ts` 가 어느 이름이
 * 실제로 응답하는지 먼저 확인한다.
 */
export const OPS = {
  /** 사각형 안의 상가업소 */
  rectangle: "storeListInRectangle",
  /** 반경 안의 상가업소 (최대 2,000m) */
  radius: "storeListInRadius",
  /** 행정동 · 시군구 · 시도 단위 상가업소 */
  dong: "storeListInDong",
  /** 업종 대분류 목록 — 키가 살아 있는지 확인하는 가장 싼 호출 */
  largeUpjong: "largeUpjongList",
} as const;

/**
 * 기다리면 풀리는 오류. 초당 제한은 연속 호출에서 실제로 자주 걸린다.
 * 일일 제한(`..._EXCEEDS_ERROR`)은 그날 안 풀리지만, 분당 창이 겹쳐 뜨는 일이 있어 함께 둔다.
 */
const RETRYABLE = new Set([
  "LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND_EXCEEDS_ERROR",
  "LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR",
  "SERVICE_TIMEOUT_ERROR",
  "UNKNOWN_ERROR",
]);

/** 호출 사이 최소 간격. 초당 제한을 먼저 피한다 */
export const THROTTLE_MS = 120;

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export class SdscError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
    readonly op: string,
  ) {
    super(message);
    this.name = "SdscError";
  }
}

/** 공공데이터포털 게이트웨이가 돌려주는 인증 · 서비스 오류 */
function gatewayError(body: unknown): { code: string; msg: string } | null {
  const header = (body as { OpenAPI_ServiceResponse?: { cmmMsgHeader?: Record<string, string> } })
    ?.OpenAPI_ServiceResponse?.cmmMsgHeader;
  if (!header) return null;
  return { code: header.errMsg ?? "UNKNOWN", msg: header.returnAuthMsg ?? "" };
}

/**
 * 한 페이지를 받는다. 포털 게이트웨이는 트래픽 초과 · 일시 오류를 자주 내므로
 * 같은 요청을 몇 번 다시 보낸다. 인증 오류는 다시 보내도 같아서 바로 던진다.
 */
export async function call(
  op: string,
  params: Record<string, string | number>,
  attempt = 0,
): Promise<SdscPage> {
  const search = new URLSearchParams({
    serviceKey: getKey(),
    type: "json",
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  });

  let body: unknown;
  try {
    const res = await fetch(`${BASE}/${op}?${search}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const text = await res.text();
    try {
      body = JSON.parse(text);
    } catch {
      throw new SdscError(`JSON 이 아닌 응답 (HTTP ${res.status}): ${text.slice(0, 200)}`, null, op);
    }
  } catch (error) {
    if (error instanceof SdscError) throw error;
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      return call(op, params, attempt + 1);
    }
    throw new SdscError(`요청 실패: ${(error as Error).message}`, null, op);
  }

  const gw = gatewayError(body);
  if (gw) {
    // 트래픽 초과는 기다리면 풀린다. 인증 · 서비스 오류는 기다려도 같다.
    // 초당 제한은 실제로 자주 걸린다 — 적재는 수백 번 연속 호출이다
    if (RETRYABLE.has(gw.code) && attempt < 5) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      return call(op, params, attempt + 1);
    }
    throw new SdscError(`${gw.code} ${gw.msg}`, gw.code, op);
  }

  const payload = (body as { body?: Record<string, unknown>; header?: Record<string, string> }) ?? {};
  // 응답 모양이 오퍼레이션마다 조금씩 다르다 — body.items.item · body.items · items 를 모두 받는다
  const container =
    (payload.body as { items?: unknown })?.items ??
    (payload as { items?: unknown }).items ??
    [];
  const raw =
    (container as { item?: unknown }).item ?? (Array.isArray(container) ? container : []);
  const items = (Array.isArray(raw) ? raw : [raw]) as SdscStore[];

  return {
    items: items.filter((i) => i && typeof i === "object"),
    totalCount: Number((payload.body as { totalCount?: unknown })?.totalCount ?? items.length),
    resultCode: String(payload.header?.resultCode ?? ""),
    resultMsg: String(payload.header?.resultMsg ?? ""),
  };
}
