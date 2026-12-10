/**
 * 부산 상가를 `places` 에 적재한다 (FE-FEAT-021 Step 2).
 *
 * 영상 설명란에서 뽑은 이름을 우리 DB 에서 찾으려면 장소가 먼저 있어야 한다.
 * 카카오 · 네이버 응답은 약관상 저장할 수 없고, 상가(상권)정보는
 * 「이용허락범위 제한 없음」이라 적재해서 쓸 수 있다.
 *
 * **업종 대분류로 미리 거른다.** 보건의료 · 수리·개인 · 교육 · 부동산 · 과학·기술 ·
 * 시설관리·임대를 넣지 않는다. 카카오로 돌렸을 때 나왔던 해월치과병원 ·
 * 박준형피부과의원 · 노희영관세사사무소 같은 오탐이 **구조적으로 불가능해진다** —
 * 그런 업종이 DB 에 아예 없기 때문이다. 부산 157,296곳 중 약 95,000곳만 들어온다.
 *
 * `_id` 는 `sdsc:{bizesId}`. TourAPI 장소(`_id` = contentId, 접두사 없음)와 한
 * 컬렉션에 같이 둔다 — 저장 목록을 한 번의 `$in` 으로 조회할 수 있다.
 * `src/` 어디에도 `places.find({})` 가 없어서(모두 `_id: { $in }`) 건수가 늘어도
 * 런타임 질의는 영향받지 않는다.
 *
 * 실행:
 *   node --env-file=.env.local --import tsx scripts/ingest-sdsc.ts
 *   node --env-file=.env.local --import tsx scripts/ingest-sdsc.ts --gu 26500   (수영구만)
 *   node --env-file=.env.local --import tsx scripts/ingest-sdsc.ts --dry        (쓰지 않고 세기만)
 */

import { MongoClient, type AnyBulkWriteOperation } from "mongodb";
import { call, OPS, sleep, THROTTLE_MS, type SdscStore } from "./lib/sdsc";

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("MONGODB_URI가 설정되지 않았습니다");

/** 부산 16개 구 · 군 (시군구 코드) */
const BUSAN_GU: [string, string][] = [
  ["26110", "중구"], ["26140", "서구"], ["26170", "동구"], ["26200", "영도구"],
  ["26230", "부산진구"], ["26260", "동래구"], ["26290", "남구"], ["26320", "북구"],
  ["26350", "해운대구"], ["26380", "사하구"], ["26410", "금정구"], ["26440", "강서구"],
  ["26470", "연제구"], ["26500", "수영구"], ["26530", "사상구"], ["26710", "기장군"],
];

/**
 * 적재하는 업종 대분류. 여행 코스 영상에 나오는 것만 둔다.
 * 소매(G2)가 소품샵 · 옷가게 · 서점을 덮는다 — 편의점 · 담배가게도 함께 들어오지만,
 * 빼려면 소분류 247개를 손으로 가려야 해서 대분류 단위로 받는다.
 */
const KEEP_UPJONG: [string, string][] = [
  ["I2", "음식"],
  ["G2", "소매"],
  ["I1", "숙박"],
  ["R1", "예술·스포츠"],
];

/** API 한 페이지 최대 (실측 — 2000 을 넣어도 1000 만 온다) */
const PAGE_SIZE = 1000;

type PlaceUpsert = {
  _id: string;
  source: "sdsc";
  contentTypeId: string;
  title: string;
  addr1: string | null;
  addr2: string;
  mapX: number | null;
  mapY: number | null;
  firstImage: null;
  images: never[];
  homepage: null;
  overview: null;
  tel: null;
  cpyrhtDivCd: null;
  info: never[];
  /** 상가정보 고유 필드 */
  bizesId: string;
  branchName: string | null;
  indsLclsNm: string | null;
  indsMclsNm: string | null;
  indsSclsNm: string | null;
  ksicNm: string | null;
  signguNm: string | null;
  adongNm: string | null;
  syncedAt: Date;
};

/**
 * `contentTypeId` 를 흉내 낸다. 기존 화면 · 타입이 TourAPI 코드를 전제로 하므로
 * 음식은 39(음식점) · 숙박은 32(숙박) · 소매는 38(쇼핑) · 예술·스포츠는 28(레포츠)로
 * 맞춰 둔다. 맞출 수 없는 업종은 적재하지 않으니 기본값이 필요 없다.
 */
const CONTENT_TYPE: Record<string, string> = { I2: "39", I1: "32", G2: "38", R1: "28" };

