# API 명세서

Next.js App Router · 전부 `GET`. 상태를 바꾸는 API 는 아직 없다 (저장은 기기 안에서 한다).

**공통**

| | |
|---|---|
| 기본 경로 | 웹 `https://cultural-fit-busan.vercel.app` · 앱은 같은 서버를 다른 출처에서 부른다 |
| CORS | `next.config.ts` 가 `/api/:path*` 전체에 자동 적용. 라우트마다 적지 않는다 |
| 앱 빌드 | `BUILD_TARGET=app` 이면 `output: "export"` 라 `/api/*` 가 빌드에 들어가지 않는다. 앱은 웹 서버의 API 를 부른다 |
| 오류 | `{ "error": "사람이 읽는 한국어 문장" }` |
| 커스텀 헤더 | 쓰지 않는다 — 앱이 다른 출처라 `Access-Control-Expose-Headers` 없이는 못 읽는다. 필요한 값은 본문에 담는다 |

**상태 코드**

| 코드 | 뜻 |
|---|---|
| 400 | 파라미터가 틀렸다 |
| 404 | 없는 자원 · 또는 꺼진 실험 기능 |
| 500 | 서버 설정 문제 (키 없음 등) |
| 502 | 외부 API 가 실패했다 |

---

## 장소

### `GET /api/places/by-ids` — 저장한 id 로 장소 조회

`FN-012` · PR #72

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `ids` | O | 쉼표로 구분. **최대 300개**. `^[A-Za-z0-9:_-]{1,64}$` 아닌 값은 조용히 버린다 |

- 요청 순서를 그대로 유지해 돌려준다
- 없는 id 는 빠진다. 호출한 쪽이 `ids.length - 응답.length` 로 빠진 개수를 안다
- 점수 · 해설이 없는 장소는 해당 필드를 `null` 로 채운다 (**빼지 않는다**)
- `Cache-Control: private, max-age=60` — 쿼리에 저장 id 가 들어가므로 공용 캐시에 두지 않는다

### `GET /api/place/[id]` — 장소 상세

| | |
|---|---|
| 경로 | `id` = `places._id` |
| 404 | 없는 장소 |

### `GET /api/place/nearby` — 근처 장소

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `contentId` | O | 기준 장소 |
| `limit` | | 기본값 있음 |

### `GET /api/place-search` — 장소 검색 (실험)

`LINK_LAB_ENABLED !== "true"` 이면 **404**.

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `q` | △ | 1~50자 |
| `id` | △ | 카카오 장소 id 로 한 건 조회 |

### `GET /api/recommend` — CF8 추천

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `contentTypeId` | | 관광 유형 거르기 |
| `limit` | | |

`Cache-Control: public, s-maxage=60, stale-while-revalidate=300`

**주의** — 이 API 는 `score_board` 에 점수가 있는 **118곳만** 돌려준다. 저장 목록이나 영상 속 장소를 이걸로 만들면 안 된다 (FN-012 가 고친 버그).

---

## 영상

### `GET /api/videos` — 영상 목록

`FN-030` · PR #74

- `curated_videos` 에서 `active: true` 이고 `placeIds` 가 비지 않은 것만
- 유튜브에서 제목 · 썸네일 · 조회수 · 길이를 받아 합친다 (50건에 쿼터 1 · 서버 메모리 캐시 10분)
- **임베드 불가 영상은 목록에서 뺀다**

**추가 예정 (FN-025)**

| 파라미터 | 설명 |
|---|---|
| `format` | `short` · `long`. 영상 재생 틀 비율로 판정 — 세로 480×853, 가로 480×270 |

### `GET /api/videos/[id]` — 영상 상세

- 목록과 달리 **임베드 불가여도 돌려준다** — 화면에서 원본 링크로 바꿔 보여주기 위해서다
- 영상 속 장소를 `placeIds` 순서대로 붙여 준다

---

## 큐레이션

### `GET /api/curations` — 큐레이션 목록

`FN-040` · PR #73

| 파라미터 | 설명 |
|---|---|
| `hero` | `1` 이면 홈 히어로에 올릴 글만 |
| `limit` | 최대 50 |

본문(`body`)은 빼고 돌려준다. 카드에 필요한 것만 — `id` `title` `summary` `coverImage` `category` `author` `publishedAt` `placeCount`.

**추가 예정 (FN-046 · 12/17 소피)**

