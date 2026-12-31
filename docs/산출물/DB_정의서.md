# DB 정의서

MongoDB · 데이터베이스 `cultural_fit_busan`. 건수는 2026-12-16 실측.

**연결 주의** — 연결 문자열의 기본 데이터베이스가 비어 있다. 스크립트에서 `client.db()` 를 그냥 부르면 빈 데이터베이스를 잡으므로 **`client.db("cultural_fit_busan")` 처럼 이름을 반드시 적는다.**

---

## 컬렉션 한눈에

| 컬렉션 | 건수 | 무엇 | 쓰는 기능 |
|---|---|---|---|
| `places` | **101,981** | 장소 전수 (관광공사 2,239 + 상가정보 99,742) | FN-010~015 · 전 화면 |
| `score_board` | 118 | CF8 적합도 점수 · 반려동물 | FN-002 추천 |
| `place_info` | 120 | 장소 해설 · 도슨트 음성 | 장소 상세 |
| `place_by_cf8` | 952 | CF8 유형별 추천 사유 | FN-002 |
| `placeTags` | 49 | 수작업 태깅 (혼잡도 · 체류시간 등) | FN-002 |
| `curated_videos` | 11 | 승인된 영상과 영상 속 장소 | FN-023 · 030 |
| `curations` | 3 | 에디터가 쓴 큐레이션 글 | FN-040 |
| `video_meta` | — | 영상 카드 표시값 캐시 (만들어야 함) | FN-036 |

**점수 · 해설이 있는 장소는 전체의 0.1% 다.** 저장 · 영상 속 장소는 대부분 점수가 없는 쪽이므로, **점수 있는 장소만 전제하는 조회를 만들면 안 된다** (FN-012 가 고친 버그가 그것이다).

---

## `places`

장소의 최소 단위. `_id` 는 문자열이고 **출처에 따라 모양이 다르다.**

| 출처 | `_id` | 예 |
|---|---|---|
| 관광공사 TourAPI | 접두사 없음 (`contentId`) | `126079` |
| 상가(상권)정보 | `sdsc:` + `bizesId` | `sdsc:MA010120220809805609` |

**접두사를 기존 장소에 붙이지 않는다.** 붙이면 기기에 저장된 id 와 `place_info` · `score_board` · `place_by_cf8` 의 키가 전부 깨진다.

### 공통 필드

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `_id` | string | O | 위 규칙 |
| `title` | string | O | 장소명. 상가정보는 `상호명 + 지점명` 을 합쳐 넣는다 |
| `addr1` | string | O | 주소 |
| `addr2` | string | | 상세 주소 |
| `mapX` / `mapY` | string | O | 경도 / 위도 — **WGS84** |
| `contentTypeId` | string | O | 관광 유형 코드 (음식 39 · 쇼핑 38 · 숙박 32 · 레포츠 28) |
| `firstImage` | string | | 대표 사진. **상가정보는 전부 빈 값** — 영상 · 글에 달린 134곳 중 89곳(66%)이 사진 없음 (REQ-078) |
| `tel` | string | | 전화번호. 상가정보는 빈 값 → FN-015 가 채운다 |
| `homepage` | string | | |
| `overview` · `info` | string | | 소개 |
| `syncedAt` | Date | O | 적재 시각 |

### 상가정보 전용

| 필드 | 설명 |
|---|---|
| `source` | `"sdsc"` |
| `bizesId` | 상가업소번호 (원본 PK) |
| `branchName` | 지점명 |
| `indsLclsNm` · `indsMclsNm` · `indsSclsNm` | 업종 대 · 중 · 소분류명 |
| `ksicNm` | 표준산업분류명 |
| `signguNm` · `adongNm` | 시군구 · 행정동 |

### 관광공사 전용

`areaCode` `sigunguCode` `lDongRegnCd` `lDongSignguCd` `lclsSystm1~3` `operationInfo` `accessibilityInfo` `barrierFree` `petFriendlyApi` `addrEn` `images` `imageSources` `modifiedTime` `cpyrhtDivCd`

### 추가 예정 (FN-013 · 014 · 015)