function toPlace(store: SdscStore, lclsCd: string): PlaceUpsert | null {
  const name = store.bizesNm?.trim();
  if (!store.bizesId || !name) return null;

  const lon = Number(store.lon);
  const lat = Number(store.lat);
  // 좌표가 부산을 벗어나면 적재하지 않는다 — 구 코드로 받았으니 벗어날 일이 없다.
  // 벗어난 값은 좌표계가 뒤섞인 행이라 지도에 엉뚱하게 찍힌다
  const inBusan =
    Number.isFinite(lon) && Number.isFinite(lat) &&
    lon > 128.7 && lon < 129.4 && lat > 34.8 && lat < 35.5;

  const branch = store.brchNm?.trim() || null;

  return {
    _id: `sdsc:${store.bizesId}`,
    source: "sdsc",
    contentTypeId: CONTENT_TYPE[lclsCd] ?? "38",
    // 지점명이 따로 떨어져 있다. 영상 설명은 「모모스커피 부산본점」 처럼 붙여 쓰므로 합쳐 둔다
    title: branch ? `${name} ${branch}` : name,
    addr1: store.rdnmAdr?.trim() || store.lnoAdr?.trim() || null,
    addr2: "",
    mapX: inBusan ? lon : null,
    mapY: inBusan ? lat : null,
    firstImage: null,
    images: [],
    homepage: null,
    overview: null,
    tel: null,
    cpyrhtDivCd: null,
    info: [],
    bizesId: store.bizesId,
    branchName: branch,
    indsLclsNm: store.indsLclsNm ?? null,
    indsMclsNm: store.indsMclsNm ?? null,
    indsSclsNm: store.indsSclsNm ?? null,
    ksicNm: store.ksicNm ?? null,
    signguNm: store.signguNm ?? null,
    adongNm: store.adongNm ?? null,
    syncedAt: new Date(),
  };
}

async function fetchGuUpjong(guCode: string, lclsCd: string): Promise<SdscStore[]> {
  const first = await call(OPS.dong, {
    divId: "signguCd",
    key: guCode,
    indsLclsCd: lclsCd,
    pageNo: 1,
    numOfRows: PAGE_SIZE,
  });

  const stores = [...first.items];
  const pages = Math.ceil(first.totalCount / PAGE_SIZE);

  for (let page = 2; page <= pages; page++) {
    await sleep(THROTTLE_MS);
    const next = await call(OPS.dong, {
      divId: "signguCd",
      key: guCode,
      indsLclsCd: lclsCd,
      pageNo: page,
      numOfRows: PAGE_SIZE,
    });
    stores.push(...next.items);
  }

  return stores;
}

async function main() {
  const argv = process.argv.slice(2);
  const dry = argv.includes("--dry");
  const onlyGu = argv[argv.indexOf("--gu") + 1];
  const targets = argv.includes("--gu") ? BUSAN_GU.filter(([c]) => c === onlyGu) : BUSAN_GU;

  if (targets.length === 0) {
    console.error(`--gu 코드가 부산 구 · 군이 아닙니다: ${onlyGu}`);
    process.exit(1);
  }

  const client = await new MongoClient(MONGODB_URI!).connect();
  // `_id` 가 문자열인 컬렉션이다 (TourAPI contentId · `sdsc:{bizesId}`). 타입을 주지
  // 않으면 드라이버가 ObjectId 로 보고 `filter: { _id }` 를 거부한다
  const places = client
    .db("cultural_fit_busan")
    .collection<{ _id: string } & Record<string, unknown>>("places");

  console.log(`구 · 군 ${targets.length}개 × 업종 ${KEEP_UPJONG.length}개${dry ? " (--dry, 쓰지 않는다)" : ""}`);
  console.log(`적재: ${KEEP_UPJONG.map(([, n]) => n).join(" · ")}`);
  console.log(`제외: 보건의료 · 수리·개인 · 교육 · 부동산 · 과학·기술 · 시설관리·임대\n`);

  let fetched = 0;
  let written = 0;
  let skipped = 0;
  let noCoord = 0;

  for (const [guCode, guName] of targets) {
    for (const [lclsCd, lclsNm] of KEEP_UPJONG) {
      await sleep(THROTTLE_MS);
      const stores = await fetchGuUpjong(guCode, lclsCd);
      fetched += stores.length;

      const ops: AnyBulkWriteOperation<{ _id: string } & Record<string, unknown>>[] = [];
      for (const store of stores) {
        const doc = toPlace(store, lclsCd);
        if (!doc) {
          skipped++;
          continue;
        }
        if (doc.mapX === null) noCoord++;
        const { _id, ...rest } = doc;
        // TourAPI 장소를 덮지 않도록 `_id` 는 항상 `sdsc:` 접두사다.
        // 기존 문서가 있으면 갱신한다 — 상호 · 업종이 바뀌는 일이 있다
        ops.push({ updateOne: { filter: { _id }, update: { $set: rest }, upsert: true } });
      }

      if (!dry && ops.length) {
        const result = await places.bulkWrite(ops, { ordered: false });
        written += result.upsertedCount + result.modifiedCount;
      }

      console.log(
        ` ${guName.padEnd(8)} ${lclsNm.padEnd(10)} 받음 ${String(stores.length).padStart(6)}  누적 ${String(fetched).padStart(7)}`,
      );
    }
  }

  const total = await places.countDocuments();
  const sdscCount = await places.countDocuments({ source: "sdsc" });
  await client.close();

  console.log("");
  console.log(`받은 상가        ${fetched}`);
  console.log(`쓴 것            ${dry ? "(dry)" : written}`);
  console.log(`이름 없어 버린 것 ${skipped}`);
  console.log(`좌표 없는 것      ${noCoord}`);
  console.log(`places 전체      ${total} (상가 ${sdscCount} · TourAPI ${total - sdscCount})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
