# BE-FEAT-021 · 장소 출처를 공공데이터로 · 저장한 id 로 장소 조회

카카오 로컬 응답은 약관상 저장할 수 없다. 공공데이터로 부산 상가를 적재하고, 저장 목록을 저장한 id 로 조회한다.

---

## Metadata

| Key | Value |
|-----|-------|
| Prefix | BE |
| Type | FEAT |
| Severity | High |
| Layer | API / DB / Script |
| Status | In Progress |
| Screen | 저장 탭(S30) · 영상 상세(FE-FEAT-021 이 쓴다) |
| Depends | - |
| Related | [FE-FEAT-021](./FE-FEAT-021_video_places.md) · [BE-FEAT-022](./BE-FEAT-022_curation_slot.md) · [FE-FEAT-020](./FE-FEAT-020_saved_folders_lab.md)(소피 · 같은 교체가 필요하다) |

---

## Problem

**현재 동작 1 — 영상 속 장소를 저장할 데이터가 없다.** 영상에서 뽑은 장소는 대부분 맛집 · 카페 · 소품샵이다. `places` 에는 TourAPI 2,239곳만 있고, `stamp` 단서 26곳을 맞춰 보니 **10곳(38%)만** 있었다. 카카오 로컬로 메우려 했으나 약관이 막는다.

**현재 동작 2 — 저장해도 저장 탭에서 사라진다.** 저장 탭은 `/api/recommend?limit=120` 으로 카탈로그를 만든다. 그건 `score_board` 에 CF8 점수가 있는 **118곳만** 돌려준다. `savedRows` 가 카탈로그에 없는 id 를 버리므로, 그 밖의 장소를 저장하면 **「저장했어요」 토스트는 뜨는데 저장 탭에 없다.** `places` 2,239곳 중 2,121곳이 이미 그랬다.

**기대 동작** — 저장할 수 있는 장소가 영상에 나오는 범위를 덮고, 저장한 것이 저장 탭에 보인다.

**영향 범위** — `places` 컬렉션 · 저장 탭 · 저장 폴더 실험(FE-FEAT-020) · 영상 상세(FE-FEAT-021).

---

## Context

```
관련 파일:
- src/lib/kakaoLocal.ts                  약관 주석이 있는 곳
- src/app/[locale]/saved/SavedContent.tsx 카탈로그를 만드는 곳
- src/lib/recommend.ts                   /api/recommend (바꾸지 않는다)
- src/lib/nearbyPlaces.ts                이미 _id $in 으로 조회한다

외부 의존:
- 소상공인시장진흥공단 상가(상권)정보 (공공데이터포털 15012005) — SDSC_API_KEY
```

### 왜 카카오 · 네이버가 안 되나

카카오 데브톡 공식 답변을 모으면 선이 분명하다.

- **장소 ID · `place_url` 은 저장 가능.** 그 밖의 응답 데이터는 「라이브 콜 only」
- **장소명 원본을 DB 에 저장하는 것도 불허** — 「API를 통해 호출한 장소명 원본의 DB 저장은 허용하지 않습니다」
- 좌표를 자체 콘텐츠 DB 에 영구 저장하는 것도 정책상 금지로 안내
- 「당사가 API를 통해 제공하는 모든 정보는 사용자에게 제공될 때마다 매번 실시간으로 호출하여야 한다」

지금 `kakaoLocal.ts` 가 **이름을 `LinkSave.places` 에 저장**하는 것도 회색지대다. id 와 `place_url` 만 남기는 쪽으로 좁혀야 한다(이 티켓 범위 밖, 별도로 본다).

**네이버 지역검색은 더 좁다** — 결과 저장 · DB 축적 금지에 2026-09-07 개정으로 LLM 입력 금지 · 광고 금지 · 출처와 원문 링크 표시 의무까지 붙었다. 영업시간도 주지 않으므로 바꿔 탈 이유가 없다.

### 고른 길

| 안 | 내용 | 판단 |
|---|---|---|
| **A** | **공공데이터로 장소를 쌓는다** | **채택** |
| B | 카카오 장소를 우리 DB 에 쌓는다 | 약관 위반 |
| C | TourAPI 안에서 매칭되는 장소만 저장 | 맛집 2/3 이 빠진다 |
| D | 네이버로 바꾼다 | 더 엄격하다 |

| 출처 | 무엇 | 저장 |
|---|---|---|
| **상가(상권)정보** | 상가 전수 — 음식 · 카페 · 술집 · **소품샵 · 옷가게** · 미용 · 학원. 업종 소분류 247개 | **「이용허락범위 제한 없음」** |
| **TourAPI**(이미 쓴다) | 관광지 · 해수욕장 · 문화시설 · 숙소 2,239곳 | 자유 |
| 식품 인허가(2차) | 음식점 · 카페의 영업상태 · 폐업, 일간 갱신 | 제한 없음 |

