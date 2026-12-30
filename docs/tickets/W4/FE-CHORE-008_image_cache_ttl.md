# FE-CHORE-008: 이미지 캐시 시간 31일

최적화한 이미지의 최소 캐시 시간을 기본값 4시간에서 31일로 늘린다.

---

## Metadata

| Key | Value |
|-----|-------|
| Prefix | FE |
| Type | CHORE |
| Severity | Medium |
| Layer | Config |
| Status | Done |
| Screen | `next/image` 를 쓰는 화면 (웹) |
| Branch | `chore/image-cache-ttl` |
| Depends | - |
| Related | - |

---

## Problem

- **현재 동작**: `next.config.ts` 에 `minimumCacheTTL` 이 없어 Next 16 기본값 14,400초(4시간)를 쓴다. 만료된 이미지는 다음 요청에서 다시 변환되고, 원본이 그대로여도 변환 횟수에 들어간다.
- **기대 동작**: 최적화한 이미지를 최소 31일 동안 다시 쓴다.
- **영향 범위**: 웹의 `/_next/image` 응답. 앱 빌드는 `unoptimized` 라 해당 없음.

Vercel 대시보드(12/30) — Hobby 플랜, 최근 30일 이미지 변환 4,080 / 5,000회. 이 중 4,021회가 cultural-fit-busan 이고 12/13 하루가 3,678회다. 12/13 에 몰린 원인은 확인되지 않았다.

---

## Scope

### 포함

- `next.config.ts` 의 `images.minimumCacheTTL: 2678400`

### 제외

- `unoptimized` · `remotePatterns` 등 다른 이미지 설정
- 12/13 변환 급증의 원인 조사

---

## 같은 주소로 내용이 바뀔 수 있는 이미지

| 이미지 | 같은 주소로 바뀌나 | 31일 캐시 영향 |
|---|---|---|
| 캐릭터 (`public/characters`) | 파일을 덮어쓰면 바뀐다 | Vercel 은 로컬 이미지의 캐시 키에 내용 해시를 쓴다. 새 파일을 배포하면 바로 바뀐다 |
| 자리표시 SVG (`public/placeholder`) | 파일을 덮어쓰면 바뀐다 | 없음. SVG 는 최적화를 거치지 않는다 |
| Blob 사진 (`places/{contentId}.jpg`) | `upload-place-photos.ts` 가 같은 주소에 덮어쓴다 | 원본이 이미 `max-age=2592000`(30일)을 준다. 30일이 31일이 된다 |
| 유튜브 썸네일 (`i.ytimg.com`) | 채널이 썸네일을 바꾸면 바뀔 수 있다 | 원본은 2시간. 이전 썸네일이 최대 4시간 → 31일 남는다 |
| 관광공사 사진 (`tong.visitkorea.or.kr`) | 확인되지 않음 | 원본에 `Cache-Control` 이 없다. 같은 주소로 바뀌면 이전 사진이 최대 31일 남는다 |

바로 바꿔야 하는 사진은 Vercel 에서 그 원본 이미지의 캐시를 무효화한다. 재배포로는 외부 이미지 캐시가 지워지지 않는다.

---

## Acceptance Criteria

- [x] 빌드 결과(`.next/images-manifest.json`)의 `minimumCacheTTL` 이 2678400
- [x] 로컬 프로덕션의 `/_next/image` 응답이 `max-age=2678400`
- [x] 타입 검사 · 빌드 통과

---

## 근거

- [Reduce image optimization costs on Vercel](https://vercel.com/kb/guide/reduce-image-optimization-costs-on-vercel)
- [Vercel Image Optimization — 캐시 키 · 변환 횟수](https://vercel.com/docs/image-optimization)
