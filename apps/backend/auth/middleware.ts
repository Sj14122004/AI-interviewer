import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { cached } from "../cache";
import { prisma } from "../db";
import { SESSION_COOKIE, sessionKey, setSessionCookie } from "./auth";

const JWT_SECRET = process.env.JWT_SECRET as string;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined");
}

export interface AuthRequest extends Request {
  userId?: string;
}

export function readCookie(req: Request, name: string) {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === name) return decodeURIComponent(part.slice(at + 1).trim());
  }
  return undefined;
}

// Read at most once a minute per account. A password reset clears it, so
// old sessions stop working straight away on this copy of the server.
const currentVersion = (userId: string) =>
  cached(sessionKey(userId), 60, async () => {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { sessionVersion: true } });
    return user ? user.sessionVersion : null;
  });

const deny = (res: Response, message = "Authentication required") =>
  res.status(401).json({ success: false, message });

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const cookie = readCookie(req, SESSION_COOKIE);
  const header = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : undefined;
  const token = cookie || header;
  if (!token) return deny(res);

  let decoded: jwt.JwtPayload;
  try {
    const value = jwt.verify(token, JWT_SECRET);
    if (typeof value === "string" || typeof value.userId !== "string") return deny(res, "Invalid token");
    decoded = value;
  } catch {
    return deny(res, "Invalid or expired token");
  }

  try {
    const version = await currentVersion(decoded.userId);
    // Sessions made before session versions existed carry none and count as 0.
    if (version === null || (decoded.v ?? 0) !== version) return deny(res, "Please log in again.");
  } catch (error) {
    return next(error);
  }

  // Browsers signed in before the cookie existed send the old token once;
  // they get the cookie, and the website then forgets the old token.
  if (!cookie && header) {
    setSessionCookie(req, res, token);
    res.setHeader("X-Session-Moved", "1");
  }

  req.userId = decoded.userId;
  next();
}
