// Each page gets its own browser-tab title. Pages behind sign-in, and pages
// opened from emailed links, ask search engines not to index them.

const SITE = "AI Interviewer";
const HOME_TITLE = "AI Interviewer: practise technical interviews out loud";

const TITLES: [RegExp, string][] = [
  [/^\/$/, HOME_TITLE],
  [/^\/login$/, "Log in"],
  [/^\/register$/, "Create an account"],
  [/^\/forgot-password$/, "Reset your password"],
  [/^\/reset-password$/, "Choose a new password"],
  [/^\/verify-email$/, "Confirm your email"],
  [/^\/faq$/, "Questions and answers"],
  [/^\/contact$/, "Contact"],
  [/^\/home$/, "Home"],
  [/^\/interview$/, "Set up an interview"],
  [/^\/interview\/[^/]+$/, "Interview"],
  [/^\/result\/[^/]+$/, "Your result"],
  [/^\/analytics$/, "Analytics"],
  [/^\/analytics\/[^/]+$/, "Interview report"],
  [/^\/conversation-history$/, "History"],
  [/^\/conversation-history\/[^/]+$/, "Transcript"],
];

const PUBLIC = /^\/(|login|register|forgot-password|faq|contact)$/;

export function applyPageMeta(pathname: string) {
  const match = TITLES.find(([pattern]) => pattern.test(pathname));
  const name = match?.[1] ?? "Page not found";
  document.title = name === HOME_TITLE ? HOME_TITLE : `${name} | ${SITE}`;

  let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  const index = match && PUBLIC.test(pathname);
  if (index) {
    robots?.remove();
    return;
  }
  if (!robots) {
    robots = document.createElement("meta");
    robots.name = "robots";
    document.head.append(robots);
  }
  robots.content = "noindex";
}
