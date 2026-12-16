# FE-CHORE-007: 링크 저장 · 저장 탭용 공통 컴포넌트 v3

```
링크 추가 · 장소 저장(FE-FEAT-023)과 저장 탭(FE-FEAT-024)이 쓰는 버튼 · 토스트 · 빈 화면을 DESIGN.md 규칙으로 만든다
```

---

## Metadata

| Key | Value |
|-----|-------|
| Prefix | FE |
| Type | CHORE |
| Severity | Medium |
| Layer | Component |
| Status | Done |
| Screen | 토스트 · 빈 화면을 쓰는 화면 (온보딩 · 오류 · 피드 · 장소 상세 · 링크 실험) · 확인 대화상자 · 홈 |
| Branch | `chore/components-v3-link-save` (FE-CHORE-006 `chore/layout-home-skeleton` 위에 쌓는다. PR base 도 006 브랜치) |
| Figma | [SAIRO Design System v3](https://www.figma.com/design/Y3owAGtHHkdQtd28EfaOTh) — Action · Content · Navigation · Feedback · Loading 페이지 |
| Related | [FE-CHORE-005](FE-CHORE-005_design_tokens_v3.md) (토큰 v3 · DESIGN.md) · FE-CHORE-006 (레이아웃 · 홈 뼈대, 병행) · FE-FEAT-023 · FE-FEAT-024 |

---

## Problem

| 컴포넌트 | 지금 코드 | DESIGN.md v3 |
|---|---|---|
| 버튼 | 공통 컴포넌트 없음. 화면마다 `<button>` 에 직접 스타일(59곳) | 한 크기 48 · `--r-lg` · `text-body` Medium. 주 · 보조 · 글자 3종 |
| 토스트 | 잉크 92% · 뒤 흐림 · `ds-body-2` · 하단 68(56 + 12) 고정 · 메뉴 없는 화면도 같은 위치 · 항상 자동으로 닫힘 · 동작이 남아도 새 토스트로 덮음 | 잉크 불투명 · `text-label` Medium · 하단 메뉴 위 8 (없으면 시스템 영역 위 8) · 닫는 규칙 · 새 토스트가 덮는 규칙(DESIGN.md 「Feedback」 절) |
| 빈 화면 | 제목 `ds-title-1` · 버튼 필수 · 버튼 자체 스타일 | 제목 `text-title-3` Bold · 버튼은 동작이 있을 때만 |
| 포커스 | `globals.css` 공통 포커스 규칙이 `@layer` 밖이라 유틸리티를 이긴다. 포커스 때 `rounded-*` 가 4px 로 바뀌고 잉크 면 위 흰 링이 안 먹는다 | 유틸리티로 덮을 수 있다. 잉크 면 위 포커스는 흰색 2 · 간격 2 |

---

## 결정

- 만들기까지만 한다. 운영 화면에 쓰는 것은 FE-FEAT-023 · 024
- 기존 화면의 `<button>` 을 `Button` 으로 바꾸지 않는다. 확인 대화상자 두 버튼만 바꾼다
- 토스트 · 빈 화면은 공통 파일을 고치므로 쓰는 화면이 같이 바뀐다

| 컴포넌트 | 쓰는 곳 |
|---|---|
| `Button` | 확인 대화상자 |
| 토스트 | 온보딩 · 저장 훅 `useSavedPlaces`(피드 · 저장 · 장소 상세) |
| `EmptyState` | 오류 · 피드 · 장소 상세 · 링크 실험(저장한 링크 · 링크 상세) · 홈 탭 본문 |

- FE-CHORE-006과의 경계
  - 006 위에 쌓는다. 006과 이어지는 연결 네 가지(토스트 모달 보류 · 포커스 `!` 제거 · 확인 대화상자 버튼 · 홈 빈 화면)는 007에서 한다(서영님 결정)
  - 하단 메뉴 높이는 006이 `:root` 의 CSS 변수 `--tabbar-h` 로 넘긴다. 하단 메뉴가 있으면 64px, 없으면 0. 007은 `var(--tabbar-h, 0px)` 로 읽기만 한다
  - 본문 높이는 006이 넘긴다(근거는 FE-CHORE-006 「결정」). `EmptyState` 는 루트에 `flex-1 justify-center` 를 둔다
  - `globals.css` · DESIGN.md · `AppHeader` · `BottomTabBar` · `TabScreen` · `ConfirmDialog` · 바텀시트는 006이 고친다. 확인 대화상자 버튼과 홈 탭 본문 「곧 열려요」만 007이 `Button` · `EmptyState` 로 바꾼다
  - `show(message, options)` 호출 모양은 그대로 둔다
  - 공통 포커스 규칙은 006이 `@layer base` 로 옮기고 `border-radius: 4px` 를 뺀다. 006 위로 rebase 한 뒤 `Button` 의 `focus-visible:rounded-(--r-lg)!` 를 지우고 흰 링 두 클래스는 `!` 만 뗀다. `Toast` 의 동작 · 닫기 버튼도 같다
  - 모달이 열리면 떠 있던 토스트를 숨기고 남은 시간을 멈춘다. 마지막 모달이 닫히면 다시 보이고 남은 시간만 센다. 006 `src/lib/modalStack.ts` 의 `subscribeModals` · `isModalOpen` 을 구독하므로 006 위로 rebase 한 뒤
- 토스트
  - 새 토스트가 바로 덮는다. 동작이 남은 토스트를 덮지 않으면, 「되돌리기」처럼 닫기 전까지 두는 토스트가 떠 있는 동안 다음 토스트가 못 뜬다. 가장 최근 동작의 안내를 우선한다
  - DESIGN.md 토스트 규칙 한 줄은 007이 고친다(서영님 확인 · 006에 알림). 나머지 DESIGN.md 는 006
  - 저장 해제 토스트의 「되돌리기」는 다른 곳에서 할 수 없어 `persist` 가 맞다. `useSavedPlaces` 를 바꾸는 건 FE-FEAT-024

---

## Steps

Step마다 md 도식을 먼저 보이고, 끝나면 검토 후 다음으로 간다.

### Step 1 — `Button` (새로 만듦)

```
┌──────────────────────────────┐
│           저장하기             │  주   : 잉크 면 · 흰 글자 · 눌리면 primary-press
└──────────────────────────────┘
┌──────────────────────────────┐
│           다른 링크            │  보조 : 흰 면 · sub 테두리 · 눌리면 surface
└──────────────────────────────┘
            나중에 할게요            글자  : 면 · 테두리 없음 · sub 글자 · 눌리면 surface
  공통: 높이 48 · r-lg · text-body Medium · 폭은 글자에 맞춤, 세로 목록처럼 부모가 늘리면 채움
```

- `variant`: `primary` · `secondary` · `text`
- 다른 화면으로 가면 링크로 그린다
- 포커스 · 비활성 · 진행 중은 DESIGN.md 「상태」 절. 잉크 면 위 포커스는 흰색 2 · 간격 2
- 진행 중은 라벨 앞 스피너 24 · 선 3 · 간격 8. 잉크 버튼 위는 흰색. 진행 글은 쓰는 화면이 라벨로 넘기고, 읽어 주기는 쓰는 화면의 `role="status"` 가 맡는다

### Step 2 — 토스트

```
┌────────────────────────────────────┐
│ 장소를 저장했어요            보기   │  최소 48 · 좌우 16 · r-lg
└────────────────────────────────────┘  잉크 면 · 흰 글자 text-label Medium
           ↕ 8                          동작 버튼 Bold · 누르는 영역 48
┌────────── 하단 메뉴 (--tabbar-h) ───┐
```

- 위치: `var(--tabbar-h, 0px)` + 시스템 영역 + 8
- 3초 뒤 닫히는 건 같은 동작을 다른 곳에서도 할 수 있을 때만. 아니면 닫기 전까지 둔다
- 한 번에 하나. 새 토스트가 바로 덮는다
- 포커스를 가져가지 않는다. 긴급한 오류만 `role="alert"`
- 파일: `src/components/ui/Toast.tsx` · `src/contexts/ToastContext.tsx`

### Step 3 — `EmptyState`

```
            (위 48)
        아직 저장한 곳이 없어요          text-title-3 Bold
   링크를 넣으면 영상 속 장소를          text-body · sub
     찾아서 저장할 수 있어요
      ┌──────────────────┐
      │    링크 추가하기    │            주 버튼 — 동작이 있을 때만
      └──────────────────┘
            (아래 48)
```

- 버튼은 Step 1 `Button`
- `actionLabel` 을 선택으로 바꾼다

---

## Scope

### 포함

1. `Button` 새로 만들기
2. 토스트 · `EmptyState` v3
3. 006 연결 — 토스트 모달 보류 · 포커스 `!` 제거 · 확인 대화상자 버튼 → `Button` · 홈 탭 본문 「곧 열려요」 → `EmptyState`

### 제외

- 하단 메뉴 · 헤더 · 확인 대화상자 모양 · 바텀시트 — FE-CHORE-006
- 버튼 밖 스피너 — FE-FEAT-023에서 실험 화면을 옮길 때
- 칩 · 배지 · 상황 안내 · 스켈레톤 · 안내 상자 · 상단 패널 — 쓰는 화면이 생길 때
- 기존 화면 `<button>` 치환 (확인 대화상자 제외)

---

## Verification

| 항목 | 결과 |
|---|---|
| `tsc --noEmit` · `npm run build` | 통과 |
| 바뀌는 화면 전후 캡처 (온보딩 · 오류 · 피드 · 장소 상세 · 확인 대화상자 · 홈) | `docs/screens/FE-CHORE-007/` 16장. 오류 화면은 피드 · 장소 상세와 같은 `EmptyState` 라 뺐다 |
| qa:ui | 지적 2건(진행 중 스피너 · 글자 버튼 눌림 대비 4.49:1) 고침, 나머지 통과 |
| 360 폭 · 글자 200% | 넘침 없음 · 확인 대화상자 버튼까지 보임. 200% 에서 토스트 버튼이 메시지를 밀어내던 것을 버튼이 아래 줄로 내려가게 고침 |