| 필드 | 타입 | 출처 | 설명 |
|---|---|---|---|
| `salesStatus` | string | 식품 인허가 `SALS_STTS_NM` | `영업/정상` · `폐업` |
| `salesStatusCode` | string | `SALS_STTS_CD` | `01` 등 |
| `closedAt` | string | `CLSBIZ_YMD` | 폐업일자 |
| `tel` (갱신) | string | `TELNO` | 약 40% 채움 |
| `bizType` | string | `BZSTAT_SE_NM` | 업태 (한식 · 커피숍 · 편의점) |
| `licenseSyncedAt` | Date | — | 인허가 대조 시각 |

**좌표는 가져오지 않는다.** 식품 인허가의 `CRD_INFO_X/Y` 는 WGS84 가 아니라 TM(EPSG:5174)이고, 상가정보에서 이미 WGS84 를 받았다.

---

## `curated_videos`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `_id` | string | O | 유튜브 영상 ID |
| `placeIds` | string[] | O | 영상에 나온 순서. **비면 노출하지 않는다** |
| `category` | string | | 분류 |
| `embeddable` | boolean | | 적재 시점의 임베드 가능 여부. **표시 직전에 다시 확인한다** (작성자가 바꿀 수 있다) |
| `active` | boolean | O | 내릴 때 지우지 않고 `false` |
| `pickedAt` | Date | O | 승인 시각 |

제목 · 썸네일 · 조회수 · 길이는 **넣지 않는다.** 유튜브에서 표시할 때마다 받는다(50건에 쿼터 1).

### 추가 예정 (FN-025 · 026)

| 필드 | 타입 | 설명 |
|---|---|---|
| `provider` | string | `"youtube"` · `"instagram"` |
| `externalId` | string | 인스타는 shortcode. `_id` 는 `ig:<shortcode>` 꼴로 둔다 |

**카드에 쓸 값** (REQ-034 · 2026-12-17 실측)

| | 유튜브 | 인스타 |
|---|---|---|
| 썸네일 | 받는다 | **받는다** — 게시물 주소의 `og:image` |
| 계정명 | 받는다 | **받는다** — `og:description` · `og:title` |
| 재생 시간 | 받는다 | **없다** |

oEmbed 는 2025-11-03 에 `thumbnail_url` · `author_name` 을 뺐지만 공개 OG 메타태그에는 남아 있다. 그래서 **유튜브와 인스타를 같은 모양의 카드로 그릴 수 있다.** 재생 시간만 양쪽에서 빼면 된다.

**원본 값을 DB 에 그대로 쌓지 않는다.** 다만 좋아요한 영상을 다시 여는 화면이라 **볼 때마다 받을 수도 없다.** 제공자마다 비용이 달라서 처리가 갈린다 — 아래 `video_meta` 참조.

**대표 장소** (REQ-035 「○○ 외 N곳」) — 필드로 두지 않는다. 지도에서는 보고 있는 범위가 기준이라 **화면마다 답이 달라진다.** `placeIds` 순서(영상에 나온 차례)에서 조건에 맞는 첫 장소를 고른다.

**숏폼 · 롱폼 구분은 필드로 두지 않는다.** 유튜브가 돌려주는 재생 틀 비율로 매번 판정한다 — 저장해 두면 작성자가 영상을 바꿨을 때 어긋난다.

---

## `video_meta` — 만들어야 한다 (REQ-034 · 036 · FN-036)

카드에 쓸 표시값을 모아 두는 **캐시**다. 원본을 보관하는 테이블이 아니므로 **지워져도 다시 채워지면 그만**이다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `_id` | string | O | `curated_videos._id` 와 같은 값 |
| `provider` | string | O | `"youtube"` · `"instagram"` |
| `thumbUrl` | string \| null | O | **주소 문자열만.** 이미지를 받아 두지 않는다 |
| `authorHandle` | string \| null | O | `@all.about.busan` |
| `authorName` | string \| null | O | 표시 이름 |
| `title` | string \| null | O | |
| `fetchedAt` | Date | O | 다시 받을 시점을 재는 기준 |

