export type HeroCard = {
  id: string;
  title: string;
  image?: string;
  placeCount?: number;
  category?: string;
  summary?: string;
  author?: string;
};

export const HERO_MOCK: HeroCard[] = [
  {
    id: "market",
    title: "시장에서는\n이렇게 먹어요",
    placeCount: 14,
    category: "부산 시장",
    summary: "주문법부터 자리 잡는 법까지",
    author: "SAIRO 에디터",
  },
  {
    id: "yeongdo-cafe",
    title: "영도 바다 보이는\n카페 6곳",
    placeCount: 6,
    category: "부산 카페",
    summary: "창가 자리 잡는 시간까지",
    author: "@영도토박이",
  },
  {
    id: "gwangalli-walk",
    title: "해 질 녘\n광안리 걷기",
    placeCount: 5,
    category: "바다 · 산책",
    summary: "노을 시간에 맞춰 걷는 5km",
    author: "@바다러너",
  },
];
