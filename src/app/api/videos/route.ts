import { NextRequest, NextResponse } from "next/server";
import { getCuratedVideos } from "@/lib/curatedVideos";
import { isYouTubeUnavailable } from "@/lib/youtubeVideos";
import { BUSAN_DISTRICTS, parseBbox, VIDEO_SECTION_KEYS } from "@/lib/videoSections";

/**
 * GET /api/videos?section=hot&sigungu=수영구&bbox=129.1,35.1,129.2,35.2&limit=20&category=시장
 *
 * 홈의 SNS 핫 영상 목록. 사이로가 고른 영상만 — `search.list`(쿼터 100)를 부르지
 * 않고 `curated_videos` 에서 꺼낸다. 메타데이터는 `videos.list`(50건에 1)로 채운다.
 *
 * `section` 은 우리가 코드에 정해 둔 키다 (FN-096 · 098 · `videoSections.ts`).
 * `sigungu` 는 그 구의 장소가 나오는 영상만 (FN-097).
 * `bbox` 는 지도 범위 안에 장소가 있는 영상만 — 「이 지역에서 검색」 (FN-034).
 *
 * **모르는 값은 400 이다.** 빈 배열로 돌려주면 화면이 「그 구에 영상이 없다」와
 * 「잘못 불렀다」를 구분할 수 없다.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsed = Number(searchParams.get("limit"));
  const limit = Number.isFinite(parsed) && parsed > 0 ? parsed : 20;
  const category = searchParams.get("category")?.trim() || undefined;

  const section = searchParams.get("section")?.trim() || undefined;
  if (section && !VIDEO_SECTION_KEYS.includes(section)) {
    return NextResponse.json(
      { error: `section 은 ${VIDEO_SECTION_KEYS.join(" · ")} 중 하나입니다` },
      { status: 400 },
    );
  }

  const sigungu = searchParams.get("sigungu")?.trim() || undefined;
  if (sigungu && !BUSAN_DISTRICTS.includes(sigungu as (typeof BUSAN_DISTRICTS)[number])) {
    return NextResponse.json({ error: "sigungu 는 부산의 구 · 군 이름입니다" }, { status: 400 });
  }

  const bboxParam = searchParams.get("bbox")?.trim() || null;
  const bbox = parseBbox(bboxParam);
  if (bboxParam && !bbox) {
    return NextResponse.json(
      { error: "bbox 는 minLon,minLat,maxLon,maxLat 입니다" },
      { status: 400 },
    );
  }

  try {
    const videos = await getCuratedVideos({ limit, category, section, sigungu, bbox });
    return NextResponse.json(videos, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    /*
      유튜브가 못 주는 것은 **상류 실패(502)** 다. 전에는 전부 500 이라 유튜브가
      죽은 것을 우리 장애로 셌다 (`.claude/rules/api.md` · 소피 동의, 12/24).
      키가 없는 것은 우리 설정 문제라 500 으로 남긴다.
    */
    const upstream = isYouTubeUnavailable(error) && error.kind === "upstream";
    return NextResponse.json(
      { error: "영상 목록 조회 실패", detail: (error as Error).message },
      { status: upstream ? 502 : 500 },
    );
  }
}
