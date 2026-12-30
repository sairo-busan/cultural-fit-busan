import { setRequestLocale } from "next-intl/server";
import { routing, type Locale } from "@/i18n/routing";
import { BackHeader } from "./BackHeader";

/**
 * 개인정보처리방침. 스토어 등록에 공개 URL 이 필요해 화면 하나로 둔다
 * (Play 는 필수 입력 항목이다).
 *
 * 문구를 `messages/` 에 넣지 않은 이유 — 문단이 길고 이 화면에서만 쓴다.
 * 번역 키로 쪼개면 문장 사이 맥락이 끊겨 법적 문구를 고치기 어려워진다.
 */

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * 외부 서비스의 개인정보처리방침 (유나 요청 12/24). 두 주소 모두 접속 확인했다.
 * 카카오는 카카오맵 API 전용 방침을 따로 공개하지 않아 회사 방침으로 건다.
 */
const EXTERNAL_POLICIES = [
  { label: "Google · YouTube 개인정보처리방침", href: "https://policies.google.com/privacy" },
  { label: "카카오 개인정보처리방침", href: "https://www.kakaocorp.com/etc/privacypolicy" },
];

const EXTERNAL_POLICIES_EN = [
  { label: "Google / YouTube Privacy Policy", href: "https://policies.google.com/privacy" },
  { label: "Kakao Privacy Policy", href: "https://www.kakaocorp.com/etc/privacypolicy" },
];

type Section = {
  h: string;
  p: string[];
  /** 문단 뒤에 붙는 바깥 링크. 없으면 안 그린다 */
  links?: { label: string; href: string }[];
};

type Policy = { title: string; updated: string; sections: Section[] };

const CONTACT = "sairo.guide@gmail.com";
const OFFICER_KO = "SAIRO 팀";
const OFFICER_EN = "SAIRO team";
const UPDATED = "2026-12-30";

const KO: Policy = {
  title: "개인정보처리방침",
  updated: `최종 수정일 ${UPDATED}`,
  sections: [
    {
      h: "수집하는 정보",
      p: [
        "SAIRO 는 현재 별도의 회원가입 없이 서비스를 이용할 수 있으며, 이용자를 식별할 수 있는 정보를 수집하지 않습니다.",
        "이름 · 연락처 · 이메일 · 계정 · 기기 식별자 · 위치를 요구하지 않으며, 서버에 저장하지도 않습니다.",
      ],
    },
    {
      h: "기기에 저장되는 것",
      p: [
        "취향 진단 결과, 여행 조건, 저장한 장소 목록은 이용자의 기기 안(브라우저 저장소)에만 남습니다. 이 목록 자체를 서버에 올려 두지 않습니다.",
        "다만 저장 탭에서 저장한 곳을 보여주려면 그 장소의 번호를 SAIRO 서버에 보내 장소 정보를 받아옵니다. 자세한 내용은 아래 「네트워크 통신」을 봐주세요.",
        "앱을 삭제하거나 브라우저 저장소를 비우면 함께 사라집니다.",
      ],
    },
    {
      h: "네트워크 통신",
      p: [
        "장소 목록 · 장소 상세 · 날씨를 받기 위해 SAIRO 서버에 요청을 보냅니다. 이 요청에는 이용자를 식별하는 값이 들어가지 않습니다.",
        "저장 탭을 열면 기기에 저장해 둔 장소 번호를 SAIRO 서버에 보내 그 장소들의 정보를 받습니다. 보내는 것은 장소 번호뿐이며, 이름 · 계정 · 기기 식별자처럼 이용자를 가리키는 값은 함께 보내지 않습니다. 이 응답은 공용 캐시에 두지 않습니다.",
        "SAIRO 서버는 한국관광공사 TourAPI, 기상청 단기예보 조회서비스, 소상공인시장진흥공단 상가(상권)정보에서 공개 정보를 받아 전달합니다.",
        "SAIRO 서버를 운영하는 호스팅 서비스(Vercel)의 요청 기록에는 요청 주소와 접속 IP 가 일정 기간 남을 수 있습니다. 저장 탭 요청의 주소에는 장소 번호가 들어갑니다. SAIRO 는 이 기록을 따로 내려받거나 분석하지 않으며, 다른 정보와 연결하지 않습니다.",
      ],
    },
    {
      h: "외부 서비스 연결",
      p: [
        "영상과 지도는 이용자의 기기가 아래 서비스에 직접 연결해 불러옵니다. 이때 기기의 IP 주소와 브라우저 정보가 해당 서비스에 전달될 수 있습니다.",
        "유튜브(YouTube · Google) — 영상 재생에 사용합니다. 재생을 누르기 전에는 플레이어를 만들지 않으며, 유튜브의 개인정보 보호 강화 모드(youtube-nocookie.com)를 사용합니다. 다만 영상 목록을 볼 때 썸네일은 재생 전에도 유튜브에서 바로 불러옵니다.",
        "카카오 지도(Kakao Maps) — 지도 표시에 사용합니다. 지도가 있는 화면에서 지도 SDK 를 내려받습니다.",
        "SAIRO 는 이 연결로 오가는 정보를 받지 않습니다. 각 서비스가 전달받은 정보는 그 서비스의 개인정보처리방침을 따릅니다.",
      ],
      links: EXTERNAL_POLICIES,
    },
    {
      h: "제3자 제공과 광고",
      p: [
        "SAIRO 가 제3자에게 제공하거나 판매하는 개인정보는 없습니다. 위 「외부 서비스 연결」은 이용자의 기기가 그 서비스에 직접 접속하는 것이며, SAIRO 가 이용자의 정보를 그쪽에 넘기는 것이 아닙니다.",
        "광고를 싣지 않으며, 광고 식별자나 분석 도구를 넣지 않습니다. 위 「외부 서비스 연결」의 유튜브 · 카카오 지도는 각자의 방침에 따라 동작합니다.",
      ],
    },
    {
      h: "권한",
      p: [
        "앱은 인터넷 연결 권한만 사용합니다. 위치 · 카메라 · 연락처 · 저장소 권한을 요구하지 않습니다.",
      ],
    },
    {
      h: "아동의 개인정보",
      p: ["수집하는 개인정보가 없어 연령과 무관하게 동일하게 동작합니다."],
    },
    {
      h: "개인정보 보호책임자와 문의",
      p: [
        `개인정보 보호책임자: ${OFFICER_KO}`,
        `개인정보 처리에 관한 문의는 ${CONTACT} 로 보내주세요.`,
      ],
    },
  ],
};

