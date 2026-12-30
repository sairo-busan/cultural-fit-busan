# Cultural Fit Busan (SAIRO)

**한국인 대상** 부산 여행 앱. SNS 영상과 링크로 저장한 장소를 지도 · 코스로 잇는다.
Capacitor + Play Store (Android) · 웹은 Vercel

> **2026 관광데이터 활용 공모전 출품작이었다** (마감 9/21 · 1차 심사 10월). 12/18 부터 **심사 기준을 기획 근거로 쓰지 않는다**(REQ-008) — 재출품하게 되면 언어와 마이너한 부분만 맞춘다. 다만 **관광공사 OpenAPI 호출을 0으로 만들지는 않는다.** 호출 기록이 활용 증빙이고 소급이 안 된다.

> 요구사항 · 기능 · API · DB 정본은 `docs/산출물/` 과 저장소 밖 `기획 재정의/요구사항_정의서.md` 에 있다. **기능을 만들기 전에 거기부터 본다.**

## 아키텍처 원칙

- **로그인 도입 예정** — 지금은 저장 · 좋아요가 기기 안(localStorage)에만 있다. 개인정보처리방침 개정 · Play 「데이터 안전」 재신고 · 위치기반서비스 신고(FN-071~073)가 끝나야 서버에 저장한다
- **MongoDB** — 로우데이터 배치 적재 + 사용자 이벤트는 실시간 호출 (하이브리드)
- **포그라운드만** — 백그라운드 위치·FCM 사용 안 함 (Play Store 심사 리스크 제거)
- **지도는 카카오 또는 네이버** — 구글맵은 쓰지 않는다 (REQ-0711). 길찾기는 외부 지도 링크로 넘겨 비용을 0으로 둔다
- **한국어가 기본** — 영어는 후순위다. 다만 `next-intl` 틀은 걷어내지 않는다 (REQ-005)

## 기술스택

| 영역 | 기술 | 비고 |
|---|---|---|
| 프론트엔드 | Next.js 16 (App Router) | React 19 · TypeScript |
| 스타일링 | Tailwind CSS 4 | 모바일 퍼스트 |
| 상태 관리 | **localStorage 훅** (`src/hooks/`) | Zustand · React Query **미설치** |
| DB | MongoDB | 로우데이터 배치 적재 · 에린 설계 |
| 스토리지 | **Vercel Blob** (`@vercel/blob`) | 설치돼 있음. Cloudflare R2 는 검토만 하고 안 씀 |
| 지도 | Kakao Maps SDK | `src/lib/kakaoLocal.ts` 에서 script 주입 (npm 패키지 아님) |
| 외부 API | TourAPI 4.0 (6종) | 배치 + 실시간 하이브리드 · API 키 확보 완료 |
| i18n | next-intl | KO 기본 · EN 후순위 (틀은 유지) |
| 앱 빌드 | Capacitor | WebView 래핑 · Android Only |
| 배포 | Vercel + Play Store | 웹: Vercel · 앱: Play Store 내부 테스트 |
| 모니터링 | — | Vercel Analytics **미설치** |

## 핵심 차별점

**SNS 영상에서 장소를 꺼내 지도와 코스로 잇는다.** 영상을 저장해 두고 다시 찾기 · 위치 · 동선 확인이 불편한 사람이 주 사용자다 (REQ-002).

| | 트리플 | SAIRO |
|---|---|---|
| 출발점 | 앱 안의 장소 목록 | **내가 저장한 SNS 영상 · 링크** |
| 장소를 찾는 법 | 검색 · 인기순 | **영상에 나온 장소를 거꾸로 찾기** |
| 코스 | 사용자가 직접 편집 | 담으면 **첫 장소에서 가까운 순으로 자동 정렬** |

### 지금 만드는 것 — 홈 탭 (12/17 회의)

탭 4개 — 사이로 Pick · 트렌드 · **내 장소**(링크 저장) · 사이로톡.
기능 단위는 `docs/산출물/기능목록_정의서.md` 11절(FN-090~106)에 있고, 순서와 공수도 거기 있다.

### CF8 — 껐다 (REQ-006)

문화 적합도 진단 · 「내 조건」 추천은 **12/17 에 뺐다.** 화면에서 입구만 막고 **코드와 데이터는 지우지 않는다** — 데이터가 쌓인 뒤 다시 본다.

