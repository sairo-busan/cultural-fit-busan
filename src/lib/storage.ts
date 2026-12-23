import type { QuizAnswers } from "@/types/cfp";

/**
 * localStorage 키 정의.
 *
 * `cf8_code` · `trip_setup` · `trip_setup_mode` 는 피그마 UXF2 온보딩 순서도에서
 * 확정된 이름이라 그대로 쓴다. 그 외 앱 내부 상태는 `cfb-` 접두사를 붙인다.
 */

export const STORAGE_KEYS = {
  /** CF8 진단 결과 코드 (예: "CLD"). 재방문 시 진단 건너뛰기 분기에 사용 */
  cf8Code: "cf8_code",
  /** S01 3문항 응답 */
  answers: "cfb-cf8-answers",
  /** S01 진행 중인 문항 번호 */
  step: "cfb-cf8-step",
  /** S03에서 저장하는 TripSetup 객체(JSON) — 피그마 UXF2 확정 키 */
  tripSetup: "trip_setup",
  /** "QUICK" | "CUSTOM" — S03 스킵 여부(04_추천로직 R024) */
  tripSetupMode: "trip_setup_mode",
  /** 구버전 진단의 음식 Hard Filter. S03로 대체됨 */
  hardFilter: "cfb-hard-filter",
  /** 저장한 장소 */
  saved: "cfb_saved",
  /** 링크로 저장한 곳(lab/link-save 실험) */
  linkSaves: "cfb_link_saves",
  /** 좋아요한 영상 · 글 (FN-125) */
  likes: "cfb_likes",
} as const;

/**
 * `trip_setup_mode` 는 JSON이 아니라 원시 문자열로 저장한다.
 *
 * 추천 엔진(`useRecommendations`)이 `localStorage.getItem(...) === "CUSTOM"` 으로
 * 직접 비교하기 때문이다. `useLocalStorage` 훅은 `JSON.stringify` 를 거쳐
 * `"CUSTOM"`(따옴표 포함)으로 저장하므로, 그 훅을 쓰면 비교가 항상 실패해
 * QUICK으로 처리된다 — 에러 없이 S03 조건만 조용히 무시된다.
 */
export type TripSetupMode = "QUICK" | "CUSTOM";

export function setTripSetupMode(mode: TripSetupMode) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.tripSetupMode, mode);
}

/**
 * `cf8_code` 는 S02가 `useLocalStorage` 로 저장해 `"CLD"` 처럼 따옴표가 붙는다.
 * 엔진(`cf8FitScoreFromCode`)과 화면은 3글자 코드를 그대로 쓰므로 읽을 때 벗겨낸다.
 * 따옴표 없이 저장된 값도 그대로 통과시킨다.
 */
export function readCf8Code(): string | null {
  if (typeof window === "undefined") return null;

  const raw = localStorage.getItem(STORAGE_KEYS.cf8Code);
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === "string" ? parsed : null;
  } catch {
    return raw;
  }
}

/** CFP16 시절 키. 남아 있으면 진단 초기화 시 함께 지운다. */
const LEGACY_KEYS = ["cfb-quiz-answers", "cfb-quiz-step"] as const;

/** 진단 관련 저장값 전체 삭제 (다시 하기) */
export function clearDiagnosis() {
  if (typeof window === "undefined") return;

  [
    STORAGE_KEYS.cf8Code,
    STORAGE_KEYS.answers,
    STORAGE_KEYS.step,
    STORAGE_KEYS.tripSetup,
    STORAGE_KEYS.tripSetupMode,
    STORAGE_KEYS.hardFilter,
    ...LEGACY_KEYS,
  ].forEach((key) => localStorage.removeItem(key));
}

// === 저장한 장소 ===

/**
 * 저장 시각을 함께 둔다.
 *
 * 예전에는 `string[]` 에 뒤로 붙이는 방식이라 배열 순서가 곧 저장순이었는데,
 * 그건 계약이 아니라 우연이다 — 중복 제거나 마이그레이션을 한 번이라도 하면
 * 순서가 조용히 뒤섞인다. 정렬 기준을 값 안에 둔다.
 *
 * 배포 전이라 마이그레이션은 넣지 않는다. 옛 값이 남은 브라우저는 저장 목록이
 * 비고, `Application` 탭에서 `cfb_saved` 를 지우면 된다.
 */
export type SavedPlace = { id: string; savedAt: string };

