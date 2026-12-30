# BE-FEAT-022 · 사이로 큐레이션 — 보여질 칸

에디터가 직접 쓰는 글을 담는 모델과 조회 API. 화면에 꽂을 자리만 만든다.

---

## Metadata

| Key | Value |
|-----|-------|
| Prefix | BE |
| Type | FEAT |
| Severity | Medium |
| Layer | API / DB / Script |
| Status | In Progress |
| Screen | 홈 인기 게시글(FE-CHORE-006 의 `HeroCarousel`) |
| Depends | [BE-FEAT-021](./BE-FEAT-021_place_source_public_data.md) (`getPlacesByIds` 를 쓴다) |
| Related | [FE-CHORE-006](./FE-CHORE-006_layout_home_skeleton.md) (소피 · `heroMock.ts` 자리) |

---

## Problem

- **현재 동작** — 홈 뼈대(FE-CHORE-006)의 「인기 게시글」 캐러셀이 `heroMock.ts` 로 그려진다. 큐레이션 글을 담을 모델도, 조회할 API도 없다.
- **기대 동작** — 에디터가 쓴 글을 저장하고, 홈 히어로와 상세가 그것을 읽는다.
- **영향 범위** — 새 컬렉션 하나와 조회 API 둘. 기존 화면을 건드리지 않는다.

**12/10 결정** — 큐레이션은 **에디터(우리)가 직접 쓰는 글**이다. 영상은 남이 만든 것을 골라 오고, 큐레이션은 우리가 쓴다. 그래서 `curated_videos` 와 테이블을 따로 둔다.

---

## Scope

### 포함

- `curations` 컬렉션 · `src/lib/curations.ts`
- `GET /api/curations` (목록, `?hero=1` 로 히어로만) · `GET /api/curations/[id]` (본문 + 장소)
- `scripts/upsert-curation.ts` — JSON 파일 하나로 글을 넣거나 고친다

### 제외

- **관리 화면을 만들지 않는다.** 세 사람이 쓰는 동안은 JSON 파일이 빠르고, 글 모양이 아직 바뀐다
- 큐레이션 상세 화면 — 홈 연결과 함께 소피 레이아웃 머지 뒤
- 홈 히어로에 꽂는 작업 — FE-CHORE-006 머지 뒤
- 글 내용 — 사람이 쓴다

---

## Strategy

### Step 1 · 모델

| 필드 | 설명 |
|---|---|
| `_id` | 주소에 쓰는 글자 id — `gwangalli-cafe-walk` |
| `title` · `summary` | 제목 · 카드 한 줄 |
| `body` | **단락 배열.** 마크다운을 쓰지 않는다 — 화면마다 파서가 필요해진다 |
| `coverImage` | 히어로 · 카드 사진 |
| `placeIds` | 글에서 다룬 장소, 글에 나온 순서 |
| `category` | 홈 카테고리 바와 잇는다 |
| `author` | 「사이로 에디터」 |
| `publishedAt` | 목록 정렬 |
| `hero` | 홈 히어로에 올릴 글 |
| `active` | 내릴 때 지우지 않고 false |

### Step 2 · 조회

목록은 본문을 빼서 응답을 작게 둔다(`placeCount` 만). 상세가 본문과 장소를 준다.

**글이 하나도 없으면 빈 배열을 돌려준다.** 화면은 빈 결과를 그릴 수 있어야 한다 — 글을 쓰기 전에 먼저 붙여 두는 칸이라 비어 있는 것이 정상이다.

### Step 3 · 글 넣기

`placeIds` 를 DB 에서 확인하고, 없는 id 는 거른다. 화면에서 조용히 사라지는 것보다 넣을 때 아는 쪽이 낫다.

---

## Acceptance Criteria

- [x] 글이 없을 때 `/api/curations` 가 빈 배열과 200
- [x] `?hero=1` 이 히어로 글만 돌려준다
- [x] 없는 id 는 404, 모양이 틀린 id 는 400
- [x] `upsert-curation.ts` 가 `places` 에 없는 `placeIds` 를 걸러 내고 무엇을 뺐는지 알려 준다
- [x] 제목 · 요약 · 본문이 비면 넣지 않고 무엇을 고쳐야 하는지 알려 준다

---

## Testing Rules