**식품 인허가 데이터만으로는 안 된다** — 소품샵 · 옷가게는 인허가 대상이 아니라 아예 없다. 여행 코스 영상에는 그것들이 섞인다.

---

## Scope

### 포함

- `scripts/ingest-sdsc.ts` — 부산 상가를 `places` 에 적재. 업종 대분류로 미리 거른다
- `scripts/check-sdsc.ts` — 오퍼레이션 이름 · 출력 필드 · 좌표계를 먼저 확인한다(상세 페이지에 없다)
- `scripts/lib/sdsc.ts` — API 클라이언트. 키 정규화 · 재시도 · 페이지 넘기기
- `src/lib/placesByIds.ts` · `GET /api/places/by-ids`
- 저장 탭(`SavedContent.tsx`)의 카탈로그를 by-ids 로 교체

### 제외

- `kakaoLocal.ts` 의 저장 범위 좁히기 — 별도 티켓
- 식품 인허가 데이터(영업상태 · 폐업) — 2차
- 저장 폴더 실험(FE-FEAT-020)의 `useCatalogMap()` 교체 — 소피 PR #68 과 겹쳐서 협의 뒤
- 추천(`/api/recommend`)에 상가정보 장소를 넣는 것 — CF8 점수가 없어 추천할 근거가 없다

---

## Strategy

### Step 1 · `places` 를 그대로 쓴다

새 컬렉션을 만들지 않는다. `_id` 가 이미 문자열(TourAPI `contentId`)이고 `nearbyPlaces.ts` 가 `_id: { $in }` 으로 조회한다.

바꾸는 것은 둘뿐이다.

1. `source` 필드 추가 — 기존 2,239건은 `"tour"`, 새로 들어오는 상가는 `"sdsc"`
2. **새 장소의 `_id` 에만 접두사** — `sdsc:{bizesId}`. 기존 `_id` 는 건드리지 않는다. 접두사를 붙이면 localStorage 의 저장 id 와 `place_info` · `score_board` · `place_by_cf8` 의 키가 전부 깨진다

`/api/places/by-ids` 는 접두사 없는 id 를 TourAPI 장소로 읽는다.

### Step 2 · 업종 대분류로 미리 거른다

| 적재 | 제외 |
|---|---|
| 음식 `I2` · 소매 `G2` · 숙박 `I1` · 예술·스포츠 `R1` | 보건의료 `Q1` · 수리·개인 `S2` · 교육 `P1` · 부동산 `L1` · 과학·기술 `M1` · 시설관리·임대 `N1` |

카카오로 돌렸을 때 나왔던 **해월치과병원 · 박준형피부과의원 · 노희영관세사사무소가 DB 에 아예 없어서 구조적으로 못 걸린다.** 소매를 넣는 이유는 소품샵 · 옷가게 · 서점을 덮기 위해서다(편의점도 함께 들어오지만, 빼려면 소분류 247개를 손으로 가려야 한다).

### Step 3 · 저장 탭 카탈로그 교체

`/api/recommend?limit=120` → `/api/places/by-ids?ids=…`. 저장 id 가 바뀔 때만 다시 받는다(배열을 의존성에 그대로 쓰면 매 렌더마다 새 참조라 무한히 다시 받는다).

점수가 없는 장소는 점수 자리를 null 로 돌려준다. 저장 탭은 사진 · 이름 · 주소만 쓰고, 적합도 없는 행을 이미 맨 아래로 보낸다.

---

## Acceptance Criteria

- [x] `places` 에 부산 상가가 들어 있고 이름 · 좌표 결측이 없다
- [x] `/api/places/by-ids` 가 TourAPI 장소와 상가정보 장소를 한 응답에 섞어 돌려준다
- [x] 기존에 저장해 둔 TourAPI 장소가 계속 보인다 (접두사 전환으로 깨지지 않는다)
- [x] `score_board` 밖의 장소를 저장하면 저장 탭에 보인다
- [x] `ids` 가 비면 빈 배열, 없는 id 는 조용히 빠진다
- [x] 390px 에서 저장 탭에 가로 스크롤이 생기지 않는다

---

## Testing Rules

- [x] `npx tsc --noEmit` · `npm run build`
- [x] `parseIds` — 빈 값 · 중복 · 공백 · 접두사 · **정규식 메타문자** · 길이 상한
- [x] `getPlacesByIds` — 큐레이션 장소 · `score_board` 밖 장소 · 없는 id · 섞어서 · 요청 순서 유지
- [x] 라우트 — 200 · `Cache-Control` · CORS
- [x] 저장 왕복 (실제 브라우저, 390px)

