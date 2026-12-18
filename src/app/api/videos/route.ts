import { NextRequest, NextResponse } from "next/server";
import { getCuratedVideos } from "@/lib/curatedVideos";

/**
 * GET /api/videos?limit=20&category=시장
 *
 * 홈의 SNS 핫 영상 목록. 사이로가 고른 영상만 — `search.list`(쿼터 100)를 부르지
 * 않고 `curated_videos` 에서 꺼낸다. 메타데이터는 `videos.list`(50건에 1)로 채운다.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsed = Number(searchParams.get("limit"));
  const limit = Number.isFinite(parsed) && parsed > 0 ? parsed : 20;
  const category = searchParams.get("category")?.trim() || undefined;

  try {
    const videos = await getCuratedVideos({ limit, category });
    return NextResponse.json(videos, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "영상 목록 조회 실패", detail: (error as Error).message },
      { status: 500 },
    );
  }
}