- [x] `npx tsc --noEmit` · `npm run build`
- [x] `/api/curations` · `?hero=1` · `/api/curations/<없는 id>` · `/api/curations/<틀린 모양>`
- [x] `upsert-curation.ts --dry` 로 장소 검증 결과 확인

---

## Verification

```
GET /api/curations              → [] 200
GET /api/curations?hero=1       → [] 200
GET /api/curations/gwangalli-cafe-walk → 404
GET /api/curations/BAD_ID       → 400
```

```
node --env-file=.env.local --import tsx scripts/upsert-curation.ts \
  docs/_internal/curations/example-gwangalli.json --dry

(dry) gwangalli-cafe-walk — 광안리에서 커피만 마시는 하루
  단락 2개 · 장소 2곳 · 히어로 O
    O 2793181  속씨원한대구탕미포본점
    O sdsc:MA010120220811435184  고옥
    X 있을리없는id  ← places 에 없어서 뺐다
```

---

## Implementation Notes

### 2026-12-10: 칸만 만들었다

소피 메시지 — 「인기 게시글은 목업이라 큐레이션 연결 자리만 있어요」. `heroMock.ts` 가 흉내 내는 모양에 맞춰 필드를 정했다. 머지 뒤 `HeroCarousel` 의 목업을 `/api/curations?hero=1` 로 갈아끼운다.

`_id` 를 사람이 정하는 글자 id 로 둔 이유 — 주소에 그대로 쓰고, 글을 다시 넣어도 링크가 유지된다. 영숫자 · 하이픈만 받는다(경로와 `$in` 에 그대로 들어간다).

`body` 를 단락 배열로 둔 이유 — 마크다운을 쓰면 홈 카드 · 상세 · 나중의 다른 화면이 각자 파서를 들여야 한다. 단락 배열이면 어디서든 `map` 한 번이다.

**아직 정하지 않은 것** — 큐레이션 상세 화면의 주소와 모양. 홈 카드를 누르면 어디로 가는지는 소피 레이아웃과 맞춰야 한다.

### 2026-12-10: 글 한 편을 실제로 넣어 칸을 확인했다

`docs/curations/dadaepo-sunset.json` — 「다대포에서 해 지는 걸 끝까지 보는 순서」.
전망대 → 몰운대 → 생태탐방로 → 해수욕장 → 낙조분수 → 카페. 단락 7개 · 장소 6곳.

```
GET /api/curations            → 1건, placeCount 6
GET /api/curations?hero=1     → 1건
GET /api/curations/dadaepo-sunset
  단락 7개 · 장소 6곳 (글에 적은 순서 그대로)
  1. 아미산 전망대      사진X  사하구 다대낙조2길 77
  2. 몰운대(부산)      사진O  사하구 다대동
  3. 다대포생태탐방로    사진O  사하구 몰운대1길 14
  4. 다대포해수욕장     사진O  사하구 몰운대1길 14
  5. 다대포 꿈의 낙조분수 사진O  사하구 몰운대1길 14
  6. 더벤티다대포점     사진X  사하구 다대로 704-1
```

**확인된 것** — `placeIds` 순서가 응답에서 그대로 유지된다(글의 동선이 곧 장소 순서다).
TourAPI 장소와 상가정보 장소를 한 글에 섞어도 된다. 사진은 섞여 있다 —
TourAPI 4곳 중 3곳만 있고(아미산 전망대는 TourAPI 인데도 없다) 상가정보 2곳은 없다.

**글 파일을 `docs/curations/` 로 옮겼다.** 처음엔 `docs/_internal/` 에 뒀는데 그 폴더는
gitignore 된다 — 팀이 같이 고치고 리뷰해야 하는 내용이라 커밋되는 자리가 맞다.

**`coverImage` 를 null 로 뒀다.** TourAPI 사진을 쓰려면 `cpyrhtDivCd` 에 따라 출처를
표기해야 하는데(FE-FEAT-015), 지금 모델에는 출처를 담을 자리가 없다. 사진을 넣으려면
`coverImageCredit` 같은 필드를 더하거나 우리가 직접 찍은 사진을 올려야 한다.
소피 `HeroCarousel` 이 사진 없는 목업으로 이미 그려지므로 당장은 막히지 않는다.