**제공자마다 비용이 다르다** (2026-12-17 실측)

| | 유튜브 | 인스타 |
|---|---|---|
| 썸네일 주소 | `i.ytimg.com/vi/<영상id>/hqdefault.jpg` — **영상 id 로 조립한다** | `og:image` — 게시물을 받아야 나온다 |
| 서명 · 만료 | **없다** | 약 4일 (`oe=6B29BC1E` → 2026-12-21) |
| 한 건을 얻는 비용 | **0회** | 게시물 HTML **712KB** |

→ **유튜브 썸네일은 캐시하지 않는다.** 주소가 영상 id 에서 나오고 만료도 없어서 캐시할 것이 없다. `thumbUrl` 은 비워 두고 화면에서 조립한다. 캐시에 담는 것은 제목 · 계정명뿐이다(`videos.list` 50건에 쿼터 1).

→ **인스타만 `thumbUrl` 을 채운다.** `fetchedAt` 이 **3일**을 넘은 건만, 목록을 그릴 때 그 한 건을 다시 받는다. 만료가 4일이라 하루가 남는다. 좋아요 100건이어도 하루 평균 33회다.

인덱스는 `fetchedAt` 에 건다. TTL 인덱스(3일)로 두면 만료된 문서가 저절로 지워지고 다음 조회에서 다시 채워진다 — 되살아나는 캐시라 그렇게 해도 안전하다.

**못 받을 때** (REQ-036) — 게시물이 지워지거나 비공개가 되면 `og:image` 가 404 다. `thumbUrl` 을 `null` 로 두고 `fetchedAt` 은 갱신해, 매번 다시 두드리지 않는다. 화면은 자리를 비우고 계정명 · 장소명으로 카드를 세운다.

---

## `curations`

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `_id` | string | O | 주소에 쓰는 글자 id (`dadaepo-sunset`). `^[a-z0-9-]{1,64}$` |
| `title` | string | O | |
| `summary` | string | O | 카드 한 줄 |
| `body` | string[] | O | 단락 배열. **마크다운을 쓰지 않는다** — 화면마다 파서가 필요해진다 |
| `coverImage` | string \| null | O | |
| `placeIds` | string[] | O | 글에 나온 순서 |
| `category` | string \| null | O | 홈 카테고리바와 잇는다 |
| `author` | string \| null | O | |
| `publishedAt` | Date | O | |
| `hero` | boolean | O | 홈 히어로에 올릴 글 |
| `active` | boolean | O | |

### 추가 예정 (12/17 소피 요청 · FN-045 · 046 · 047)

| 필드 | 타입 | REQ | 설명 |
|---|---|---|---|
| `blocks` | object[] | REQ-055 | 본문을 문단 · 사진 · 장소 카드가 섞인 배열로 바꾼다 (아래) |
| `updatedAt` | Date | REQ-056 | 수정일. **`publishedAt` 과 따로 둔다** — 최근 업데이트순 정렬이 이걸 쓴다 |
| `tags` | string[] | REQ-056 | 자유 태그 |
| `areaNames` | string[] | REQ-056 | 동네 이름 (「초량」 · 「남포」). `places.adongNm` 에서 뽑아 채울 수 있으나 글이 장소 없이 동네를 말할 수도 있어 **글에 직접 적는다** |
| `authorId` | string | REQ-057 | 글쓴이. `kind` 에 따라 가리키는 곳이 다르다(아래) |
| `kind` | string | REQ-114 | `"editor"` · `"user"`. **기본은 `"editor"`** — 지금 글 3편이 전부 에디터 글이다 |

**`kind` 로 나눈다. 컬렉션을 나누지 않는다** (REQ-114)

| | 에디터 글 | 사용자 글 |
|---|---|---|
| `kind` | `"editor"` | `"user"` |
| `authorId` 가 가리키는 곳 | `authors._id` | 사용자 `_id` |
| 홈 사이로픽 | **노출한다** | 노출하지 않는다 |
| `hero` 에 올리기 | 된다 | 안 된다 |
| 쓰는 곳 | 스크립트(FN-041) | 앱 안 글 쓰기(FN-095) |

