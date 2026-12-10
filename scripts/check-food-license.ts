/**
 * 행정안전부 식품 인허가 API 가 되는지 확인한다 (BE-FEAT-021 의 2차 재료).
 *
 * 상가(상권)정보에는 **전화번호 · 영업상태 · 폐업이 없다.** 그건 식품 인허가
 * 데이터에 있는데 **음식점 · 카페만** 덮는다(소품샵 · 옷가게는 인허가 대상이 아니다).
 * 그래서 상가정보를 주 재료로 두고 이쪽을 덧붙이는 순서다.
 *
 * 상세 페이지에 **영문 오퍼레이션 경로와 출력 필드 목록이 없다**(한글 기능명과
 * 「response」 placeholder 만 있다). 그래서 이름을 맞춰 보고 실제 응답으로 필드를
 * 확인한다 — `check-sdsc.ts` 와 같은 이유다.
 *
 * 키는 두 서비스가 따로다.
 *   FOOD_GENERAL_API_KEY  일반음식점 (15154916)
 *   FOOD_REST_API_KEY     휴게음식점 (15154921) — 카페 · 분식 · 제과점
 *
 * 실행:
 *   node --env-file=.env.local --import tsx scripts/check-food-license.ts
 */

/** 부산 수영구. 전체를 긁지 않고 한 구만 본다 */
const SAMPLE_GU = "3350000";

type Service = { label: string; base: string; env: string };

const SERVICES: Service[] = [
  { label: "일반음식점", base: "general_restaurants", env: "FOOD_GENERAL_API_KEY" },
  { label: "휴게음식점", base: "rest_cafes", env: "FOOD_REST_API_KEY" },
];

/**
 * 오퍼레이션 경로 후보. 페이지에 영문 이름이 없어서 흔한 모양을 차례로 넣어 본다.
 * 빈 문자열은 「엔드포인트가 그 자체로 오퍼레이션」인 경우다.
 */
const OP_CANDIDATES = ["", "getList", "list", "select", "getData"];

async function hit(url: string): Promise<{ ok: boolean; code: string | null; body: string }> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20000) });
    const text = await res.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, code: "NOT_JSON", body: text.slice(0, 160) };
    }
    const header = (parsed as { OpenAPI_ServiceResponse?: { cmmMsgHeader?: Record<string, string> } })
      ?.OpenAPI_ServiceResponse?.cmmMsgHeader;
    if (header) return { ok: false, code: header.errMsg ?? "UNKNOWN", body: "" };
    return { ok: true, code: null, body: text };
  } catch (error) {
    return { ok: false, code: "FETCH_FAIL", body: (error as Error).message.slice(0, 120) };
  }
}

/** 공공데이터포털은 같은 키를 인코딩 · 디코딩 두 모양으로 준다 */
function normalizeKey(raw: string): string {
  const key = raw.trim().replace(/^"|"$/g, "");
  if (!/%[0-9A-Fa-f]{2}/.test(key)) return key;
  try {
    return decodeURIComponent(key);
  } catch {
    return key;
  }
}

async function check(service: Service) {
  /**
   * 공공데이터포털은 **계정당 인증키 하나**를 승인된 모든 서비스에 함께 쓴다.
   * 12/10 확인 — `FOOD_GENERAL_API_KEY` · `FOOD_REST_API_KEY` · `SDSC_API_KEY` 가
   * 전부 같은 값이었다. 그래서 따로 넣지 않았으면 상가정보 키로 떨어진다.
   */
  const raw = process.env[service.env] || process.env.SDSC_API_KEY;
  console.log(`\n=== ${service.label} (${service.env}) ===`);
  if (!raw?.trim()) {
    console.log("  키가 비어 있습니다. SDSC_API_KEY 도 비었습니다");
    return;
  }
  const key = normalizeKey(raw);
  console.log(`  키 길이 ${key.length} · 퍼센트 인코딩 ${/%[0-9A-Fa-f]{2}/.test(raw.trim()) ? "풀었음" : "아님"}`);

  for (const op of OP_CANDIDATES) {
    const path = op ? `${service.base}/${op}` : service.base;
    const url =
      `https://apis.data.go.kr/1741000/${path}` +
      `?serviceKey=${encodeURIComponent(key)}&pageNo=1&numOfRows=3&returnType=json` +
      `&cond%5BOPN_ATMY_GRP_CD%3A%3AEQ%5D=${SAMPLE_GU}`;

    const r = await hit(url);
    console.log(`  ${(op || "(경로 없음)").padEnd(12)} ${r.ok ? "OK" : `실패 ${r.code} ${r.body}`}`);
    if (!r.ok) continue;

    // 출력 필드를 찾아 적는다 — 이게 이 스크립트의 목적이다
    const parsed = JSON.parse(r.body) as Record<string, unknown>;
    const rows = findRows(parsed);
    console.log(`  받은 건수 ${rows.length}`);
    if (rows[0]) {
      console.log("  --- 실제 응답 필드 ---");
      for (const [k, v] of Object.entries(rows[0])) {
        console.log(`    ${k.padEnd(18)} ${String(v).slice(0, 44)}`);
      }
      report(rows[0]);
    } else {
      console.log(`  응답에 행이 없습니다. 개방자치단체코드(${SAMPLE_GU})를 확인하세요`);
      console.log(`  ${JSON.stringify(parsed).slice(0, 400)}`);
    }
    return;
  }
  console.log("  되는 경로를 찾지 못했습니다. 활용신청 반영을 기다리거나 상세 페이지의 활용가이드를 확인하세요");
}

/** 응답 모양이 서비스마다 달라서 배열을 찾아 돌려준다 */
function findRows(node: unknown, depth = 0): Record<string, unknown>[] {
  if (depth > 5 || node === null || typeof node !== "object") return [];
  if (Array.isArray(node)) {
    return node.filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  }
  for (const value of Object.values(node)) {
    const found = findRows(value, depth + 1);
    if (found.length) return found;
  }
  return [];
}

/** 우리가 쓰려는 것이 실제로 오는지 */
function report(row: Record<string, unknown>) {
  const keys = Object.keys(row);
  const has = (re: RegExp) => keys.filter((k) => re.test(k));
  console.log("  --- 우리가 쓰려는 것 ---");
  const wanted: [string, RegExp][] = [
    ["사업장명", /BPLC_NM|사업장/i],
    ["전화번호", /TEL|PHONE|전화/i],
    ["영업상태", /STTS|STATE|상태/i],
    ["폐업일자", /CLSBIZ|CLS|폐업/i],
    ["인허가일자", /LCPMT|인허가/i],
    ["도로명주소", /ROAD_NM_ADDR|도로명/i],
    ["좌표", /^X$|^Y$|COORD|XCODE|YCODE|좌표/i],
  ];
  for (const [label, re] of wanted) {
    const found = has(re);
    console.log(`    ${found.length ? "O" : "X"} ${label.padEnd(10)} ${found.join(" · ")}`);
  }
  console.log("  좌표가 오면 EPSG:5174(중부원점TM)다 — WGS84 로 변환해야 한다");
}

async function main() {
  console.log("식품 인허가 API 확인 — 상가정보에 없는 전화번호 · 영업상태 · 폐업을 메우는 재료");
  for (const service of SERVICES) await check(service);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
