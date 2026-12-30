import { NextRequest, NextResponse } from "next/server";
import { searchKakao } from "@/lib/kakaoLocal";
import { attachDbPlaces } from "@/lib/linkDbPlaces";

/**
 * GET /api/place-search?q=[&id=]
 * 부산 안 장소 이름 검색(lab/link-save 직접 찾기). 카카오 키를 숨기려는 프록시다.
 * `id` 를 주면 그 카카오 장소 하나만 돌려준다 — 카카오에 id 조회가 없어, 저장해 둔 이름으로 다시 찾는다.
 *
 * 결과마다 `place` 가 붙는다 (FN-127 · 137) — 우리 DB 에 같은 가게가 있으면 그
 * 장소, 없으면 `null`. 링크에서 찾은 후보와 **같은 규칙**으로 잇는다.
 *
 * 다만 못 이은 이름은 여기서 모으지 않는다 (FN-139). 사람이 쳐 넣은 검색어까지
 * 세면 순위가 「자주 빠지는 이름」이 아니라 「자주 검색된 이름」이 된다.
 */
export async function GET(request: NextRequest) {
  if (process.env.LINK_LAB_ENABLED !== "true") return new NextResponse(null, { status: 404 });
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length > 50) {
    return NextResponse.json({ error: "q 는 1~50자여야 합니다" }, { status: 400 });
  }

  const id = request.nextUrl.searchParams.get("id");

  try {
    const found = await searchKakao(q, id ? 15 : 10);
    const places = await attachDbPlaces(found);
    if (!id) return NextResponse.json(places);
    const place = places.find((p) => p.kakaoId === id);
    return place
      ? NextResponse.json(place)
      : NextResponse.json({ error: "장소를 찾을 수 없습니다" }, { status: 404 });
  } catch (error) {
    console.error("[place-search]", error);
    return NextResponse.json({ error: "장소 검색 실패" }, { status: 502 });
  }
}