const EN: Policy = {
  title: "Privacy Policy",
  updated: `Last updated ${UPDATED}`,
  sections: [
    {
      h: "Information we collect",
      p: [
        "You can currently use SAIRO without signing up, and we collect no information that identifies you.",
        "We do not ask for your name, contact details, email, account, device identifier, or location, and we store none of them on our servers.",
      ],
    },
    {
      h: "What stays on your device",
      p: [
        "Your travel type, trip conditions, and your list of saved places are kept only in your device's browser storage. We do not upload that list to our servers.",
        "To show your saved places, however, the app sends their place numbers to the SAIRO server to fetch each place's details. See \u201cNetwork requests\u201d below.",
        "Deleting the app or clearing browser storage removes them.",
      ],
    },
    {
      h: "Network requests",
      p: [
        "The app calls the SAIRO server to load places, place details, and weather. These requests carry no value that identifies you.",
        "When you open the Saved tab, the app sends the place numbers stored on your device to the SAIRO server to fetch those places' details. Only the place numbers are sent \u2014 no name, account, or device identifier goes with them. These responses are not kept in any shared cache.",
        "The SAIRO server relays public data from the Korea Tourism Organization (TourAPI), the Korea Meteorological Administration short-term forecast service, and the Korea SMEs and Startups Agency commercial district dataset.",
        "The hosting provider that runs the SAIRO server (Vercel) may keep request logs for a period of time; those logs hold the request URL and the originating IP address, and the Saved tab's request URL contains place numbers. SAIRO does not download, analyse, or combine those logs with anything else.",
      ],
    },
    {
      h: "Connections to other services",
      p: [
        "Videos and maps are loaded by your device connecting directly to the services below. Those services may receive your device's IP address and browser information.",
        "YouTube (Google) \u2014 video playback. No player is created until you press play, and we use YouTube's privacy-enhanced mode (youtube-nocookie.com). Thumbnails, however, are loaded straight from YouTube while you browse a video list, before any playback.",
        "Kakao Maps \u2014 map display. The map SDK is downloaded on screens that show a map.",
        "SAIRO does not receive anything exchanged over these connections. What each service receives is governed by that service's own privacy policy.",
      ],
      links: EXTERNAL_POLICIES_EN,
    },
    {
      h: "Third parties and advertising",
      p: [
        "SAIRO does not share or sell any personal data to third parties. The connections listed under \u201cConnections to other services\u201d above are made by your device directly to those services; SAIRO does not pass your information to them.",
        "The app carries no advertising and includes no advertising identifiers or analytics tools. YouTube and Kakao Maps, listed under \u201cConnections to other services\u201d above, operate under their own policies.",
      ],
    },
    {
      h: "Permissions",
      p: [
        "The app uses only the internet permission. It does not request location, camera, contacts, or storage permissions.",
      ],
    },
    {
      h: "Children's privacy",
      p: ["Since no personal data is collected, the app behaves the same regardless of age."],
    },
    {
      h: "Privacy officer and contact",
      p: [
        `Privacy officer: ${OFFICER_EN}`,
        `For questions about this policy, email ${CONTACT}.`,
      ],
    },
  ],
};

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = (locale as Locale) === "en" ? EN : KO;

  return (
    <div className="mx-auto w-full max-w-screen-sm">
      <BackHeader />
      <div className="screen pb-10 pt-2">
        <h1 className="ds-title-1">{t.title}</h1>
        <p className="ds-caption mt-2 text-sub">{t.updated}</p>

        {t.sections.map((section) => (
          <section key={section.h} className="mt-8">
            <h2 className="ds-title-2">{section.h}</h2>
            {section.p.map((line) => (
              <p key={line} className="ds-body-1 mt-3 text-sub">
                {line}
              </p>
            ))}
            {section.links && (
              <ul className="mt-3">
                {section.links.map((link) => (
                  <li key={link.href} className="ds-body-1 mt-1">
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-ink underline underline-offset-4"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
