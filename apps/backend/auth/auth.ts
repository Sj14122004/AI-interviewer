import crypto from "crypto";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { forget } from "../cache";
import { prisma } from "../db";
import { defineJob, enqueue } from "../jobs";
import { log } from "../logger";
import { appUrl, mailEnabled, sendMail } from "../mailer";
import { checkLock, clearFailures, recordFailure } from "../security";
import { burnTime, hashPassword, needsRehash, verifyPassword } from "./password";

const JWT_SECRET = process.env.JWT_SECRET!;
const SESSION_DAYS = 7;
export const SESSION_COOKIE = "session";

type SessionUser = { id: string; name: string; email: string; sessionVersion: number };

// Shown to the person, so it says what to do next.
export class AuthError extends Error {
  constructor(message: string, public status = 400, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

export function createSession(user: SessionUser) {
  return {
    token: jwt.sign({ userId: user.id, v: user.sessionVersion }, JWT_SECRET, {
      expiresIn: `${SESSION_DAYS}d`,
    }),
    user: { name: user.name, email: user.email },
  };
}

// The sign-in lives in a cookie that page scripts can't read, so a script
// injected into the site couldn't steal it.
export function setSessionCookie(req: Request, res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: req.secure,
    sameSite: "lax",
    path: "/api",
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(req: Request, res: Response) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: req.secure, sameSite: "lax", path: "/api" });
}

// Sends the session cookie and returns what the website may see.
export function signedIn(req: Request, res: Response, user: SessionUser) {
  const { token, user: visible } = createSession(user);
  setSessionCookie(req, res, token);
  return { success: true, user: visible };
}

const findByEmail = (email: string) =>
  prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });

// ---- Single-use email links ----

type LinkKind = "verify" | "reset";
const LINK_MINUTES: Record<LinkKind, number> = { verify: 24 * 60, reset: 30 };
const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

async function createLink(userId: string, kind: LinkKind) {
  const token = crypto.randomBytes(32).toString("base64url");
  // Only the newest link of each kind works.
  await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId, kind, usedAt: null } }),
    prisma.authToken.create({
      data: {
        userId,
        kind,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + LINK_MINUTES[kind] * 60 * 1000),
      },
    }),
  ]);
  return token;
}

// Marks the link used and returns its user, or throws if it is unknown,
// used or expired. Two clicks at once can't both succeed.
async function useLink(token: string, kind: LinkKind) {
  const tokenHash = hashToken(token);
  const link = await prisma.authToken.findUnique({ where: { tokenHash } });
  if (!link || link.kind !== kind || link.usedAt || link.expiresAt < new Date()) {
    throw new AuthError("This link has expired or was already used. Ask for a new one.");
  }
  const { count } = await prisma.authToken.updateMany({
    where: { id: link.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (count === 0) throw new AuthError("This link has expired or was already used. Ask for a new one.");
  return link.userId;
}

async function emailLink(user: { id: string; email: string }, kind: LinkKind) {
  const base = appUrl();
  if (!base) {
    log.warn("email link not sent: APP_URL is not set", { kind });
    return;
  }
  const token = await createLink(user.id, kind);
  const link =
    kind === "verify" ? `${base}/verify-email?token=${token}` : `${base}/reset-password?token=${token}`;

  await sendMail(
    kind === "verify"
      ? {
          to: user.email,
          subject: "Confirm your email for AI Interviewer",
          text: "Open this link to confirm your email and log in. It works for 24 hours.",
          link,
        }
      : {
          to: user.email,
          subject: "Reset your AI Interviewer password",
          text: "Open this link to choose a new password. It works for 30 minutes. If you didn't ask for this, ignore this email.",
          link,
        }
  );
}

// Email is sent by the job queue after the response, so a slow mail service
// doesn't hold up the page, and a failed send is tried again later. Each try
// makes a fresh link; the job itself holds no link.
defineJob("email-link", async ({ userId, kind }: { userId: string; kind: LinkKind }) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;
  if (kind === "verify" && user.emailVerifiedAt) return;
  await emailLink(user, kind);
});

function emailLater(user: { id: string }, kind: LinkKind) {
  enqueue("email-link", { userId: user.id, kind }).catch((error) =>
    log.error("email could not be queued", { kind, error })
  );
}

// ---- Accounts ----

export async function registerUser(name: string, email: string, password: string) {
  if (await findByEmail(email)) {
    throw new AuthError("An account with this email already exists. Log in instead.", 409);
  }

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: await hashPassword(password),
      // Without an email service the address can't be checked, so it counts as checked.
      emailVerifiedAt: mailEnabled() ? null : new Date(),
    },
  });
  log.info("audit", { event: "account_created", userId: user.id });

  if (!user.emailVerifiedAt) {
    emailLater(user, "verify");
    return { user, verifyNeeded: true };
  }
  return { user, verifyNeeded: false };
}

export async function loginUser(email: string, password: string) {
  await checkLock(email);

  const user = await findByEmail(email);
  if (!user?.password) {
    if (!user) await burnTime(password);
    await recordFailure(email);
    log.info("audit", { event: "login_failed", userId: user?.id });
    throw new AuthError(
      user ? "This account uses Google. Choose Continue with Google." : "Invalid email or password",
      401
    );
  }

  if (!(await verifyPassword(password, user.password))) {
    await recordFailure(email);
    log.info("audit", { event: "login_failed", userId: user.id });
    throw new AuthError("Invalid email or password", 401);
  }

  await clearFailures(email);

  if (needsRehash(user.password)) {
    await prisma.user.update({ where: { id: user.id }, data: { password: await hashPassword(password) } });
  }

  if (!user.emailVerifiedAt && mailEnabled()) {
    emailLater(user, "verify");
    throw new AuthError(
      "Confirm your email first. We've sent you a new link.",
      403,
      { verifyNeeded: true }
    );
  }

  log.info("audit", { event: "login", userId: user.id });
  return user;
}

export async function requestPasswordReset(email: string) {
  const user = await findByEmail(email);
  // The answer is the same either way, so it doesn't reveal who has an account.
  if (user) {
    emailLater(user, "reset");
    log.info("audit", { event: "password_reset_requested", userId: user.id });
  }
}

export async function resendVerification(email: string) {
  const user = await findByEmail(email);
  if (user && !user.emailVerifiedAt) emailLater(user, "verify");
}

export async function resetPassword(token: string, password: string) {
  const userId = await useLink(token, "reset");
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      password: await hashPassword(password),
      // A new version signs out every device that had the old password.
      sessionVersion: { increment: 1 },
      // Opening the emailed link proves the address works.
      emailVerifiedAt: new Date(),
    },
  });
  await forget(sessionKey(user.id));
  await clearFailures(user.email);
  log.info("audit", { event: "password_reset", userId: user.id });
  return user;
}

export async function verifyEmail(token: string) {
  const userId = await useLink(token, "verify");
  const user = await prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  log.info("audit", { event: "email_verified", userId: user.id });
  return user;
}

export const sessionKey = (userId: string) => `session-version:${userId}`;