컬렉션을 둘로 나누면 **글을 읽는 모든 곳이 두 번씩 일한다** — 장소에서 거꾸로 찾기(REQ-076), 글쓴이 프로필(REQ-057), 블록 구조(REQ-055)가 전부 두 벌이 된다. 글의 모양이 같고 **노출 규칙만 다르므로** 필드 하나로 충분하다.

`kind` · `hero` · `category` 를 함께 쓰는 질의가 홈의 기본이라 **묶음 인덱스**가 필요하다.

**`body` 를 `blocks` 로 바꾸는 방법** — 지금은 `body`(문단 배열)와 `placeIds`(장소 배열)가 따로라서 **「3번째 문단 뒤에 이 장소」를 적을 자리가 없다.** 배열에 위치를 섞는다.

```
blocks: [
  { type: "p",     text: "부산역 광장에 서면 …" },
  { type: "place", placeId: "sdsc:MA0101…" },
  { type: "p",     text: "초량로13번길 26번지에 …" },
  { type: "image", url: "https://…", caption: "초량 돼지국밥 골목" }
]
```

| | |
|---|---|
| **마크다운은 쓰지 않는다** | 위 규칙 그대로다. `type` 으로 나누면 화면마다 파서가 필요 없다 |
| **`placeIds` 는 남긴다** | 지우면 REQ-076(장소로 거꾸로 찾기) 질의가 블록 배열을 훑어야 한다. `blocks` 를 저장할 때 `placeIds` 를 같이 계산해 넣는다 |
| **기존 글 3편** | `body` 를 `{type:"p"}` 로 감싸면 그대로 옮겨진다. 한 번만 돌리는 변환이다 |
| **`body` 를 언제 뺄지** | 화면이 `blocks` 를 쓰기 시작한 뒤. 그전까지 둘 다 쓴다 |

---

## `authors` — 만들어야 한다 (REQ-057 · FN-047)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `_id` | string | O | 주소에 쓰는 글자 id (`erin`). `^[a-z0-9-]{1,64}$` |
| `name` | string | O | 표시 이름 |
| `avatar` | string \| null | O | 프로필 사진 주소 |
| `handle` | string | O | 화면에 「@골목산책자」로 나오는 이름 |
| `tagline` | string \| null | O | 핸들 밑 한 줄 — 「부산 12년차」 |
| `bio` | string \| null | O | 소개 — 「시장과 골목을 천천히 걸으며 글을 써요」 |
| `active` | boolean | O | |

`name` 과 `handle` 을 따로 두는 이유 — 화면은 핸들만 보여주지만, 글 목록 정렬이나 운영에서는 사람 이름이 필요하다. **아바타가 없으면 이니셜 한 글자를 그린다**(화면 흐름이 그렇게 되어 있다). 사진을 반드시 받지 않아도 된다는 뜻이다.

글 수(「쓴 글 9개」)와 정렬(「최근 업데이트순」)은 `curations` 를 `authorId` 로 조회해 만든다. `updatedAt` 인덱스가 여기에도 쓰인다.

**쓴 글 목록은 필드로 두지 않는다.** `curations` 를 `authorId` 로 조회한다 — 글을 쓸 때마다 두 군데를 고치면 어긋난다.

---

## `courses` — 만들어야 한다 (REQ-044 · 045 · 046 · FN-054)

12/17 에 REQ-044 가 확정돼서 모양이 나왔다. **저장과 완전히 분리된 테이블이다** — 코스에 담아도 `savedPlaces` 를 건드리지 않고, 반대도 마찬가지다.

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `_id` | string | O | |
| `title` | string | O | |
| `items` | object[] | O | `{ placeId, day, order }` — 일차와 순서 |
| `updatedAt` | Date | O | |

**로그인 전까지 서버에 두지 않는다** (REQ-046). 저장과 같이 기기 안(`localStorage`)에 둔다. 위 모양은 나중에 서버로 옮길 때 쓸 것을 미리 정해 둔 것이고, 기기 안에서도 같은 모양을 쓴다.

