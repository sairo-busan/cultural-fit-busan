import { apiUrl } from "@/lib/apiBase";
import { VideoDetailContent } from "./VideoDetailContent";

/**
 * 영상 상세 (FE-FEAT-021 Step 6).
 *
 * 앱 빌드(정적 export)에서만 영상 수만큼 페이지를 미리 만든다 — `place/[id]` 와
 * 같은 규칙이다. 빌드 뒤에 큐레이션에 넣은 영상은 앱에 페이지가 없으니, 영상을
 * 늘리면 앱을 다시 빌드한다.
 */
export async function generateStaticParams() {
  if (process.env.BUILD_TARGET !== "app") return [];

  const res = await fetch(apiUrl("/api/videos?limit=50"));
  if (!res.ok) throw new Error(`영상 목록을 받지 못했습니다: ${res.status}`);

  const videos = (await res.json()) as { videoId: string }[];
  return videos.map((video) => ({ id: video.videoId }));
}

export default function VideoDetailPage() {
  return <VideoDetailContent />;
}
