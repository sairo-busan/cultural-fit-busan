/**
 * 상가(상권)정보 API 가 되는지 먼저 확인한다 (FE-FEAT-021 Step 2).
 *
 * 상세 페이지에 **영문 오퍼레이션 경로와 출력 필드 목록이 없다.** 한글 기능명만
 * 있어서 이름을 맞춰 봐야 하고, 필드명도 실제 응답을 봐야 안다. 적재 스크립트를
 * 돌리기 전에 이걸로 확인한다.
 *
 * 실행:
 *   node --env-file=.env.local --import tsx scripts/check-sdsc.ts
 */

import { call, normalizeKey, OPS, SdscError } from "./lib/sdsc";

/** 광안리 — 상가가 빽빽한 곳이라 비어 있으면 응답이 잘못된 것이다 */
const GWANGALLI = { cx: 129.1183, cy: 35.1532 };

async function probe(label: string, op: string, params: Record<string, string | number>) {
  process.stdout.write(`  ${label.padEnd(26)} ${op.padEnd(22)} `);
  try {
    const page = await call(op, { pageNo: 1, numOfRows: 3, ...params });
    console.log(`OK  총 ${page.totalCount}건 · 받은 ${page.items.length}건`);
    return page;
  } catch (error) {
    const e = error as SdscError;
    console.log(`실패  ${e.code ?? ""} ${e.message.slice(0, 70)}`);
    return null;
  }
}

async function main() {
  const raw = process.env.SDSC_API_KEY;
  if (!raw?.trim()) {
    console.error("SDSC_API_KEY 가 비어 있습니다. .env.local 에 넣고 다시 실행하세요.");
    process.exit(1);
  }
  const key = normalizeKey(raw);
  console.log(
    `키 길이 ${key.length} · 퍼센트 인코딩 ${/%[0-9A-Fa-f]{2}/.test(raw.trim()) ? "풀었음" : "아님"}`,
  );

  console.log("\n=== 오퍼레이션 이름 확인 ===");
  const upjong = await probe("업종 대분류", OPS.largeUpjong, {});
  const radius = await probe("반경내 상가업소", OPS.radius, { ...GWANGALLI, radius: 500 });
  const rect = await probe("사각형내 상가업소", OPS.rectangle, {
    minx: 129.11,
    miny: 35.145,
    maxx: 129.13,
    maxy: 35.16,
  });
  // 부산진구 전포동. 행정동 코드를 모르면 시군구(부산진구)로도 되는지 본다
  const dong = await probe("행정동 단위", OPS.dong, { divId: "signguCd", key: "26230" });

  const alive = [upjong, radius, rect, dong].filter((p) => p !== null);
  if (alive.length === 0) {
    console.log("\n하나도 되지 않습니다. 활용신청이 반영됐는지, 키가 맞는지 확인하세요.");
    process.exit(1);
  }

  const sample = (radius ?? rect ?? dong)?.items[0];
  if (!sample) {
    console.log("\n상가업소 응답이 비어 있습니다. 좌표 · 코드를 다시 보세요.");
    return;
  }

  console.log("\n=== 실제 응답 필드 ===");
  for (const [k, v] of Object.entries(sample)) {
    console.log(`  ${k.padEnd(16)} ${String(v).slice(0, 48)}`);
  }

  console.log("\n=== 우리가 쓰려는 필드가 다 있나 ===");
  const needed = ["bizesId", "bizesNm", "indsLclsNm", "indsMclsNm", "indsSclsNm", "rdnmAdr", "lon", "lat"];
  for (const f of needed) {
    const has = f in sample && sample[f as keyof typeof sample] !== undefined;
    console.log(`  ${has ? "O" : "X"} ${f}`);
  }

  const lon = Number(sample.lon);
  const lat = Number(sample.lat);
  console.log("\n=== 좌표가 WGS84 인가 (부산 범위 안인가) ===");
  const inBusan = lon > 128.7 && lon < 129.4 && lat > 34.8 && lat < 35.5;
  console.log(`  lon=${lon} lat=${lat} → ${inBusan ? "부산 범위 안. WGS84 맞다" : "범위 밖. 좌표계를 다시 봐야 한다"}`);
  if (!inBusan && lat > 128 && lon < 40) {
    console.log("  lon · lat 이 서로 바뀐 것 같다 — 페이지 설명에도 lon 을 「위도」라고 적어 둔 곳이 있다");
  }

  if (upjong) {
    console.log("\n=== 업종 대분류 ===");
    for (const row of upjong.items) {
      console.log(`  ${JSON.stringify(row).slice(0, 110)}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