| 파라미터 | 설명 |
|---|---|
| `sort` | `updated` 면 수정일 내림차순. **기본값은 `published`** — 기존 호출을 안 깨려면 기본을 바꾸지 않는다 |
| `tag` | 태그 하나로 거르기 |
| `area` | 동네 이름으로 거르기 |
| `author` | 글쓴이 id 로 거르기 (프로필의 「쓴 글」) |

응답에 `updatedAt` `tags` `areaNames` `authorId` 가 는다.

### `GET /api/curations/[id]` — 큐레이션 상세

| | |
|---|---|
| 경로 | `id` = `^[a-z0-9-]{1,64}$` |
| 응답 | 목록 필드 + `body` (단락 배열) + `places` (글에 나온 순서) |

**추가 예정 (FN-045 · 12/17 소피)** — 응답에 `blocks` 가 는다. 문단 · 사진 · 장소 카드가 **나오는 순서대로** 섞인 배열이다.

```json
"blocks": [
  { "type": "p",     "text": "부산역 광장에 서면 …" },
  { "type": "place", "placeId": "sdsc:MA0101…", "place": { "title": "…", "addr1": "…" } },
  { "type": "image", "url": "https://…", "caption": "초량 돼지국밥 골목" }
]
```

`type: "place"` 블록에는 **장소를 통째로 붙여 보낸다.** 화면이 블록마다 장소를 따로 부르면 글 하나에 요청이 열 번 간다. `body` 와 `places` 는 화면이 `blocks` 로 옮겨갈 때까지 같이 돌려준다.

---

## 외부 API 프록시

### `GET /api/tour` — 관광공사 TourAPI

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `op` | O | 허용 목록에 있는 오퍼레이션만 |

키는 서버에만 둔다. 400 = 허용 목록 밖, 502 = 관광공사 실패.

### `GET /api/weather` — 기상청

| 파라미터 | 필수 | 기본 | 설명 |
|---|---|---|---|
| `op` | | `ncst` | `ncst` (초단기실황) · `forecast` (단기예보) |

### `GET /api/link-resolve` — 링크에서 장소 후보 뽑기 (실험)

`LINK_LAB_ENABLED !== "true"` 이면 **404**.

| 파라미터 | 필수 | 설명 |
|---|---|---|
| `url` | O | **https 만** 받는다 |

### `GET /api/health`

살아 있는지 확인. 실패 시 500.

---

## 추가 예정

### 인스타 임베드 (FN-026)

서버에 라우트를 두지 않고 **주소만 만들어 화면에서 iframe 으로 띄우는 쪽**을 먼저 본다.

```
https://www.instagram.com/reel/<shortcode>/embed/captioned/
https://www.instagram.com/p/<shortcode>/embed/captioned/
```

| | |
|---|---|
| 인증 | 필요 없다 (2026-06-15 Meta 변경) |
| oEmbed 를 쓸 경우 | `GET https://graph.facebook.com/v23.0/instagram_oembed?url=<게시물 주소>` · 엔드포인트당 시간당 1,000회 |
| 응답에 있는 것 | 임베드 HTML · `width` · `type` |
| 응답에 **없는 것** | 캡션 · 작성자 이름 · 썸네일 주소 (2025-11-03 에 빠졌다) |
| 캡션 | **서버에서도 브라우저에서도 코드로 읽을 수 없다.** iframe 이 보내는 `postMessage` 는 `LOADING` · `MEASURE` · `MOUNTED` 뿐이고 캡션이 없다. `contentDocument` 는 다른 출처라 `null` |
| 높이 | `MEASURE` 로 높이가 오므로 하드코딩하지 않고 그 값을 쓴다 (390px 에서 1,108px) |
| 화면 주의 | 캡션을 켜면 390px 에서 높이 1,243px. 인스타 자체 좋아요 · 댓글 버튼이 같이 들어오고 지울 수 없다. `/embed/` (captioned 없이) 는 영상만 |

**쓰지 않는 것** — `?__a=1`, `/api/v1/media/...`, GraphQL 같은 비공개 엔드포인트. 약관 위반이고 REQ-017 과 어긋난다.

### 인스타 캡션 (FN-027)

**게시물 주소의 공개 Open Graph 메타태그**에서 읽는다. 인증 · 토큰 없이 HTTP 200.

```
GET https://www.instagram.com/reel/<shortcode>/
GET https://www.instagram.com/p/<shortcode>/
```

