import { notFound } from "next/navigation";

/**
 * 영상 목록 실험 화면 — **운영에서는 열리지 않는다.**
 *
 * 홈(`[locale]/home`)은 소피 몫(PR #70)이라 여기에 만들지 않는다. 이 화면은 **팀이
 * 영상 · 장소 추출 결과를 같이 보기 위한 입구**다. 홈이 들어오면 영상 목록 섹션은
 * 거기로 옮기고 이 화면은 지운다.
 *
 * `link-save` 실험과 달리 `LINK_LAB_ENABLED` 하나에만 걸지 않는다 — 그 값이
 * Vercel Preview 에 설정돼 있지 않으면 팀원이 링크를 열었을 때 404 를 본다.
 * `VERCEL_ENV` 는 Vercel 이 알아서 넣어 주므로 따로 설정할 것이 없고,
 * 운영(`production`)은 그대로 막힌다.
 */
function labOpen(): boolean {
  if (process.env.LINK_LAB_ENABLED === "true") return true;
  const env = process.env.VERCEL_ENV;
  // Vercel 밖(로컬 `next dev`)에서는 VERCEL_ENV 가 없다 — 그때는 연다
  return env === undefined || env === "preview" || env === "development";
}

export default function VideosLabLayout({ children }: { children: React.ReactNode }) {
  if (!labOpen()) notFound();
  return children;
}
