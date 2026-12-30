/**
 * 설명란에서 장소를 못 찾았을 때 영상 자체를 읽는다 (서버 전용 — 키를 쓴다).
 *
 * Gemini 에 YouTube 주소를 그대로 넘기면 구글 쪽에서 영상을 프레임·음성으로 받아 모델이 읽는다.
 * 우리가 영상을 내려받지 않으므로 유튜브 약관 문제가 없고, 자막이 없어도 화면에 뜬 글자를 읽는다.
 * 제목 · 설명란 · 댓글에는 접근하지 못한다 — 그쪽은 `linkClues.ts` 몫이다.
 *
 * 비용은 영상 길이에 비례한다(실측 2fps 기준 초당 약 152토큰). 긴 영상은 컷이 느려
 * 1fps 로 낮춰도 손실이 적어 절반만 쓴다.
 */

const MODEL = "gemini-3.5-flash-lite";
const TIMEOUT_MS = 120_000;
/** 이 길이를 넘으면 영상을 읽지 않는다 — 1시간이면 100원을 넘는다 */
export const VIDEO_SCAN_MAX_SECONDS = 600;
/** 컷이 빠른 숏폼만 초당 2장을 본다 */
const FAST_CUT_SECONDS = 120;

export type VideoPlace = {
  name: string;
  startSec: number;
  evidence: "sign" | "overlay" | "speech" | "guess";
};

export type VideoScan = {
  region: string;
  places: VideoPlace[];
  /** 실험 기록용 — 과금 구조 검토에 쓴다 */
  usage: { tokensIn: number; tokensOut: number; ms: number; fps: number; found: number };
};

const SCHEMA = {
  type: "OBJECT",
  properties: {
    isTravelVideo: { type: "BOOLEAN", description: "실제 장소를 방문하는 여행·맛집 영상인지" },
    region: { type: "STRING", description: "영상의 주된 지역. 시/군/구까지. 모르면 빈 문자열" },
    places: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING", description: "상호명. 화면에 나온 표기 그대로" },
          kind: { type: "STRING", enum: ["place", "event", "route", "unknown"] },
          startSec: { type: "INTEGER", description: "처음 등장한 시점(초)" },
          evidence: { type: "STRING", enum: ["sign", "overlay", "speech", "guess"] },
        },
        required: ["name", "kind", "startSec", "evidence"],
      },
    },
  },
  required: ["isTravelVideo", "region", "places"],
} as const;

const PROMPT = `이 영상에 실제로 등장하는 장소를 추출해라.

규칙:
- 영상에 보이거나 들린 것만 적는다. 추측이면 evidence 를 "guess" 로 둔다.
- 간판·메뉴판·편집 자막에 적힌 글자를 우선한다. 표기를 바꾸지 말고 화면에 나온 그대로 적는다.
- 같은 장소가 여러 번 나오면 한 번만, 처음 등장한 시점으로 적는다.
- 등장 순서(startSec 오름차순)가 코스 순서다.
- 축제·행사는 kind "event", 드라이브코스·산책로처럼 경로인 것은 "route" 로 분류한다.
- 화면 구석이나 제목 아래에 작은 글씨로 여러 줄 나열된 가게 이름 목록이 있으면 그것도 빠짐없이 읽는다. 영상 끝부분에 나오는 경우가 많다.
- 도시 이름이나 지역 이름 자체는 장소로 넣지 않는다. 가게·시설·명소만 넣는다.
- 장소명을 하나도 확신할 수 없으면 억지로 만들지 말고 빈 배열을 반환한다.`;

type RawPlace = VideoPlace & { kind: string };

/** 쿼터(429)·과부하(503)는 잠깐 뒤 풀린다. 그 외 상태는 다시 보내도 같다 */
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const MAX_ATTEMPTS = 3;

async function post(body: unknown, key: string): Promise<Response> {
  let res!: Response;
  for (let attempt = 1; ; attempt++) {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (res.ok || !RETRYABLE.has(res.status) || attempt >= MAX_ATTEMPTS) return res;
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
}

/**
 * 영상에서 장소 이름을 뽑는다. 키가 없거나 길이를 모르거나 너무 긴 영상이면 `null`.
 * 던지지 않는다 — 폴백 경로라 실패해도 설명란 결과를 그대로 쓰면 된다.
 */
export async function scanVideo(videoId: string, seconds: number | null): Promise<VideoScan | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  /*
    길이를 모르면 부르지 않는다 (소피 리뷰 #76). `null` 은 「짧다」가 아니라
    「못 알아냈다」다 — 유튜브 응답 실패 · 라이브 · 하루를 넘는 영상에서 나온다.
    통과시키면 상한이 있으나 마나이고, 한 건에 3,890원이 나간다.
  */
  if (seconds === null || seconds > VIDEO_SCAN_MAX_SECONDS) return null;

  const fps = seconds <= FAST_CUT_SECONDS ? 2 : 1;
  const body = {
    contents: [
      {
        role: "user",
        parts: [
          {
            fileData: { fileUri: `https://www.youtube.com/watch?v=${videoId}` },
            ...(fps === 2 ? { videoMetadata: { fps } } : {}),
          },
          { text: PROMPT },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: SCHEMA,
      temperature: 0,
      // thinking 토큰도 출력으로 과금된다. 껐을 때 정확도 손실은 없었다
      thinkingConfig: { thinkingLevel: "low" },
    },
  };

  const started = Date.now();
  try {
    const res = await post(body, key);
    if (!res.ok) {
      console.error("[geminiVideo]", res.status);
      return null;
    }

    const json = await res.json();
    const text: string = (json.candidates?.[0]?.content?.parts ?? [])
      .map((p: { text?: string }) => p.text ?? "")
      .join("");
    const parsed = JSON.parse(text) as { region?: string; places?: RawPlace[] };

    // 축제 · 경로는 장소 한 곳으로 안 떨어진다. 지금은 고정 장소만 쓴다
    const places = (parsed.places ?? [])
      .filter((p) => p.kind === "place" && p.name)
      .map(({ name, startSec, evidence }) => ({ name, startSec, evidence }));

    return {
      region: parsed.region ?? "",
      places,
      usage: {
        found: places.length,
        tokensIn: json.usageMetadata?.promptTokenCount ?? 0,
        tokensOut:
          (json.usageMetadata?.candidatesTokenCount ?? 0) + (json.usageMetadata?.thoughtsTokenCount ?? 0),
        ms: Date.now() - started,
        fps,
      },
    };
  } catch (error) {
    console.error("[geminiVideo]", error);
    return null;
  }
}