| 메타태그 | 담긴 것 |
|---|---|
| `og:description` · `description` | `<좋아요> likes, <댓글> comments - <계정> on <날짜>: "<캡션 전문>"` |
| `og:title` | `<계정 표시명> on Instagram: "<캡션 전문>"` |
| `og:image` | 대표 사진 주소 (인스타 CDN) |
| `og:url` | 정규 주소 (`/<계정>/reel/<shortcode>/`) |

실측(2026-12-16) — 릴스 404자 · 카드 게시물 674자, **둘 다 캡션 끝까지 잘리지 않았다.** 카드 게시물은 `📍` 15개(상호 + 지번주소)가 전부 들어 있었다.

| | |
|---|---|
| 응답 크기 | 약 700KB (메타태그만 쓰고 버린다) |
| 쓰는 곳 | `/api/link-resolve` 가 인스타 링크를 받았을 때 |
| 저장 | **캡션 원문을 저장하지 않는다.** 장소명 · 주소만 뽑고 버린다 (REQ-033 조건 — 요구사항 정의서는 레포 밖, README 참조) |
| `og:image` | 주소만 받고 **우리 서버에 내려받지 않는다.** 사진이 필요하면 공식 임베드로 띄운다 |


### 식품 인허가 (FN-013)

적재 스크립트에서만 쓴다. 앱 라우트로 내보내지 않는다.

```
https://apis.data.go.kr/1741000/general_restaurants/info    일반음식점
https://apis.data.go.kr/1741000/rest_cafes/info             휴게음식점
  ?serviceKey=<디코딩 키>&pageNo=1&numOfRows=100&returnType=json
  &cond[ROAD_NM_ADDR::LIKE]=부산광역시
  &cond[SALS_STTS_CD::EQ]=01
```

| 함정 | 증상 |
|---|---|
| 경로에 `/info` 를 빼먹음 | `NO_OPENAPI_SERVICE_ERROR` · 코드 12 (「서비스 없음」 이라 적혀 있지만 실제로는 경로 문제) |
| 인코딩 키(96자)를 그대로 보냄 | `SERVICE_KEY_IS_NOT_REGISTERED_ERROR` · 코드 30. **한 번 풀어서(88자) 보낸다** |

| | |
|---|---|
| 쪽당 상한 | 100건 |
| 부산 영업중 | 일반음식점 41,568 · 휴게음식점 11,050 → 약 530회 호출 |
| 갱신 | 매일 (2일 전 기준) |

---

### 장소에 나온 영상 · 글 (FN-063 · REQ-076)

`GET /api/places/[id]/related`

| | |
|---|---|
| 하는 일 | `curated_videos` 와 `curations` 를 `placeIds` 로 거꾸로 찾는다 |
| 응답 | `{ videos: [...], curations: [...] }` — 둘 다 카드에 필요한 필드만 |
| 비용 | 질의 두 번. 11건 · 3건 기준 13ms · 11ms (2026-12-17 실측) |
| 필요한 것 | 양쪽 `placeIds` 멀티키 인덱스 |

영상 11건 중 **2건 이상에 나오는 장소가 10곳** 있다 — 「관련 영상」이 실제로 여러 개 달리는 장소가 이미 있다는 뜻이다.

### 글쓴이 프로필 (FN-047 · REQ-057)

`GET /api/authors/[id]`

| | |
|---|---|
| 응답 | `id` `name` `avatar` `bio` + `curations` (쓴 글 목록) |
| 필요한 것 | `authors` 컬렉션 · `curations.authorId` 인덱스 |

쓴 글 목록은 `authors` 에 적지 않고 `curations` 를 조회해 만든다 — 두 군데 적으면 어긋난다.

### 지도 범위로 영상 찾기 (FN-034 · REQ-077)

`GET /api/videos?bbox=<서,남,동,북>`

| | |
|---|---|
| 하는 일 | 범위 안 장소를 찾고 → 그 장소가 나온 영상을 거꾸로 찾는다 |
| 필요한 것 | `places` 에 **2dsphere** (지금 `mapX`/`mapY` 는 문자열이라 숫자 좌표 필드를 따로 더해야 한다) |
| 주의 | 지도를 움직일 때마다 부르면 요청이 쏟아진다. **멈춘 뒤 한 번만** 부르고, 범위를 격자로 끊어 같은 칸이면 다시 안 부른다 |
| 주의 | 범위가 넓으면 장소가 수만 곳이 된다. 장소를 다 찾지 말고 **영상이 달린 장소만** 추린다 — `curated_videos.placeIds` 를 모아 그 안에서 좌표로 거른다 |

---

## 홈 탭 (12/17 회의 · FN-090~102)