---

## Verification

1. `node --env-file=.env.local --import tsx scripts/check-sdsc.ts` — 오퍼레이션 · 필드 · 좌표계 확인
2. `node --env-file=.env.local --import tsx scripts/ingest-sdsc.ts --gu 26500 --dry` 로 한 구만 세어 보고, 맞으면 전체
3. 영상 상세(또는 추천 피드)에서 상가정보 장소를 저장 → 저장 탭에서 보이는지

---

## Implementation Notes

### 2026-12-10: 적재와 교체

**상가(상권)정보 실측** — 상세 페이지에 **영문 오퍼레이션 경로와 출력 필드 목록이 없다.** 한글 기능명만 있어서 `check-sdsc.ts` 로 맞춰 봤다.

| | |
|---|---|
| 오퍼레이션 | `largeUpjongList` · `storeListInRadius` · `storeListInRectangle` · `storeListInDong` — 넷 다 응답한다 |
| 필드 | `bizesId` `bizesNm` `brchNm` `indsLclsNm/MclsNm/SclsNm` `ksicNm` `rdnmAdr` `lon` `lat` `signguNm` `adongNm` |
| 좌표 | **WGS84 맞다** (`lon=129.1166 lat=35.1556`). 변환이 필요 없다 |
| `numOfRows` 상한 | **1,000** (2,000 을 넣어도 1,000 만 온다) |
| 부산 전체 상가 | **157,296** |
| 적재한 것 | **99,742** (음식 51,676 · 소매 38,567 · 숙박 · 예술·스포츠) |
| `places` 전체 | **101,981** (상가 99,742 + TourAPI 2,239) |
| 이름 · 좌표 결측 | **0건** |

**초당 요청 제한**(`LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND_EXCEEDS_ERROR`)이 실제로 걸린다. 재시도 목록에 넣고 호출 사이 120ms 를 둔다.

**인증키는 `TOUR_API_KEY` 와 별개다** — `SDSC_API_KEY`. 퍼센트 인코딩 키를 그대로 `URLSearchParams` 에 넣으면 `%` 가 다시 인코딩돼 인증이 깨지므로, 인코딩처럼 보이면 한 번 풀어 둔다.

**지점명이 따로 떨어져 있다**(`brchNm`). 영상 설명은 「모모스커피 부산본점」처럼 붙여 쓰므로 `title` 에 합쳐 넣는다.

**`places.find({})` 가 `src/` 어디에도 없다**(모두 `_id: { $in }`). 그래서 건수가 2,239 → 101,981 로 늘어도 런타임 질의는 영향받지 않는다. 확인한 곳 — `recommend.ts:138` · `nearbyPlaces.ts:60` · `placesByIds.ts:120`.

**by-ids 검증**

| 테스트 | 결과 |
|---|---|
| `score_board` 밖 장소 3개 요청 | **3건** (기존 방식은 0건) |
| 큐레이션 장소 2개 | 2건, 점수 · 한 줄 설명 붙어서 |
| 없는 id 3개 | 0건 |
| 요청 순서 유지 | 맞다 |
| `.*` 같은 정규식 메타문자 | 걸러진다 (`$in` 에 그대로 들어간다) |
| 라우트 | 200 · `Cache-Control: private, max-age=60` · CORS 는 `next.config.ts` 규칙이 자동 적용 |

**저장 왕복 (실제 브라우저, 390px)** — 영상 상세에서 「빨간떡볶이」(상가정보 장소) 저장 → `cfb_saved` 에 `sdsc:MA010120220812501253` → 토스트 「저장한 곳에 담았어요 / 보기」 → 저장 탭에 「1곳 · 오늘 저장 · 해운대 · 빨간떡볶이」.

**`X-Missing-Count` 헤더를 두지 않았다** — 앱이 다른 출처라 `Access-Control-Expose-Headers` 없이는 읽지 못한다. 호출한 쪽이 `ids.length - 응답.length` 로 안다.

**쿼리에 저장 id 가 들어간다.** 장소 번호는 사람을 가리키는 값이 아니라 개인정보처리방침의 「이용자를 식별하는 값」에 해당하지 않는다. 다만 접근 로그에 남으므로 캐시를 공용(CDN)으로 두지 않았다.

### 회의에 올릴 것

1. **`kakaoLocal.ts` 의 저장 범위** — 지금 장소명을 저장하는데, 약관은 id · `place_url` 만 허용한다
2. **저장 폴더 실험(FE-FEAT-020)의 `useCatalogMap()`** — 같은 교체가 필요하다. 누가 바꾸나
3. **식품 인허가 데이터(폐업 · 영업상태)를 2차에 넣을지** — 상가정보 CSV 는 분기 갱신이라 폐업 반영이 느리다
