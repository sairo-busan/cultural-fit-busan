import { NextRequest, NextResponse } from "next/server";
import { getCurations, type CurationKind } from "@/lib/curations";

const KINDS: CurationKind[] = ["editor", "user"];

/**
 * GET /api/curations?limit=20&category=시장&hero=1&kind=editor
 *
 * 사이로 에디터가 쓴 글 목록. `hero=1` 이면 홈 히어로에 올린 글만.
 * 글이 없으면 빈 배열이다 — 화면이 빈 결과를 그려야 한다.
 *
 * `kind` 는 생략하면 `editor` 다 (FN-104) — 홈 사이로픽은 생략한 채로 부른다.
 * 모르는 값은 400 이다. 조용히 에디터 글로 떨어뜨리면 사용자 글을 부른 화면이
 * 에디터 글을 받고도 그걸 모른다.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const parsed = Number(searchParams.get("limit"));
  const limit = Number.isFinite(parsed) && parsed > 0 ? parsed : 20;

  const rawKind = searchParams.get("kind")?.trim();
  if (rawKind && !KINDS.includes(rawKind as CurationKind)) {
    return NextResponse.json(
      { error: `kind 는 ${KINDS.join(" · ")} 중 하나입니다` },
      { status: 400 },
    );
  }

  try {
    const curations = await getCurations({
      limit,
      category: searchParams.get("category")?.trim() || undefined,
      heroOnly: searchParams.get("hero") === "1",
      kind: (rawKind as CurationKind | undefined) ?? undefined,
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
