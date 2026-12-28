import bcrypt from "bcrypt";

// New passwords are stored with Argon2id. Accounts made before this change
// still hold bcrypt hashes: they keep working, and are moved to Argon2id the
// next time their owner logs in.

const ARGON2 = { algorithm: "argon2id", memoryCost: 19456, timeCost: 2 } as const;

export const hashPassword = (password: string) => Bun.password.hash(password, ARGON2);

export async function verifyPassword(password: string, hash: string) {
  if (hash.startsWith("$2")) return bcrypt.compare(password, hash);
  return Bun.password.verify(password, hash);
}

export const needsRehash = (hash: string) => !hash.startsWith("$argon2id$");

// Compared against when an email has no account, so a wrong email takes as
// long as a wrong password and the timing doesn't reveal who has an account.
let dummy: Promise<string> | undefined;
export async function burnTime(password: string) {
  dummy ??= hashPassword("not-a-real-password");
  await Bun.password.verify(password, await dummy).catch(() => false);
}
