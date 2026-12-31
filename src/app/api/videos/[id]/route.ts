import { NextRequest, NextResponse } from "next/server";
import { getCuratedVideo } from "@/lib/curatedVideos";
import { isYouTubeUnavailable } from "@/lib/youtubeVideos";

/**
 * GET /api/videos/[id]   (id = 유튜브 영상 id)
 *
 * 영상 상세 — 재생에 필요한 값과 영상 속 장소만. 요약 · 언어별 설명 · 코스 단계는
 * 넣지 않는다 (12/7 결정 — 유튜브 API 로는 안 나올 수 있다).
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/videos/[id]">) {
  const { id } = await ctx.params;

  if (!/^[\w-]{11}$/.test(id)) {
    return NextResponse.json({ error: "영상 id 가 올바르지 않습니다" }, { status: 400 });
  }

  try {
    const video = await getCuratedVideo(id);
    if (!video) {
      return NextResponse.json({ error: "영상을 찾을 수 없습니다" }, { status: 404 });
    }
    return NextResponse.json(video, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    // 목록(`../route.ts`)과 같은 구분이다 — 유튜브가 못 주면 상류 실패(502), 키가
    // 없는 것은 우리 설정 문제라 500 (소피 #84 리뷰)
    const upstream = isYouTubeUnavailable(error) && error.kind === "upstream";
    return NextResponse.json(
      { error: "영상 상세 조회 실패", detail: (error as Error).message },
      { status: upstream ? 502 : 500 },
    );
  }
}