- 끈 것: `/feed` 적합도 추천 피드 · S01 진단 3문항 · S02 결과 카드
- 남겨 둔 것: `GET /api/recommend` · `score_board` 118 · `place_by_cf8` 952 · `placeTags` 49

**CF8 을 전제로 새 기능을 만들지 않는다.** 기존 코드는 건드리지 않고 그대로 둔다.

## 디자인 시스템

에디토리얼 잡지 스타일 (stayfolio 참조). **색 · 서체는 `src/app/globals.css` 가 정본이다** — 여기 표를 두지 않는다. 값이 바뀌어도 문서가 따라가지 못해 9월 값이 남아 있었다 (소피 #64 지적).

- 브랜드색을 따로 두지 않고 **잉크 농도로 위계를 만든다.** 토큰 이름은 `--ink` · `--sub` · `--line` · `--hair`
- 서체는 **Pretendard 한 벌**이다. `--font-serif` 도 같은 서체를 가리킨다 — `ds-serif` 를 쓰던 자리도 본문과 같은 서체로 나온다

## 코드베이스 지도

- `src/app/[locale]/` 화면 · `src/app/api/` Route Handler (curations · health · link-resolve · place · place-search · places · recommend · tour · videos · weather)
- `src/lib/` 추천 엔진(순수 함수) + DB · 외부 API 연동 · `src/hooks/` 브라우저 I/O (`useSavedPlaces` · `useLikes` · `useStoredState` …)
- `src/types/` 응답 · 도메인 타입 · `messages/` ko · en 문구
- `scripts/` TourAPI · 상가정보 적재 · 영상 수집 · 인덱스 (`npx tsx --env-file=.env.local scripts/…`)

## 명령어

```bash
npm run dev          # 개발 서버 :3000
npm run build        # 웹 빌드
npm run build:app    # Capacitor 앱용 정적 빌드 (src/app/api 를 빼고 export)
npm run lint
npx tsc --noEmit     # 타입 검사 (별도 스크립트 없음)
```

Node 22 고정(`engines` · `.nvmrc`). 테스트 프레임워크 없음.

**`npx tsc --noEmit` 은 `LayoutProps` · `PageProps` · `RouteContext` 를 못 찾는다고 한다** — Next 가 `.next/types` 에 만들어 두는 타입이라 `next build` 를 한 번 돌리기 전에는 뜬다. 다른 오류와 섞이지 않게 걸러 보면 된다.

## 팀 구성 (4인)

| 이름 | 역할 | 비고 |
|---|---|---|
| 유나 | 기획 · 디자인 · 라벨링 | 피그마 완성, 태깅 시트 |
| 소피 | 웹 화면 UI | 피그마 → 코드, 라우팅, 컴포넌트 |
| 에린 | 추천 엔진 + 백엔드 + 검색 | DB 구조, API 연동, 엔진 로직 |
| 태무 | 비즈니스 컨설턴트 | 도메인: 은행 · 서비스 방향 · 기능 우선순위 자문 |

## 주요 참고 문서

**정본 — 기능을 만들기 전에 본다**

- `docs/산출물/README.md` — 요구사항 → 기능 → 티켓 → PR 이 어떻게 이어지는지
- `docs/산출물/기능목록_정의서.md` — FN-010~116 · 상태 · 담당 · 공수. **상태는 여기 한 곳에서만 관리한다**
- `docs/산출물/API_명세서.md` · `docs/산출물/DB_정의서.md`
- 저장소 밖 `기획 재정의/요구사항_정의서.md` — REQ-001~141. 팀 내부 논의가 함께 있어 공개 범위에 두지 않는다

**이력 — 지금 기준이 아니다**

- `docs/cfp_16유형_체계.md` · `docs/추천_알고리즘_명세서_v2.md` · `docs/decisions/진단체계_CF8_전환_검토.md` — CF8 쪽. REQ-006 으로 껐다
- `docs/화면_IA.md` — 피그마 IA v4.0. 12/17 화면 흐름 v2 로 상당 부분 대체됐다
- `docs/decisions/capacitor_선택.md` — Capacitor + Play Store 결정 근거 (유효)
- 유저플로우 — 피그마 `Page 2_최종` · 12/17 흐름은 피그마 `504:2`

## Notion

NOTION_TOKEN (`.env.local` 참조)으로 접근. **워크스페이스가 옮겨져 URL 이 바뀌었다 — 접근부터 확인한다.**

- WBS v2 DB: `3b8ee5c6-3c52-813d-82f2-c9b2fd125cf9`
- 공모전 문서 페이지: `3b2ee5c6-3c52-808a-b041-cdb81501e8a5` (공고문 PDF · 제안서 · 제출항목 표)
- 하위 문서는 **9월 제출 기준**이라 지금 기획과 다르다. 이력으로만 본다

## 진행 이력

9월 공모전 제출까지의 5주 스프린트(W0~W4)와 심사 기준 대응표는 **이 문서에서 걷어냈다.** 지금 기준이 아니다. 필요하면 git 이력이나 노션 WBS v2 에서 본다.

10월 이후는 기획을 다시 짜는 중이고, 결정은 저장소 밖 `기획 재정의/` 의 회의록과 요구사항 정의서에 쌓인다.

## 팀 규칙

- PR 을 올릴 때 **Assignee 는 본인**으로 둔다
- 새 티켓을 시작하기 전에 **머지되지 않은 브랜치와 파일 · 함수가 겹치는지** 먼저 본다
- 커밋 · PR · 코멘트에 생성 도구 표기(「Generated with Claude Code」)를 넣지 않는다

> 「PR 은 올리기 전에 확인을 받는다」와 「남의 PR 은 리뷰만 한다」는 **각자 자기 쪽에서 지킬 일**이라 이 파일에서 뺐다 (소피 #77 리뷰). 공용 파일에 두면 남의 에이전트도 같은 규칙으로 읽는다. 각자 `CLAUDE.local.md` 에 둔다 — `.gitignore` 에 넣어 커밋되지 않게 했다.

## 코드 규칙

- 커밋 메시지: `feat:`, `fix:`, `chore:`, `docs:` 접두사 (한국어 본문)
- 환경변수 파일은 `.env` 가 아니라 **`.env.local`** 이다. 스크립트는 `npx tsx --env-file=.env.local` 로 돌린다
- MongoDB 는 **`client.db("cultural_fit_busan")`** — 연결 문자열에 기본 DB 가 없어 `client.db()` 는 빈 DB 를 준다
- 한글은 **`word-break: keep-all`** 을 항상 건다 (단어 중간에서 끊기지 않게)
- 배포 전 **390px 너비**에서 가로 스크롤이 없는지 본다 (REQ-090)

### API Route Handler

소피가 #64 에서 정리한 규칙이다. 12/18 에 코드와 대조해 맞는 것만 옮겼다.

- 오류 응답은 **`{ error: string, detail?: unknown }` 한 가지 모양**. 예외는 `health` 의 `{ mongodb: "ok" | "error" }`
- 상태코드 — 필수 파라미터 누락 · 허용 목록 밖 값 `400` · 대상 없음 `404` · 환경변수 미설정 · DB 실패 `500` · **상류 API 실패 `502`** (HTTP 실패 · `resultCode` 불일치 · 네트워크 오류)
- `limit` 처럼 생략 가능한 값이 비정상이면 **오류 대신 기본값 · 상한으로 흡수한다** (`recommend/route.ts`)
- 공공데이터포털 키는 Encoding 키라 URL 에 그대로 들어간다. **상류 URL 이나 `params.toString()` 을 `detail` · `console.error` 에 넣지 않는다**
- 앱(Capacitor) 빌드는 `src/app/api` 를 빼고 정적 export 한다 (`scripts/build-app.sh`). 앱은 Vercel 에 배포된 API 를 부르므로 **새 Route 는 웹 배포 뒤에야 앱에서 돈다**

> **상류 실패는 `502` 다 — `GET /api/videos` 도 12/30 에 맞췄다 (#84).**
>
> `YouTubeUnavailableError` 에 `kind` 를 두어 가른다. 유튜브 호출 실패는 `upstream`(502), `YOUTUBE_API_KEY` 가 없는 것은 우리 설정 문제라 `config`(500)다. 판별은 `instanceof` 가 아니라 `isYouTubeUnavailable()` 로 한다 — 같은 파일이 서버 · 라우트 번들에 따로 담기면 클래스가 둘이 되어 `instanceof` 가 엇나간다.
>
> 화면은 `res.ok` 로 보기 때문에 숫자가 바뀌어도 「다시 시도」 그대로다.
<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
