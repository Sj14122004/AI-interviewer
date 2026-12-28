import { breaker } from "./breaker";
import { log } from "./logger";

const resend = breaker("resend", { label: "Email" });

// Sends account emails through Resend (resend.com). Set RESEND_API_KEY and
// EMAIL_FROM (an address on a domain verified in Resend) to turn it on.
// Without them, nothing is sent: on your own computer the link is written to
// the server log instead, and on the live site email checks are switched off
// so new accounts can still log in.

export const mailEnabled = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;

// Links always point at APP_URL, never at an address taken from the request,
// so a forged Host header can't send someone's reset link to another site.
export function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return process.env.NODE_ENV === "production" ? null : "http://localhost:3000";
}

type Mail = { to: string; subject: string; text: string; link: string };

const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendMail({ to, subject, text, link }: Mail) {
  if (!mailEnabled()) {
    if (process.env.NODE_ENV !== "production") log.info("email not sent (no RESEND_API_KEY)", { subject, link });
    else log.warn("email not sent: RESEND_API_KEY or EMAIL_FROM is not set", { subject });
    return;
  }

  await resend(() => fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to,
      subject,
      text: `${text}\n\n${link}\n`,
      html: `<p>${escape(text)}</p><p><a href="${escape(link)}">${escape(link)}</a></p>`,
    }),
    signal: AbortSignal.timeout(10_000),
  }).then((r) => {
    if (!r.ok) throw Object.assign(new Error(`Resend answered ${r.status}`), { status: r.status });
    return r;
  }));
}
