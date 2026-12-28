import { OAuth2Client } from "google-auth-library";
import { prisma } from "../db";

const client = new OAuth2Client();

export type GoogleProfile = {
  googleId: string;
  email: string;
  name: string;
};

export class PasswordNeededError extends Error {
  constructor(public email: string) {
    super("You already have an account with this email. Enter its password once to connect Google.");
  }
}

// Checks Google's signature, the expiry and that the token was made for this app.
export async function verifyGoogleCredential(credential: unknown): Promise<GoogleProfile> {
  const audience = process.env.GOOGLE_CLIENT_ID;
  if (!audience) throw new Error("GOOGLE_CLIENT_ID is not set");
  if (typeof credential !== "string") throw new Error("Google credential is missing");

  const ticket = await client.verifyIdToken({ idToken: credential, audience });
  const payload = ticket.getPayload();

  if (!payload?.sub || !payload.email || !payload.email_verified) {
    throw new Error("Google did not return a verified email");
  }

  return {
    googleId: payload.sub,
    email: payload.email,
    name: payload.name || payload.email.split("@")[0]!,
  };
}

export async function signInWithGoogle({ googleId, email, name }: GoogleProfile) {
  const linked = await prisma.user.findUnique({ where: { googleId } });
  if (linked) return linked;

  // Registration doesn't verify emails, so an existing password account is
  // only connected after its password is entered. Otherwise somebody could
  // register your email first and share the account you later open with Google.
  const sameEmail = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
  });
  if (sameEmail) throw new PasswordNeededError(sameEmail.email);

  // Google has already checked the address.
  return prisma.user.create({ data: { googleId, email: email.toLowerCase(), name, emailVerifiedAt: new Date() } });
}

export async function connectGoogle(userId: string, { googleId, email }: GoogleProfile) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  // Only ever connect the Google account with the same email.
  if (user.email.toLowerCase() !== email.toLowerCase()) return;

  await prisma.user.update({
    where: { id: userId },
    data: { googleId, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
  });
}
