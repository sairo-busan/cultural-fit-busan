# FE-CHORE-005: 디자인 토큰 v3 — 12/7 피그마 화면 기준

```
토큰 v2(FE-CHORE-002 · 003) 위에 12/7 피그마 화면 값을 맞춘다 — 에린 · 소피가 같은 규칙으로 화면을 만든다
```

---

## Metadata

| Key | Value |
|-----|-------|
| Prefix | FE |
| Type | CHORE |
| Severity | Medium |
| Layer | Style |
| Status | Done |
| Screen | 홈 · 링크 추가 · 저장 (12/7 개발 범위) |
| Branch | `chore/design-tokens-v3` (`origin/main` 기준) |
| Figma | [SAIRO Design System v3](https://www.figma.com/design/Y3owAGtHHkdQtd28EfaOTh) |
| Related | [FE-CHORE-001](https://github.com/sairo-busan/cultural-fit-busan/blob/main/docs/tickets/W1/FE-CHORE-001_design_system_v1.md) (DS v1) · [FE-CHORE-002](https://github.com/sairo-busan/cultural-fit-busan/blob/main/docs/tickets/W1/FE-CHORE-002_design_tokens_v2.md) (토큰 v2) · [FE-CHORE-003](https://github.com/sairo-busan/cultural-fit-busan/blob/main/docs/tickets/W1/FE-CHORE-003_brand_color_tokens.md) (브랜드 색) |

---

## Problem

- **색**: 피그마 화면은 v2 토큰 값을 쓰지만, 토큰 밖 색 4개(#9EA3AB · #C4C6CA · #A06A48 · #F6EFE6)가 있고 그중 3곳이 WCAG AA 대비 미달이다
- **글자**: 코드는 Pretendard 6단(12 · 14 · 17 · 19 · 24 · 30), 피그마는 Noto Sans KR 12종(10~22 · 40)이다. 겹치는 크기가 12 · 14뿐이다
- **모서리**: 토큰이 없다. 피그마는 알약 · 3 · 4 · 8 · 9 · 10 · 12 · 16 · 20이 섞여 있다
- **컴포넌트**: 같은 역할의 칩이 높이 26 · 28 · 30 · 33으로 나뉘고, 주 버튼 표본 3개가 모서리 · 글자가 모두 다르다

---

## Context

### 값의 출처

- 버전: v1([FE-CHORE-001](https://github.com/sairo-busan/cultural-fit-busan/blob/main/docs/tickets/W1/FE-CHORE-001_design_system_v1.md), 9/3)은 피그마 DS v1 기준이며 코드에 전면 적용되지 않았다. 지금 코드는 v2([FE-CHORE-002](https://github.com/sairo-busan/cultural-fit-busan/blob/main/docs/tickets/W1/FE-CHORE-002_design_tokens_v2.md), 9/13) + 브랜드 색 보완([FE-CHORE-003](https://github.com/sairo-busan/cultural-fit-busan/blob/main/docs/tickets/W1/FE-CHORE-003_brand_color_tokens.md), 9/17)이고, v3는 그 위에 12/7 피그마 값을 맞춘다

| 우선 | 출처 | 쓰는 범위 |
|---|---|---|
| 1 | 피그마 「소피 작업 (12.01)」 섹션 화면 12개 실측 (`336:7655`) | 모든 값 |
| 2 | 피그마 「유나 수정본 (12.07)」 캡처 3장 (`431:2`) | 1에 없는 요소. 이미지라 크기는 눈으로 맞춤 |
| 3 | 토큰 v2 (`globals.css`) | 1 · 2에 없는 상태(눌림 · 포커스) |

### 레퍼런스

피그마 값을 정하는 근거로, 색만이 아니라 단계 구성 · 변형 · 글자 · 크기 · 여백 · 모서리 · 아이콘 유무를 같이 본다. 피그마 값이 레퍼런스 공통과 다르면 그 차이를 결정 표에 적는다.

| 레퍼런스 | 본 곳 |
|---|---|
| 당근 SEED | [Badge](https://seed-design.io/react/components/badge) · 칩 · 버튼 · 선 색 [원본 yaml](https://github.com/daangn/seed-design/tree/dev/packages/rootage) |
| 원티드 Montage | [Content badge](https://montage.wanted.co.kr/docs/components/contents/content-badge/design) · [시맨틱 색](https://montage.wanted.co.kr/docs/foundations/base-material/colors/semantic) · [Typography](https://montage.wanted.co.kr/docs/foundations/base-material/typography) · 칩 · 버튼 · 하단 메뉴 · 탭 [원본 style.ts](https://github.com/wanteddev/montage-web/tree/main/packages/core/src/components) |
| Radix Themes | [Badge](https://www.radix-ui.com/themes/docs/components/badge) |
| Vercel Geist | [Badge](https://vercel.com/geist/badge) |
| 런핏 | 피그마 `C2tWlEKZK9IebEHXmOv47m` 「목업 v1.3.」 컬러/폰트 · Chip/badge/Tag 섹션 |
| 토스 TDS Mobile | [Badge](https://tossmini-docs.toss.im/tds-mobile/components/badge/) |
| 쏘카 FRAME 2.0 | [Tag](https://socarframe.socar.kr/development/components/Tag) |

[디자인 시스템 모아보기](https://brunch.co.kr/@onbeak/7) 글의 나머지 링크는 아래 이유로 배지 비교에서 뺀다.

| 레퍼런스 | 이유 |
|---|---|
| LINE · Material 3 · 쏘카 Badge | 배지가 알림 표시(N · 점 · 숫자)용이라 정보 라벨과 역할이 다르다 |
| Brainly PENCIL [Label](https://design.brainly.com/8adfd5f36/p/75770e-label) | 변형(solid · light · transparent)과 크기 2단만 글로 있고 값은 그림에만 있다 |
| Apple HIG · Spotify · Design Systems For Figma | 배지 페이지가 없거나 링크가 열리지 않는다 |

- 값은 가장 많이 쓰는 값으로 정하고, 가까운 값은 그쪽으로 합친다
- 대비 기준: [WCAG 2.2 · 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) 글자 4.5:1(큰 글자 3:1) · [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) 글자 외 3:1. 반올림하지 않는다
- 터치: [Android 접근성 가이드](https://developer.android.com/guide/topics/ui/accessibility/apps) 48×48dp. 보이는 크기는 작아도 되고 여백이 터치 영역에 포함된다
- 간격: [Android Grids and units](https://developer.android.com/design/ui/mobile/guides/layout-and-content/grids-and-units) 레이아웃 8dp · 작은 요소 4dp

---

## 결정

### Step 1 — 색

v2 토큰을 그대로 쓴다. 피그마의 토큰 밖 색만 아래처럼 정리한다.

| 피그마 값 | 쓰인 곳 | 대비 | 결정 |
|---|---|---|---|
| #9EA3AB | 「오늘 11:00 기준」· 순위 숫자 · 「준비 중」 | 2.54 | 정보 글자는 `sub`(#6B7078, 4.98)로. 「준비 중」 도시처럼 누를 수 없는 항목만 예외 |
| #C4C6CA | 칩 안 개수 「12」 | 1.71 | `sub`로 |
| #6B7078 on #F2F3F5 | 카드 면 위 보조 글자 | 4.49 | 면 위에서는 `sub-on-surface`(#3A3E45, 9.68). v2에 이미 있는 규칙 |
| #A06A48 on #F6EFE6 | 「💡 이용법」 배지 (11 Bold) | 3.96 | 새 색을 두지 않고 기존 토큰으로: 면 `surface`(#F2F3F5) · 글자 `sub-on-surface`(#3A3E45), 9.68 |

대안 (클레이 계열을 남길 때)

| 안 | 글자 | 면 | 대비 |
|---|---|---|---|
| A. 클레이를 한 단 어둡게 | #8A5A3C | #F6EFE6 | 5.10 |
| B. 기존 `caution` 재사용 | #8A6320 | #F6EFE6 | 4.74 |

- 배지의 💡는 빼고 글자만 둔다
- 레퍼런스 배지도 별도 색 없이 기존 중립색의 옅은 단계를 쓴다. SEED 옅은 중립 배지(#F3F4F5 / #555D6D)가 같은 구성이다
- 칩 테두리 #D8D9DC(1.41)는 칩 안 글자로 칩을 알아볼 수 있어 1.4.11 대상이 아니다. 고른 칩은 잉크 채움이라 상태 구분도 충분하다

유나 수정본(B-r 비 오는 날 · 「비 와도 갈 수 있는 곳」 섹션)에만 있는 색 — 새 색 토큰을 두지 않는다

| 쓰인 곳 | 피그마 | 결정 | 근거 |
|---|---|---|---|
| 「지금 부산 비 · 오후 6시까지」 칩 | 파랑 계열 | 상자 없이 선 아이콘 + 글자 `sub-on-surface`(흰 바탕 10.74). 모양은 Step 4 상황 안내 | 이용법 배지와 같은 처리. 레퍼런스도 정보 배지는 중립색 옅은 단계를 쓴다 |
| 「● 영업 중」 점 | 초록 계열 | 점을 빼고 「영업 중」을 `sub`로. 색은 예외 상태(마감 임박 `caution` · 영업 종료 `danger`)에만 | 영업 중은 평소 상태라 강조하지 않는다. 있는 두 색으로 예외만 드러낸다 |

### Step 2 — 글자

(확정 · 유나 설명 대기)

- 서체: Pretendard. 코드 v2가 이미 로컬 파일로 쓰고, Montage · 런핏도 Pretendard 계열이다. 피그마(Noto Sans KR)는 Pretendard로 바꾼다 — 유나 요청
- 굵기: Pretendard Medium(500) 파일을 추가해 400 · 500 · 600 · 700을 로드한다. v3는 400 · 500 · 700만 쓰고, 600은 기존 화면이 v3로 옮겨질 때까지 남긴다
  - Medium(500) 파일을 로드해 `font-medium` 14곳(9개 파일)이 Regular 대신 Medium으로 그려진다
  - 600 대신 SemiBold로 그리는 안은 보조 정보까지 굵어져 위계가 무너진다 (Codex 검토 의견도 같음)

피그마 화면 13개(시나리오 설명 라벨 제외)의 크기 13종을 8단 + 예외 1로 줄인다. 남기는 크기는 모두 SEED · Montage에 단계로 있는 크기이고, 행간은 두 곳 값을 단계마다 px로 고정한다.

| 단계 (임시 이름) | 크기/행간 | 굵기 | 쓰는 곳 | 피그마 쓰임 |
|---|---|---|---|---|
| title-1 | 28/38 | Bold | 화면 제목 (사이로톡 · 검색) | 28 · 2곳 |
| title-2 | 22/30 | Bold | 큐레이션 카드 제목 | 22 · 20곳 |
| title-3 | 20/28 | Bold | 섹션 제목 · 헤더 · 팝업 제목 | 20 · 46곳, 19 · 20곳, 18 · 3곳 |
| body | 16/24 | Regular · Medium · Bold | 사이로톡 글 · 상단 탭 · 목록 장소명 · 버튼 | 16 · 88곳, 15 · 17곳 |
| label | 14/20 | Medium · Bold | 카드 장소명 | 14 · 157곳 |
| label-sm | 13/18 | Regular · Medium | 카드 설명 · 날씨 | 13 · 126곳 |
| caption | 12/16 | Regular · Medium | 보조 정보 · 카테고리 · 기준 시각 | 12 · 409곳 |
| caption-sm | 11/15 | Medium · Bold | 작성자 · 배지 · 페이지 표시 | 11 · 71곳, 10 · 120곳 |
| 예외 | 40 | Bold | 썸네일 위 순위 숫자 | 40 · 3곳 |

- 10 → 11: 레퍼런스 4곳 모두 가장 작은 단계가 11이다
- 19 · 18 → 20: 제목급에서 1px 차이나 홀수 크기를 둔 레퍼런스가 없다 (19는 토스 보조 단계에만 있다)
- 15 → 16: 피그마에 본문 단계가 없어 15 · 16이 갈려 있다. 16은 SEED · Montage · 런핏 본문과 같다
- 16의 행간은 SEED 기본(16/22) 대신 글 본문용 16/24를 쓴다. 사이로톡 글처럼 여러 줄을 읽는 곳이 있다
- 굵기는 피그마에 쓰인 Regular · Medium · Bold 세 가지만 두고, 단계마다 실제로 쓰인 굵기만 허용한다

v2와의 관계 — v3 단계는 새 이름으로 v2 옆에 추가하고 v2 값은 바꾸지 않는다. v2를 고치면 기존 화면이 함께 바뀌는데, 기존 화면 교체는 이번 범위 밖이다

| v2 | 크기/행간 | 가장 가까운 v3 |
|---|---|---|
| `t-disp` | 30 / 1.3 | title-1 28/38 |
| `t-head` | 24 / 1.45 | 없음 (S02 유형명 2곳) |
| `t-title` | 19 / 1.5 | title-3 20/28 |
| `t-body` | 17 / 1.65 | body 16/24 |
| `t-sm` | 14 / 1.6 | label 14/20 |
| `t-cap` | 12 / 1.5 | caption 12/16 |

레퍼런스 글자 단계

| | 작은 크기 (11~14) | 본문 | 제목 | 행간 |
|---|---|---|---|---|
| [SEED](https://seed-design.io/react/components/badge) (CSS 변수) | 11 · 12 · 13 · 14 | 16 (글 본문 16/24) | 18 · 20 · 22 · 24 · 26 · 28 · 32 · 40 · 48 | 단계마다 px |
| [Montage](https://montage.wanted.co.kr/docs/foundations/base-material/typography) | 11 · 12 · 13 · 14 | 15 · 16 (읽기용 행간 따로) | 17 · 18 · 20 · 22 · 24 · 28 · 32 · 36 · 40 · 56 | 단계마다 px |
| [토스](https://tossmini-docs.toss.im/tds-mobile/foundation/typography/) | 13 (보조 11 · 12 · 14) | 17 · 15 | 20 · 22 · 26 · 30 (보조 1px 단위) | 단계마다 px |
| 런핏 | 12 · 14 | 16 · 18 | 20 · 24 · 32 | 단계마다 px |

- 헤더 「SAIRO」는 로고(워드마크)로 보고 글자 단계에서 뺀다. 「둘러보기」 같은 헤더 제목은 title-3(20)을 쓴다
- 버튼 글자는 body 16 Medium. 피그마 「시작하기」가 15 Medium이고, 16은 SEED · Montage · 런핏 본문 크기다
- 사진 위 배지는 11. 홈 화면 비교에서 흰 배지 안에 여유 있게 들어간다

### Step 3 — 모서리 · 간격

(확정 · 유나 설명 대기)

모서리 6단 — 모두 SEED에 있는 값이다

| 토큰 (임시 이름) | 값 | 쓰는 곳 | 피그마 쓰임 |
|---|---|---|---|
| r-sm | 4 | 배지 (Step 4에서 둥근 사각형으로 정할 때) | 4 · 6곳 |
| r-md | 8 | 사진 · 썸네일 | 8 · 136곳 |
| r-lg | 12 | 버튼 · 입력창 · 큰 썸네일 · 히어로 | 12 · 12곳, 10 · 14곳 |
| r-xl | 16 | 아이콘 타일 · 코스 카드 | 16 · 57곳 |
| r-2xl | 20 | 큐레이션 카드 · 바텀시트 위쪽 | 20 · 12곳, 시트 위쪽 16 · 20 |
| r-full | 9999 | 칩 · 드롭다운 | 알약형 280곳 |

간격 — v2 7단(4 · 8 · 12 · 16 · 24 · 32 · 48)은 그대로 두고 2를 추가한다. 20은 기존 `--gutter`를 단계로 쓴다

| 토큰 | 값 | 쓰는 곳 | 피그마에서 옮겨 오는 값 |
|---|---|---|---|
| 신규 | 2 | 배지 · 칩 안쪽, 아이콘과 글자 사이 | 3 |
| `s1` | 4 | 글자 줄 사이 · 작은 묶음 | 5 |
| `s2` | 8 | 칩 사이 · 칩 안쪽 · 아이콘 묶음 | 6 · 7 · 9 |
| `s3` | 12 | 목록 행 · 카드 안쪽 | 10 일부 · 11 |
| `s4` | 16 | 카드 사이 · 큐레이션 카드 | 14 · 15 |
| `gutter` | 20 | 화면 좌우 여백 · 상단 탭 사이 | 18 |
| `s5` | 24 | 섹션 안 큰 묶음 | |
| `s6` | 32 | 섹션 사이 | 28 · 36 |
| `s7` | 48 | 화면 아래 여백 | |

- 간격은 4의 배수가 기본이다 ([Montage Grid](https://montage.wanted.co.kr/docs/foundations/base-material/grid) 권장 · Android 4dp/8dp). 2는 Montage의 2px 보정 규칙처럼 작은 요소 안에서만 쓴다
- 10은 간격 88곳 · 여백 56곳으로 많이 쓰였지만 4의 배수가 아니라 자리마다 8 또는 12로 옮긴다
- 칩은 높이 32 · 좌우 12다(Step 4). 피그마의 30 높이 칩은 이미 있는 32 높이 칩(19곳)에 맞춘다
- 배지 좌우 6은 4의 배수가 아닌 컴포넌트 예외다(Step 4, SEED 배지와 같음)
- 화면 좌우 여백은 20 (피그마 · v2 `--gutter` 같음)
- 측정은 오토레이아웃 프레임 1,071개 기준이다. 오토레이아웃이 아닌 프레임 557개는 간격을 잴 수 없어 빠졌다
- 레퍼런스: SEED(CSS 변수 — 모서리 2~24 · full, 간격 2px 단위), Montage(Grid 문서), 런핏 코드(모서리 8 · 12 · 20 · full). 토스는 공개 문서에 모서리 · 간격 단계가 없다

- 기준 화면 폭: 피그마 프레임은 392를 유지한다(화면 13개가 모두 392). Montage의 Android 대표 폭 360에서 깨지지 않는지를 확인 기준으로 둔다

### Step 4 — 컴포넌트 규칙 (문서만)

(확정 · 유나 설명 대기)

| 컴포넌트 | 피그마 지금 | v3 | 레퍼런스 |
|---|---|---|---|
| 칩 (누를 수 있음) | 30 · 13 Regular · 알약형 | 32 · label-sm 13/18 Medium · 좌우 12 · 알약형 · 칩 사이 · 줄 사이 8. 기본 흰 면 + `line` 테두리, 고르면 잉크 채움 · 흰 글자 | SEED 32 · 36 · 40, 14 Medium, 알약형 · Montage 24~40, 11~14 Medium, 모서리 8~12 |
| 배지 (못 누름) | 17 · 11 Bold · 알약형, 사진 위 16 · 10 Bold | 기본 20 · caption-sm 11/15 Medium · 좌우 6 · `r-sm` 4. 큰 배지 24 · caption 12/16 Medium · 좌우 8 · 아이콘 12. 면 `surface` · 글자 `sub-on-surface`, 사진 위는 흰 면 · 잉크 글자 · 카드당 2개까지 | 아래 배지 표 |
| 상황 안내 (비 등) | 파랑 칩 | 상자 없이 선 아이콘 16 + label 14/20 Medium · `sub-on-surface` | — |
| 버튼 | 48 r8 15 Medium · 52 r8 15 Bold · 46 r12 14 Medium | 한 크기: 48 · `r-lg` 12 · body 16/24 Medium. 주 버튼 잉크 채움 · 흰 글자, 보조 버튼 흰 면 · `sub` 테두리, 글자 버튼 테두리 · 면 없음 · `sub` 글자 · 눌리면 `surface` (이탈 · 미루기 · 취소) | Montage large 48 · 모서리 14 · 15 Bold · SEED large 52 · 모서리 12 · Bold |
| 하단 메뉴 | 58 · 아이콘 18 · 12 Bold / Regular · 5칸 | 5칸: 홈 · 지도 · 링크 추가 · 저장 · 내 정보. 56 (시스템 내비게이션 영역 제외) · 아이콘 24 · 아이콘과 라벨 사이 2 · caption 12/16 Medium · 위 `hair` 선. 지금 화면은 아이콘을 잉크로 채움, 나머지는 `sub` 선 1.7. 가운데 링크 추가는 잉크 원 32 + 흰 + 아이콘 20 · 글자 없음(`aria-label` 「링크 추가」) · 선택 상태 없음 · 누르는 영역은 칸 전체 | Montage 56 · 아이콘 24 · 라벨 11 Medium, 상태는 색으로만 |
| 상단 탭 | 47 · 16 Medium · 색으로만 구분 | 48 · body 16 Medium · 좌우 20 · 탭 사이 20. 지금 탭은 잉크 글자 + 아래 잉크 선 2, 나머지 `sub` | Montage 탭 같은 굵기 · 아래 선 2 |
| 카테고리 바 | 타일 56 · 모서리 16 · 아이콘 28 · 12 Medium · 사이 8 | 그대로. 타일과 글자가 누르는 영역 하나 | — |
| 카드 | 큐레이션 카드 모서리 20 · 사진 8 | 그대로 (`r-2xl` · `r-md`) | — |

- 배지는 둥근 사각형이다. 레퍼런스 다수(SEED · Radix · Montage · 쏘카 · 런핏)가 둥근 사각형이고, 이 앱에서는 알약형 칩과 모양으로 구분된다. 알약형이 누를 수 있다는 뜻인 보편 규칙은 없다. 대안: 알약형 Bold(토스)
- 버튼 글자는 Medium(Step 2). 대안: Bold(SEED · Montage)
- 테두리는 역할로 나눈다. 보조 버튼은 홀로 놓이는 동작이라 테두리가 누를 수 있다는 단서다 → `sub`(4.98, 1.4.11 충족). 칩은 고르지 않아도 글자와 배치(여러 개가 한 줄로 놓인 묶음)로 칩인 줄 알 수 있고, 고르면 잉크로 채워진다 → `line`(1.41). SEED는 칩 · 아웃라인 버튼 모두 옅은 선(`stroke.neutral-weak`, 흰 바탕 #DCDEE3 · 1.35)이다
- 꼭 필요한 경계(누를 수 있다는 단서 · 상태 표시)는 `sub`를 쓴다. 새 경계 색은 그 색만 맡는 역할이 생길 때 흰 바탕 · `surface` 둘 다 3:1을 확인하고 피그마와 코드에 함께 넣는다
- 칩은 보이는 높이 32에 칩 사이 8을 두어 [WCAG 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) 24를 넘는다
- 비 안내는 그날 갈 곳을 바꾸는 정보라 배지(12)보다 큰 14 줄글로 둔다
- 하단 메뉴 · 상단 탭은 상태에 따라 굵기를 바꾸지 않는다. 굵기가 바뀌면 글자 폭이 흔들린다
- 하단 메뉴 지금 화면은 아이콘을 채워 색과 모양 둘 다로 구분한다. 선 굵기(2.2 / 1.7)만으로는 차이가 작다. 채운 모양은 lucide에 없어 아이콘마다 그린다. 대안: 선 굵기만(12/7 피그마)
- 다국어 긴 문구 · 글자 200% 확대 · 눌림 · 포커스 · 비활성 상태는 `DESIGN.md`와 Verification에서 다룬다

배지 레퍼런스

| | 높이 | 글자 | 굵기 | 좌우 여백 | 모서리 |
|---|---|---|---|---|---|
| 피그마 | 17 | 11/13 | Bold | 8 | 알약형 |
| SEED | 20 · 24 | 11/15 · 12/16 | 옅은 Medium, 진한 Bold | 6 · 8 | 4 · 6 |
| Radix | 20 · 24 · 28 | 12/16 · 12/16 · 14/20 | Medium | 6 · 8 · 10 | 3 · 4 |
| Geist | 24 | 12/24 | Medium | 12 | 알약형 |
| Montage | 20 · 24 · 28 | (문서 그림에만 있음) | Medium으로 보임 | (확인 못 함) | 둥근 사각형 |
| 런핏 | 20 · 24 · 28 | 10 · 12 · 14 | Medium | 4~8 | 4 · 6 · 8 |
| 토스 | 21 · 24 · 26 · 29 | 10/15 · 12/18 · 13 · 14 | 10은 SemiBold, 나머지 Bold (옅은 · 진한 같음) | 7 · 8 | 알약형 |
| 쏘카 Tag | 24~28 | 10/16 · 12/18 · 13/20 | Regular (12만 Medium), 굵게 옵션은 SemiBold | 8 | 6 |
| **v3** | 20 · 24 | 11/15 · 12/16 | Medium | 6 · 8 | 4 |

### Step 5 — Feedback · Loading · Presentation (문서만)

(확정 · 유나 설명 대기)

분류는 [Montage](https://github.com/wanteddev/montage-web/tree/main/packages/core/src/components)를 따른다. Feedback은 결과 · 상태를 알리고, Loading은 기다림을 보여주고, Presentation은 화면 위에 띄운다.

| 컴포넌트 | 코드 지금 | 12/7 피그마 | v3 | 레퍼런스 |
|---|---|---|---|---|
| 토스트 | 잉크 92% · 흐림 · 모서리 12 · 본문 · 3초 · 하단 68 | 없음 | 잉크 면 · `r-lg` 12 · 최소 높이 48 · 좌우 16 · `text-label` Medium 흰 글자 · 동작 버튼 Bold · 하단 메뉴 위 8 (56 + 시스템 영역 + 8) · 한 번에 하나 | SEED snackbar 회색 900 · 모서리 8 · 44 · 14 · Montage 모서리 12 · 11/16 |
| 확인 대화상자 | 모서리 16 · 안쪽 24 · 버튼 48 세로 | 진단 팝업 328 · 모서리 16 · 제목 22 · 버튼 모서리 8 · 「나중에 할게요」 10 | 폭 화면 − 40 (최대 352) · `r-2xl` 20 · 안쪽 24 · `title-3` Bold · 설명 `text-body` `sub` · 버튼 세로, 사이 8, 주 동작 위 · 취소 아래. 진단 팝업도 이 컴포넌트, 「나중에 할게요」 · 취소는 글자 버튼 | SEED alert-dialog 모서리 20 · 272 · 20/27 · Montage 모서리 12 · 320~400 |
| 빈 화면 · 오류 | `EmptyState` 가운데 정렬 · 제목 · 설명 · 버튼 | 없음 | 가운데 정렬 · 위아래 48 · `title-3` Bold · 설명 `text-body` `sub` · 버튼은 동작이 있을 때만 (글자 폭) | Montage fallback-view 335 · headline1 Bold |
| 안내 상자 | `role="alert"` 1곳 | 없음 | `surface` 면 · `r-lg` 12 · 안쪽 12 · 아이콘 16 + `text-label` Medium `sub-on-surface`. 오류는 글자 `danger`(5.92) + 원인 · 다음 행동 | SEED callout 모서리 10 · 14 · Montage section-message 모서리 12 · 12 |
| 스켈레톤 | 흰 바탕 `surface` · 틴트 카드 안 `primary` 10% · pulse | 없음 | 그대로. 크기 · 모서리는 채워질 요소와 같게 | SEED 회색 200 · 1.5초 · Montage pulse 2초 |
| 스피너 | 실험 화면 1곳 | 없음 | 24 · 선 3 하나 · 트랙 `hair` · 도는 선 `ink` · 진행 글자와 함께 | SEED 24/3 · 40/5 · Montage 선 3 |
| 딤 | 잉크 40% | 검정 35% | 새 색 `dim` = 잉크 40% | SEED 검정 45% |
| 바텀시트 | 실험 화면 `MenuSheet` | 위쪽 모서리 20 · 제목 18 · 설명 12 | 위쪽 `r-2xl` 20 · 위 24 · 좌우 20 · 제목 `title-3` Bold · 설명 `text-label` Medium `sub` (필요한 시트만) · 최대 높이 화면 90% · 시스템 영역 여백은 한 번만 · 닫기 버튼 | SEED 위쪽 모서리 24 · 22/30 · 90% |
| 상단 패널 | 없음 | 지역 선택 · 아래쪽 모서리 16 · 제목 18 · 뒤에 딤 | 아래쪽 `r-xl` 16 · 좌우 20 · `title-3` Bold · 모달로 다룬다 | — |

- 토스트는 잉크 92% · 흐림 대신 불투명 잉크다. 뒤 화면이 비치지 않아 흰 글자 대비가 18.61로 늘 같다
- 토스트 3초 자동 닫힘은 같은 동작을 다른 곳에서도 할 수 있을 때만 쓴다 (저장 → 카드 저장 버튼). 아니면 닫기 전까지 둔다 ([WCAG 2.2.1](https://www.w3.org/WAI/WCAG22/Understanding/timing-adjustable.html)). 동작이 남은 토스트는 새 토스트로 덮지 않는다
- 토스트 · 안내 상자 글자는 `label` 단계라 Medium (Step 2 굵기 규칙)
- 진단 팝업과 확인 대화상자는 「제목 · 설명 · 버튼」 구조가 같아 하나로 둔다
- 로딩은 작업 형태로 나눈다. 목록 · 카드 · 상세를 처음 불러올 때는 스켈레톤, 저장처럼 누른 뒤 기다릴 때는 스피너 + 「저장하고 있어요」. 스피너 40은 두지 않는다
- 딤은 화면 뒤를 막는 역할만 맡는 색이라 새로 둔다. 35~45%(피그마 · SEED) 사이인 코드 값을 쓴다. 대비 기준 대상이 아니다
- 상단 패널은 뒤에 딤이 있어 모달로 다룬다
- 포커스 · 시간 · 알림 · 뒤로 가기 규칙은 `DESIGN.md` 상태 절에 둔다
- 대안: 토스트 잉크 92% · 흐림(코드 지금), 스피너 24 · 40 두 크기(SEED)

코드 후속 (이번 범위 밖)

- 토스트 위치 68 → 64 + 시스템 영역, 불투명 면, Medium 글자
- `ConfirmDialog` 취소는 글자 버튼 그대로, 되돌리기 어려운 동작은 처음 포커스를 취소에
- `EmptyState` 동작이 없으면 버튼을 그리지 않기
- 안드로이드 뒤로 버튼이 열린 대화상자 · 시트를 먼저 닫지 않고 이전 화면으로 간다 (`MainActivity.java`) — 별도 버그 티켓

### 유나에게 설명할 것

피그마와 달라지는 곳. 피그마 수정이 필요한 항목은 「피그마」 칸에 표시한다

| 항목 | 피그마 지금 | v3 | 피그마 |
|---|---|---|---|
| 서체 | Noto Sans KR | Pretendard | 수정 |
| 글자 크기 | 13종 | 8단 + 예외 1 (19 · 18 → 20, 15 → 16, 10 → 11) | 수정 |
| 헤더 「SAIRO」 | 19 글자 | 로고로 분리 | 수정 |
| 이용법 배지 | 클레이 글자 · 💡 | `surface` · `sub-on-surface`, 아이콘 없음 | 수정 |
| 비 오는 날 칩 | 파랑 칩 | 상자 없이 선 아이콘 + 14 줄글 `sub-on-surface` | 수정 |
| 영업 중 | 초록 점 | 점 없이 `sub` 글자 | 수정 |
| 보조 글자 #9EA3AB · #C4C6CA | 대비 미달 | `sub`. 누를 수 없는 「준비 중」 항목만 #9EA3AB 유지 | 수정 |
| 모서리 | 9종 | 6단 (10 → 12, 시트 위쪽 → 20) | 수정 |
| 간격 | 2 ~ 36 여러 값 | 4의 배수 + 2 · 20 | 수정 |
| 화면 폭 | 392 | 392 유지, 360 확인 | 그대로 |
| 칩 | 30 · 13 Regular | 32 · 13 Medium | 수정 |
| 배지 | 알약형 · Bold · 16 / 17 | 둥근 사각형 4 · Medium · 20 / 24 | 수정 |
| 버튼 | 3종 (48 · 52 · 46) | 48 · 모서리 12 · 16 Medium 하나, 보조 버튼 `sub` 테두리, 이탈 · 미루기 · 취소는 글자 버튼 | 수정 |
| 하단 메뉴 | 58 · 아이콘 18 · 홈만 Bold | 56 · 아이콘 24 · 굵기 같게 · 지금 화면 아이콘 채움 | 수정 |
| 상단 탭 | 47 · 색으로만 구분 | 48 · 지금 탭 아래 선 2 | 수정 |
| 진단 팝업 | 모서리 16 · 제목 22 · 버튼 모서리 8 · 「나중에 할게요」 10 | 확인 대화상자로: 모서리 20 · 제목 20 · v3 버튼 · 「나중에 할게요」는 글자 버튼 | 수정 |
| 구 · 군 시트 · 지역 패널 | 제목 18 · 설명 12 | 제목 20. 시트는 설명 14 · 닫기 버튼 | 수정 |
| 딤 | 검정 35% | 잉크 40% (`dim`) | 수정 |
| 토스트 · 빈 화면 · 안내 상자 · 로딩 | 없음 | Step 5 규칙. 피그마 Feedback · Loading 페이지 | 추가 |

---

## Scope

### 포함

1. `src/app/globals.css` — 토큰 v3 (색 정리 · 글자 단계 · 모서리)
2. `docs/design/DESIGN.md` — 위 결정과 컴포넌트 규칙. 에린 · 유나 · AI가 같이 읽는 문서
3. `DESIGN.md` 문구 절 — [토스 UX 라이팅 원칙](https://github.com/toss/apps-in-toss-harness/blob/main/packages/agent-plugin/shared/skills/ux-writing/SKILL.md)(BSD-3) 요약. SAIRO 예외: 고유명사 원어 병기는 언어 섞기에서 뺀다 · 영문 문구에도 같은 원칙
4. 피그마 [SAIRO Design System v3](https://www.figma.com/design/Y3owAGtHHkdQtd28EfaOTh) — 변수 · 글자 스타일 · Foundation · Component(Step 4 · 5) · 문구
5. `src/app/[locale]/layout.tsx` · `src/app/fonts/Pretendard-Medium.subset.woff2` — Medium(500) 로드

### 제외

- 기존 화면 치환 — 12/7 개발 범위 화면은 처음부터 v3 토큰으로 만든다

---

## Verification

| 항목 | 결과 |
|---|---|
| 대비 재계산 (WCAG 공식) | 글자 8쌍(4.5) · 글자 외 3쌍(3) 기준 충족. ink 18.61 · sub 4.98 · sub-on-surface 흰 10.74 / surface 9.68 · danger 6.57 · caution 5.40 · 보조 버튼 `sub` 테두리 4.98. `sub` on `surface` 4.49는 쓰지 않는다. `globals.css`의 caution 주석(5.6)은 실제 5.40 |
| `tsc --noEmit` · `npm run build` | 통과 |
| 유나 확인 | (대기) |
