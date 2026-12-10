import { NextRequest, NextResponse } from "next/server";
import { getCurations } from "@/lib/curations";

/**
 * GET /api/curations?limit=20&category=시장&hero=1
 *
 * 사이로 에디터가 쓴 글 목록. `hero=1` 이면 홈 히어로에 올린 글만.
 * 글이 없으면 빈 배열이다 — 화면이 빈 결과를 그려야 한다.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsed = Number(searchParams.get("limit"));
  const limit = Number.isFinite(parsed) && parsed > 0 ? parsed : 20;

  try {
    const curations = await getCurations({
      limit,
      category: searchParams.get("category")?.trim() || undefined,
      heroOnly: searchParams.get("hero") === "1",
    });
    return NextResponse.json(curations, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "큐레이션 목록 조회 실패", detail: (error as Error).message },
      { status: 500 },
    );
  }
}
