import { NextRequest, NextResponse } from "next/server";
import { getPlacesByIds, parseIds } from "@/lib/placesByIds";

/**
 * GET /api/places/by-ids?ids=2715601,2805408
 *
 * 저장 탭 · 폴더가 쓴다. 저장한 id 로만 조회하므로 추천 상위 N 밖의 장소도 보인다
 * (`/api/recommend?limit=120` 은 `score_board` 118곳만 돌려준다).
 *
 * 쿼리에 들어가는 id 는 장소 번호다. 사람을 가리키는 값이 아니라 개인정보처리방침의
 * 「이용자를 식별하는 값」에 해당하지 않는다. 다만 접근 로그에 남으므로 캐시는
 * 공용(CDN)으로 두지 않는다.
 */
export async function GET(request: NextRequest) {
  const ids = parseIds(request.nextUrl.searchParams.get("ids"));
  if (ids.length === 0) return NextResponse.json([]);

  try {
    const places = await getPlacesByIds(ids);
    // 몇 개가 빠졌는지는 호출한 쪽이 `ids.length - 응답.length` 로 안다. 헤더로
    // 보내지 않는 이유는 앱이 다른 출처라 `Access-Control-Expose-Headers` 없이는
    // 읽지 못하기 때문이다 — 설정을 건드리지 않고 응답 모양도 배열로 지킨다
    return NextResponse.json(places, {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "장소 조회 실패", detail: (error as Error).message },
      { status: 500 },
    );
  }
}