function isSavedPlace(v: unknown): v is SavedPlace {
  return (
    typeof v === "object" && v !== null &&
    typeof (v as SavedPlace).id === "string" &&
    typeof (v as SavedPlace).savedAt === "string"
  );
}

/** 최근 저장순. 옛 스키마(string[])가 남아 있으면 빈 배열로 떨어진다 */
export function readSavedPlaces(): SavedPlace[] {
  if (typeof window === "undefined") return [];

  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.saved) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isSavedPlace)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

/** 저장 목록을 화면이 비교할 수 있게 문자열로. `useStoredSnapshot` 은 원시값만 받는다 */
export function readSavedIdsKey(): string {
  return readSavedPlaces().map((p) => p.id).join(",");
}

export function isSaved(id: string): boolean {
  return readSavedPlaces().some((p) => p.id === id);
}

/** 저장/해제를 뒤집고 바뀐 목록을 돌려준다 */
export function toggleSaved(id: string, now = new Date()): SavedPlace[] {
  const current = readSavedPlaces();
  const next = current.some((p) => p.id === id)
    ? current.filter((p) => p.id !== id)
    : [...current, { id, savedAt: now.toISOString() }];

  localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(next));
  return next;
}

// === 링크로 저장한 곳 ===

/**
 * 링크 하나에 장소 여럿. `places` 가 비면 아직 어디인지 정하지 않은 링크다.
 * `placeId` 는 사이로 카탈로그 contentId, `kakaoId` 는 카카오 장소 id. 둘 다 없으면 이름만 적어 둔 곳이다.
 * 카탈로그 밖의 장소도 들어오므로 `cfb_saved` 와 섞지 않는다.
 * `label` · `kakaoId` 는 카카오 응답 값이다(실험 한정, `kakaoLocal.ts` 참고).
 */
export type LinkSave = {
  url: string;
  provider: string;
  title: string | null;
  /** 사용자가 붙인 이름. 없으면 화면은 `title` 을 쓴다 */
  name?: string;
  savedAt: string;
  places: { label: string; placeId: string | null; kakaoId?: string | null }[];
};

function isLinkSave(v: unknown): v is LinkSave {
  return (
    typeof v === "object" && v !== null &&
    typeof (v as LinkSave).url === "string" &&
    typeof (v as LinkSave).savedAt === "string" &&
    Array.isArray((v as LinkSave).places)
  );
}

/** 최근 저장순 */
export function readLinkSaves(): LinkSave[] {
  if (typeof window === "undefined") return [];

  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.linkSaves) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isLinkSave)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

/** 같은 링크면 덮어쓴다. 장소를 고쳐 다시 저장해도 붙여 둔 이름은 남긴다 */
export function upsertLinkSave(save: LinkSave): LinkSave[] {
  const current = readLinkSaves();
  const name = save.name ?? current.find((s) => s.url === save.url)?.name;
  const next = [{ ...save, ...(name && { name }) }, ...current.filter((s) => s.url !== save.url)];
  localStorage.setItem(STORAGE_KEYS.linkSaves, JSON.stringify(next));
  return next;
}

export const LINK_NAME_MAX = 40;

/** 비우면 이름을 지운다 — 화면은 다시 영상 제목을 쓴다 */
export function renameLinkSave(url: string, name: string): void {
  const trimmed = name.trim().slice(0, LINK_NAME_MAX);
  const next = readLinkSaves().map((s) =>
    s.url === url ? { ...s, name: trimmed || undefined } : s,
  );
  localStorage.setItem(STORAGE_KEYS.linkSaves, JSON.stringify(next));
}

/** 장소 하나만 뺀다. 마지막 장소를 빼도 링크는 남는다(장소 미확정) */
export function removeLinkPlace(url: string, index: number): void {
  const next = readLinkSaves().map((s) =>
    s.url === url ? { ...s, places: s.places.filter((_, i) => i !== index) } : s,
  );
  localStorage.setItem(STORAGE_KEYS.linkSaves, JSON.stringify(next));
}

export function deleteLinkSave(url: string): void {
  const next = readLinkSaves().filter((s) => s.url !== url);
  localStorage.setItem(STORAGE_KEYS.linkSaves, JSON.stringify(next));
}

/**
 * "방금 진단을 마쳤다" 신호.
 *
 * S02 의 분석 연출은 결과를 처음 받아 보는 순간에만 뜻이 있다. 피드나 내 정보에서
 * 유형 카드를 눌러 다시 들어온 사람에게는 이미 아는 결과를 2 초 동안 가리는
 * 장막일 뿐이다.
 *
 * localStorage 가 아니라 sessionStorage 인 이유 — 이 신호는 이번 방문에만
 * 유효하다. localStorage 에 두면 탭을 닫았다 열어도 남아 연출이 다시 돈다.
 */