### 큐레이션 목록 — 피드 · 목록 두 형식 (FN-092 · 093 · 094)

**새 엔드포인트를 만들지 않는다.** `GET /api/curations` 에 파라미터만 는다.

| 파라미터 | 설명 |
|---|---|
| `category` | 카테고리바에서 고른 분류. 없으면 전체 |
| `view` | `feed`(기본) · `list`. **돌려주는 필드가 다르다** — 목록 형식은 `coverImage` 를 안 쓴다 |
| `kind` | `editor` · `user`. **기본은 `editor`** — 홈 사이로픽은 에디터 글만 보여준다 (REQ-114) |

피드 형식은 카드가 크고 사진이 들어가며, 목록 형식은 제목 · 장소 수 · 날짜만 쓴다. 한 번에 받아 화면에서 나누면 쓰지도 않는 사진 주소를 10건 분량 더 보내게 되므로 **`view` 로 나눠 보낸다.**

### 응답 계약 — 12/18 확정 · 목업으로 먼저 만든다

**화면은 이 응답이 실제로 돌기를 기다리지 않는다.** 아래 모양을 그대로 목업으로 두고 화면을 전부 만든 뒤, 주소만 갈아 끼운다. 에린은 화면 없이 `curl` 로 검증한다. **둘이 서로를 기다리는 구간을 없애려고 계약을 먼저 박는다.**

계약을 바꿔야 할 일이 생기면 **고치기 전에 서로에게 말한다.** 말없이 필드를 빼거나 이름을 바꾸지 않는다.

**모든 목록 응답은 배열을 그대로 돌려준다.** `{ items: [...] }` 로 감싸지 않는다 — 지금 `GET /api/videos` 가 그렇게 돌고 있어 맞춘다.

#### 1. `GET /api/curations?view=feed&kind=editor&category=<분류>&limit=10`

사이로픽 피드(FN-092) · 카테고리바(FN-094) · 전체 보기(FN-106)가 쓴다. `kind` 기본값이 `editor` 라 홈에서는 생략해도 된다.

```json
[
  {
    "id": "gwangalli-cafe-walk",
    "title": "광안리에서 커피만 마시고 온 하루",
    "summary": "바다 보이는 자리부터 골목 로스터리까지 네 곳",
    "coverImage": "https://…/gwangalli-1.jpg",
    "category": "cafe",
    "author": "사이로 에디터",
    "authorId": "sairo-editor",
    "publishedAt": "2026-12-10T02:00:00.000Z",
    "updatedAt": "2026-12-16T05:30:00.000Z",
    "placeCount": 4,
    "tags": ["카페", "바다"],
    "areaNames": ["광안동", "남천동"]
  }
]
```

| 필드 | 없을 수 있나 |
|---|---|
| `coverImage` | **`null` 가능** — 사진 없는 글이 있다. 자리를 비워 두지 말고 대체 카드를 그린다 |
| `category` `author` `authorId` | **`null` 가능** |
| `tags` `areaNames` | **빈 배열 가능** |
| 나머지 | 항상 있다 |

#### 2. `GET /api/curations?view=list&...`

목록 형식(FN-093). **`coverImage` 가 아예 안 온다** — 안 쓰는 사진 주소를 10건 분량 보내지 않으려고 뺐다.

```json
[
  {
    "id": "gwangalli-cafe-walk",
    "title": "광안리에서 커피만 마시고 온 하루",
    "category": "cafe",
    "author": "사이로 에디터",
    "publishedAt": "2026-12-10T02:00:00.000Z",
    "updatedAt": "2026-12-16T05:30:00.000Z",
    "placeCount": 4
  }
]
```

#### 3. `GET /api/videos?section=hot&sigungu=<구>&limit=10`

트렌드(FN-096 · 097 · 098). **이 모양은 지금 이미 돈다** — 아래는 실제 응답이다. `section` `sigungu` 만 는다.

```json
[
  {
    "videoId": "KgO3Xk-Ra8k",
    "title": "그냥 부산에서 살고싶다..",
    "channelTitle": "미식이",
    "publishedAt": "2026-11-13T10:37:06Z",
    "thumbnail": "https://i.ytimg.com/vi/KgO3Xk-Ra8k/maxresdefault.jpg",
    "duration": "PT20M28S",
    "isShort": false,
    "viewCount": 532316,
    "embeddable": true,
    "placeCount": 9,
    "category": null
  }
]
```

