import https from "https";

// On Vercel the voice services are reached at internal addresses
// (*.vercel-infra.com) whose certificate is signed by Vercel's own authority,
// which the server doesn't know. Only those addresses skip the check; every
// other call (Claude, Google, GitHub) is checked as normal.
const internal = new https.Agent({ rejectUnauthorized: false });

export function voiceAgent(url: string) {
  return new URL(url).hostname.endsWith(".vercel-infra.com") ? { httpsAgent: internal } : {};
}