`day` 와 `order` 를 따로 두는 이유 — 사용자가 2일차 3번째를 1일차 끝으로 옮길 때, 통짜 순서 하나만 있으면 일차 경계를 매번 다시 계산해야 한다.

**처음 담을 때 자동으로 정렬한다** (REQ-049) — 첫 장소에서 **직선 거리가 가까운 순**이다. 좌표가 전부 WGS84 라 계산에 외부 호출이 필요 없다. **이동 시간까지 따지는 최적화는 하지 않는다**(12/17 회의) — 길찾기 API 호출이 장소 수의 제곱만큼 들고, 코스에서 중요한 것은 순서와 흐름이지 분 단위 최적이 아니다. 정렬한 뒤에는 사용자가 끌어 옮길 수 있다.

---

## 「많이 저장된」을 세려면 — 지금은 셀 수 없다 (REQ-122 · 123)

12/17 회의에서 **이번 주 많이 저장된 크리에이터**와 **요즘 뜨는 장소 랭킹**이 들어왔다. 둘 다 저장 수를 세야 하는데, **저장은 기기 안(`localStorage`)에만 있다.** 서버는 누가 무엇을 저장했는지 모른다.

12/17 회의에서 **방침을 개정하고 로그인을 만들기로** 정했다. 그래서 길은 정해졌고 순서만 남았다.

```
FN-071 방침 개정 → FN-072 스토어 재신고 → FN-073 위치기반 신고
  → FN-070 로그인 → FN-074 서버 저장 → FN-099 · 100 랭킹
```

로그인이 들어온 뒤 만들 컬렉션.

| 컬렉션 | 모양 | 쓰는 곳 |
|---|---|---|
| `saves` | `{ userId, placeId, savedAt }` | 저장 원본 |
| `place_save_count` | `{ _id: placeId, week: "2026-W51", count }` | 랭킹 — 원본을 매번 세지 않는다 |

**주 단위로 미리 세어 둔다.** 「이번 주 많이 저장된」을 화면 그릴 때마다 `saves` 전체에서 세면 사용자가 늘수록 느려진다. 하루 한 번 집계해 `place_save_count` 에 넣고 화면은 그것만 읽는다.

**그 전까지 랭킹 섹션은 만들지 않는다.** 에디터가 고른 순서로 대신 채울 수는 있으나, 그때는 **「많이 저장된」이라고 부르지 않는다.**

---

## `score_board` · `place_info` · `place_by_cf8` · `placeTags`

CF8 추천 쪽 컬렉션. 전부 `placeId` 로 `places._id` 를 가리킨다.

**12/17 에 CF8 진단과 「내 조건」 추천을 빼기로 했다**(REQ-006). 다만 **이 컬렉션들은 지우지 않는다.** 「데이터가 쌓인 뒤 다시 본다」는 결정이라, 지우면 되살릴 때 처음부터다. 화면에서 입구만 막는다.

| 컬렉션 | 키 | 주요 필드 |
|---|---|---|
| `score_board` | `placeId` | 3축 점수 · 계절 · 시간대 · 날씨 · 동반자 점수 · `petAllowed` · `petCondition` |
| `place_info` | `placeId` | `placeDesc` · `guideSimpleKo/En` · `guideDetailKo/En` · `audioUrl*` · `audioMarks*` |
| `place_by_cf8` | `cf8Code` + `placeId` | `recommendationReason` (한 · 영) |
| `placeTags` | `contentId` | 혼잡도 · 체류시간 · 좌석 · 매운맛 · 영어 지원 등 수작업 태깅 |
| `link_unmatched` | 가게 이름(공백 · 대소문자 지운 값) | `name` · `count` · `firstSeenAt` · `lastSeenAt` — 링크에서 찾았는데 DB 에 없던 가게 이름 (FN-139) |

---

## 인덱스 — **7건 걸려 있다** (FN-140, 12/30 머지)

정본은 `scripts/ensure-indexes.ts` 다. 여러 번 돌려도 된다.