| 필드 | 주의 |
|---|---|
| `thumbnail` | **`null` 가능** (FN-037) |
| `category` | **`null` 가능** — 아직 안 붙인 영상 |
| `duration` | **ISO 8601 문자열**(`PT20M28S`)이다. 초가 아니다. 화면에서 `0:35` 로 바꿔야 한다 |
| `isShort` | 60초 이하. **세로로 그릴지 가로로 그릴지를 이걸로 정한다** |
| `embeddable` | `false` 면 플레이어 대신 유튜브 링크를 보인다 |

#### 4. `GET /api/curations/[id]`

글 상세. `blocks` 는 FN-045 로 는다.

```json
{
  "id": "gwangalli-cafe-walk",
  "title": "광안리에서 커피만 마시고 온 하루",
  "summary": "바다 보이는 자리부터 골목 로스터리까지 네 곳",
  "coverImage": "https://…/gwangalli-1.jpg",
  "category": "cafe",
  "author": "사이로 에디터",
  "publishedAt": "2026-12-10T02:00:00.000Z",
  "updatedAt": "2026-12-16T05:30:00.000Z",
  "body": ["광안리 해변로를 따라 …", "골목으로 한 블록 들어가면 …"],
  "blocks": [
    { "type": "p", "text": "광안리 해변로를 따라 …" },
    { "type": "place", "placeId": "sdsc:MA0101…",
      "place": { "contentid": "sdsc:MA0101…", "title": "○○커피", "addr1": "부산 수영구 …", "firstImage": null } },
    { "type": "image", "url": "https://…/2.jpg", "caption": "창가 자리" }
  ],
  "places": []
}
```

**`body` 와 `blocks` 가 둘 다 온다.** 화면이 `blocks` 로 옮겨가는 동안 `body` 를 지우지 않는다. **새로 만드는 화면은 `blocks` 만 읽는다.**

`type: "place"` 블록에는 장소를 통째로 붙여 보낸다 — 블록마다 장소를 따로 부르면 글 하나에 요청이 열 번 간다.

#### 5. 오류

| 상황 | 응답 |
|---|---|
| 없는 id | `404` |
| 파라미터 형식 오류 | `400` |
| 외부 API 호출 실패 (유튜브 등) | **`500`** — 「다시 시도」 화면을 띄운다. 빈 배열 `200` 으로 주지 않는다 |

빈 결과는 **`200` 에 빈 배열**이다. 「없음」과 「못 불러옴」을 화면이 구분할 수 있어야 한다.

#### 6. 12/23 — 계약대로 돌아간다

계약을 적은 뒤 실제로 만들었다. **모양은 계약 그대로다.** 는 것과 알아 둘 것만 적는다.

| 파라미터 | 받는 값 | 틀리면 |
|---|---|---|
| `GET /api/curations?view=` | `feed`(기본) · `list` | `400` |
| `…?kind=` | `editor`(기본) · `user` | `400` |
| `GET /api/videos?section=` | `hot` · `busan-food` · `cafe` · `market` | `400` |
| `…?sigungu=` | 부산의 구 · 군 16곳 (「수영구」) | `400` |

**섹션 키는 코드에 있다** — `src/lib/videoSections.ts`. 화면 제목(`label`)도 거기 있으니 문구를 따로 적지 않아도 된다. 섹션에 영상을 넣는 규칙은 **그 업종의 장소가 두 곳 이상 나오는 영상**이다. 한 곳만 걸러 넣으면 부산 영상은 거의 다 모든 섹션에 들어간다.

12/23 실측 — `hot` 11건 · `busan-food` 10건 · `cafe` 7건 · `market` 4건. 지역은 수영구 9 · 해운대구 8 · 중구 7 · 기장군 3 · 강서구 0.

**`GET /api/curations` 는 12/23 부터 글 3건을 준다.** `scripts/migrate-curations.ts` 를 돌려 `kind: "editor"` · `updatedAt` · `blocks` 를 채웠다. `?kind=user` 는 아직 빈 배열이다 — 사용자 글은 FN-106 뒤에 생긴다. 글 상세의 `blocks` 는 지금 전부 `p` 타입이고, `image` · `place` 블록은 글을 새로 쓸 때 들어간다.

