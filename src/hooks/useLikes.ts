"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { likeKey, readLikes, toggleLike, type Like, type LikeTarget } from "@/lib/storage";

/**
 * 좋아요 하나를 화면들이 함께 본다 (FN-125).
 *
 * `useSavedPlaces` 와 같은 구조다 — localStorage 는 스스로 변경을 알려주지 않아서
 * (`storage` 이벤트는 **다른 탭**에서만 뜬다) 이 모듈이 구독자 목록을 들고 직접
 * 알린다. 영상 목록과 영상 상세가 같은 하트를 보여주므로, 한 곳에서 누른 것이
 * 다른 곳에 바로 보여야 한다.
 *
 * **토스트를 띄우지 않는다.** 저장은 「저장 탭에 넣었다」는 결과를 알려야 해서
 * 토스트를 띄우지만(「저장함 보기」로 갈 자리가 있다), 좋아요는 지금 갈 자리가
 * 없다(REQ-126 미결). 갈 데 없는 토스트는 화면만 가린다. 하트가 채워지는 것으로
 * 충분하다.
 */

const listeners = new Set<() => void>();

/**
 * 스냅샷을 캐시한다. `getSnapshot` 은 렌더마다 불리는데 매번 `JSON.parse` 하면
 * 낭비고, 매번 새 배열을 돌려주면 `Object.is` 비교가 늘 실패해 렌더가 멈추지 않는다.
 */
let cache: Like[] | null = null;

/** 서버에는 localStorage 가 없다. 같은 참조를 돌려줘야 비교가 안정된다 */
const EMPTY: Like[] = [];

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): Like[] {
  if (cache === null) cache = readLikes();
  return cache;
}

function getServerSnapshot(): Like[] {
  return EMPTY;
}

function invalidate(): void {
  cache = null;
  for (const listener of listeners) listener();
}

export type UseLikesResult = {
  /** 최근 누른 순 */
  likes: Like[];
  /** 행마다 묻기 좋게 — `video:abc` 꼴 */
  keys: Set<string>;
  liked: (target: LikeTarget, id: string) => boolean;
  toggle: (target: LikeTarget, id: string) => void;
};

export function useLikes(): UseLikesResult {
  const likes = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const keys = useMemo(() => new Set(likes.map((l) => likeKey(l.target, l.id))), [likes]);

  const liked = useCallback(
    (target: LikeTarget, id: string) => keys.has(likeKey(target, id)),
    [keys],
  );

  const toggle = useCallback((target: LikeTarget, id: string) => {
    toggleLike(target, id);
    invalidate();
  }, []);

  return { likes, keys, liked, toggle };
}