| 컬렉션 | 인덱스 | 쓰는 곳 |
|---|---|---|
| `curations` | `active` + `kind` + `category` + `publishedAt` | `GET /api/curations` (FN-092 · 094 · 104) |
| `curations` | `active` + `updatedAt` | 고친 순 정렬 (FN-046) |
| `curated_videos` | `active` + `pickedAt` | `GET /api/videos` (FN-096) |
| `curated_videos` | `placeIds` (멀티키) | 장소 id 로 영상 거꾸로 찾기 (FN-097) |
| `places` | `title` | 이름으로 장소 찾기 (FN-127) |
| `score_board` | `contentId` | `getPlacesByIds` 가 점수를 찾는다 |
| `place_info` | `placeId` | 같은 조회에서 한 줄 설명을 찾는다 |

**쓰는 질의가 없는 인덱스는 걸지 않는다** (소피 #78 리뷰). `curations.placeIds` 와 `places.addr1` 을 뺀 이유다 — 구 거르기는 DB 가 아니라 `curatedVideos.ts` 의 `districtOf` 가 JS 에서 한다.

아래는 **아직 안 걸린 것**이다. 쓰는 기능이 생길 때 같이 건다.

| 질의 | 쓰는 곳 | 필요한 인덱스 |
|---|---|---|
| `source` + 업종 | 운영 집계 | `places.source`, `places.indsLclsNm` |
| `salesStatus` | FN-014 폐업 거르기 | `places.salesStatus` |
| 글에서 거꾸로 찾기 | **FN-063 장소에 나온 글** | `curations.placeIds` (멀티키) — 쓰는 질의가 생기면 |
| 글쓴이의 글 목록 | FN-047 프로필 | `curations.authorId` |
| 캐시 만료 | FN-036 영상 카드 | `video_meta.fetchedAt` (TTL 3일) |
| 못 이은 이름 순위 | FN-139 | `link_unmatched` 의 `count` + `lastSeenAt` — 건수가 늘면 |

**거꾸로 찾기는 지금 빠르다** — `curated_videos` 11건 · `curations` 3건에서 13ms · 11ms 다(2026-12-17 실측). 건수가 적어서지 인덱스가 있어서가 아니다. 글이 수백 편이 되기 전에 멀티키 인덱스를 걸어 둔다.

**좌표 인덱스는 두지 않는다.** `places.mapX`(경도) · `mapY`(위도) 는 **숫자(double)** 이고 101,981곳 전부에 들어 있다 — 문자열이라고 적어 뒀던 것은 틀렸다 (소피 #77 리뷰).

한때 `location: { type: "Point", coordinates: [경도, 위도] }` 를 적재하고 2dsphere 를 걸었는데, `$geoWithin $box` 가 2dsphere 를 타지 않아(explain 상 COLLSCAN) 걸어 둔 값을 쓰지 못했다. 지도 범위로 찾는 일(FN-034)은 **영상에 달린 장소 100곳 남짓**만 보므로 `_id` 로 이미 좁혀지고, 좌표는 그 뒤에 범위로 거른다. 12/30 에 `location` 필드와 `location_2dsphere` 를 둘 다 걷어냈다.

**FN-013 을 하기 전에 인덱스를 먼저 건다.** 폐업 대조가 10만 건 갱신이라 인덱스 없이 돌리면 오래 걸린다.

---

## 만들지 않은 테이블

12/07 에 정했으나 서버에 두지 않은 것. 이유는 REQ-061~064 에 있다 (요구사항 정의서는 레포 밖, README 참조).

| 테이블 | 무엇 | 언제 만드나 |
|---|---|---|
| 링크 업로드 영상 | 원본 URL · 시간 · 사용자 id · 영상 속 장소 | FN-070 로그인 뒤 (FN-074) |
| 좋아요 | 사용자 id · 영상 id | 같음 |
| ~~코스~~ | ~~장소 id 여러 개 + 순서~~ | **12/17 REQ-044 확정으로 풀림** → 위 `courses` 참조 |
| `authors` | 글쓴이 프로필 | **12/17 소피 요청** → 위 `authors` 참조 |
