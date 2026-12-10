import { NextRequest, NextResponse } from "next/server";
import { getCuration } from "@/lib/curations";

/**
 * GET /api/curations/[id]   (id = 글자 id, 예 `gwangalli-cafe-walk`)
 * 본문과 글에서 다룬 장소를 돌려준다.
 */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/curations/[id]">) {
  const { id } = await ctx.params;

  // 사람이 정하는 id 라 영숫자 · 하이픈만 받는다 — `$in` · 경로에 그대로 들어간다
  if (!/^[a-z0-9-]{1,64}$/.test(id)) {
    return NextResponse.json({ error: "큐레이션 id 가 올바르지 않습니다" }, { status: 400 });
  }

  try {
    const curation = await getCuration(id);
    if (!curation) {
      return NextResponse.json({ error: "큐레이션을 찾을 수 없습니다" }, { status: 404 });
    }
    return NextResponse.json(curation, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "큐레이션 조회 실패", detail: (error as Error).message },
      { status: 500 },
    );
  }
}