const JUST_DIAGNOSED = "cfb_just_diagnosed";

export function markJustDiagnosed(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(JUST_DIAGNOSED, "1");
  } catch {
    // 저장이 막힌 브라우저에서는 연출만 건너뛴다. 결과는 그대로 보인다
  }
}

/** `useStoredSnapshot` 이 렌더마다 부르므로 부수효과 없이 읽기만 한다 */
export function readJustDiagnosed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(JUST_DIAGNOSED) === "1";
  } catch {
    return false;
  }
}

export function clearJustDiagnosed(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(JUST_DIAGNOSED);
  } catch {
    // 지울 수 없으면 다음 방문에 연출이 한 번 더 돈다 — 기능은 멀쩡하다
  }
}

/** S01 세 문항을 다 고른 순간에만 저장한다 — 중간에 나가면 이전 결과가 그대로 남는다 */
export function saveQuizAnswers(answers: QuizAnswers): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.answers, JSON.stringify(answers));
}

/**
 * "S01 을 고르다 나갔다" 신호. 다시 들어왔을 때 답이 비어 있는 이유를 한 번 알려주려고 둔다.
 * 이번 방문에만 뜻이 있어 sessionStorage 에 둔다.
 */
const QUIZ_LEFT = "cfb_quiz_left";

export function markQuizLeft(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(QUIZ_LEFT, "1");
  } catch {
    // 저장이 막히면 안내 토스트만 빠진다
  }
}

/** 읽으면서 지운다 — 토스트는 한 번만 */
export function takeQuizLeft(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const left = sessionStorage.getItem(QUIZ_LEFT) === "1";
    sessionStorage.removeItem(QUIZ_LEFT);
    return left;
  } catch {
    return false;
  }
}

// === 좋아요 (FN-125 · REQ-126) ===

/**
 * 좋아요는 저장(`cfb_saved`)과 **따로 둔다.**
 *
 * 저장은 「다시 보러 갈 곳」이고 좋아요는 「좋았다」는 표시다. 같은 목록에 섞으면
 * 저장 탭에 가 본 적도 없는 영상이 들어온다. 대상도 다르다 — 저장은 장소만,
 * 좋아요는 영상과 글이다.
 *
 * 로그인(FN-070)이 붙으면 FN-074 가 이 값을 서버로 옮긴다. 그때 옮길 수 있게
 * **누른 시각을 값 안에 둔다** — 서버에 올릴 때 순서를 복원해야 한다.
 */
export type LikeTarget = "video" | "curation";

export type Like = {
  target: LikeTarget;
  /** 영상이면 유튜브 영상 id, 글이면 큐레이션 글자 id */
  id: string;
  likedAt: string;
};

function isLike(v: unknown): v is Like {
  if (typeof v !== "object" || v === null) return false;
  const like = v as Like;
  return (
    (like.target === "video" || like.target === "curation") &&
    typeof like.id === "string" &&
    typeof like.likedAt === "string"
  );
}

/** 최근 누른 순 */
export function readLikes(): Like[] {
  if (typeof window === "undefined") return [];

  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEYS.likes) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLike).sort((a, b) => b.likedAt.localeCompare(a.likedAt));
  } catch {
    return [];
  }
}

/**
 * 같은 id 가 영상과 글에 둘 다 있을 수 있으므로 **대상까지 함께 본다.** 유튜브
 * 영상 id 와 글자 id 가 겹칠 일은 없어 보이지만, 겹쳤을 때 조용히 같은 것으로
 * 묶이는 쪽이 나쁘다.
 */
export function likeKey(target: LikeTarget, id: string): string {
  return `${target}:${id}`;
}

export function isLiked(target: LikeTarget, id: string): boolean {
  return readLikes().some((l) => l.target === target && l.id === id);
}

/** 좋아요를 뒤집고 바뀐 목록을 돌려준다 */
export function toggleLike(target: LikeTarget, id: string, now = new Date()): Like[] {
  const current = readLikes();
  const next = current.some((l) => l.target === target && l.id === id)
    ? current.filter((l) => !(l.target === target && l.id === id))
    : [...current, { target, id, likedAt: now.toISOString() }];

  localStorage.setItem(STORAGE_KEYS.likes, JSON.stringify(next));
  return next;
}