> **오류 코드 — `GET /api/videos` 만 유튜브 실패에 `500` 을 준다.** 저장소 규칙(소피가 #64 에서 정리)대로면 상류 API 실패는 `502` 다. 화면 동작은 같지만(둘 다 「다시 시도」) 규칙이 갈려 있다. **말 없이 바꾸지 않았다** — 12/24 에 한쪽으로 맞춘다.
>
> **권하는 쪽 — `502` 로 맞춘다.** 규칙을 고치는 것보다 한 곳을 맞추는 쪽이 싸고, 모니터링을 붙이면 5xx 를 「우리 잘못(500)」과 「상류 잘못(502)」로 가른다. 지금처럼 두면 유튜브가 죽은 것을 우리 장애로 센다. 화면은 `res.ok` 로 보기 때문에 숫자가 바뀌어도 「다시 시도」 그대로다.

### 트렌드 — 키워드 섹션 (FN-096)

`GET /api/videos?section=<키>`

| | |
|---|---|
| 섹션 키 | `busan-food` · `market` · … **우리가 정해 코드에 둔다.** 사용자가 만들 수 없다 |
| 하는 일 | 섹션마다 미리 정한 조건(카테고리 · 장소 업종 · 지역)으로 승인된 영상을 고른다 |
| 주의 | 유튜브 인기순이 아니다. **우리가 승인한 영상 안에서만** 고른다 (REQ-020) |

### 트렌드 — 지역으로 거르기 (FN-097)

`GET /api/videos?sigungu=<구>`

영상에 달린 장소의 `signguNm` 으로 거른다. `curated_videos.placeIds` 멀티키 인덱스를 쓴다 — FN-063 과 같은 인덱스다.

### 트렌드 — 「지금 핫한 영상」 (FN-098)

`GET /api/videos?section=hot`

| | |
|---|---|
| 하는 일 | 조회수 등으로 후보를 받아 **설명란 타임스탬프가 있는 것만** 남긴다 |
| 이미 있는 것 | `scripts/find-videos.ts`(FN-021)가 이 일을 한다. **결과를 붙이면 된다** |
| 이름 | 화면에 **「인기」라고 적지 않는다** |
| 주의 | 사람 검수를 거치지 않는 섹션이다. 타임스탬프 단서는 실측에서 거의 다 맞았지만, 틀린 장소가 섞일 수 있음을 받아들이는 것이다 |

### 글 쓰기 (FN-095 · 보류)

`POST /api/curations` — **로그인(FN-070)이 선행이다.** 로그인한 사용자 전체가 쓸 수 있고(REQ-141), `kind: "user"` 로 들어간다. 사진을 어디에 올릴지가 아직 안 정해졌다(REQ-112).

### 아직 만들지 않는 것

| | 왜 |
|---|---|
| 많이 저장된 크리에이터 · 장소 랭킹 (FN-099 · 100) | 저장이 기기 안에만 있다. **방침 개정 → 로그인 → 서버 저장**이 먼저다 |

---

## 지도 · 코스 (12/17 회의 · FN-110~116)

### 지도에서 장소를 누르면 (FN-111)

**새 엔드포인트가 필요 없다.** `GET /api/places/[id]/related`(FN-063)가 그대로 쓰인다 — 장소에서 영상과 글을 거꾸로 찾는 같은 일이다.

| | |
|---|---|
| 화면 | 지도 아래 바텀시트에 관련 영상 · 글 · 코스 담기 · 길찾기 |
| 왜 바텀시트인가 | 휴대폰 화면이 좁아 지도와 썸네일을 같이 못 띄운다. **장소 이름만 지도에 두고 누르면 아래에 보여준다** (12/17 회의) |

### 길찾기 (FN-112)

**우리가 경로를 계산하지 않는다.** 외부 지도 앱으로 넘긴다 — **API 가 아니라 링크라 비용이 0원**이다.

```
카카오  https://map.kakao.com/link/to/<이름>,<위도>,<경도>
네이버  https://map.naver.com/p/directions/-/<경도>,<위도>,<이름>/-/walk
```

12/18 에 타깃이 한국인(REQ-007)으로 정해져 **구글맵 링크를 같이 두자는 안은 내렸다.** 구글 **지도 API 로 바꾸는 것과는 애초에 다른 이야기**였다 — 그쪽은 한국 도보 길찾기가 2027년 이후이고 5,000명이면 월 $686 다.

네이버 링크 형식은 **확인하지 않았다.** 카카오 링크만 쓰면 되므로 지금 필요하지 않고, 네이버로 바꿀 때 실제로 열어 보고 적는다.

### 코스 자동 정렬 (FN-114)

처음 담을 때 **첫 장소에서 직선 거리가 가까운 순**으로 세운다. 좌표가 WGS84 라 외부 호출이 없다. **이동 시간 최적화는 하지 않는다** — 호출이 장소 수의 제곱만큼 든다.
