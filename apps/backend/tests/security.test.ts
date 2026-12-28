import { expect, test } from "bun:test";
import bcrypt from "bcrypt";
import { hashPassword, needsRehash, verifyPassword } from "../auth/password";
import { count, peek, resetCount } from "../cache";
import { githubUsername, schemas } from "../validation";

test("GitHub links and usernames become a username", () => {
  expect(githubUsername("octocat")).toBe("octocat");
  expect(githubUsername(" https://github.com/octocat/ ")).toBe("octocat");
  expect(githubUsername("www.github.com/my-name")).toBe("my-name");
  expect(githubUsername("https://evil.example/octocat")).toBeNull();
  expect(githubUsername("../../users")).toBeNull();
  expect(githubUsername("bad--name")).toBeNull();
});

test("request bodies only accept plain values", () => {
  expect(schemas.login.safeParse({ email: { not: "" }, password: "x" }).success).toBe(false);
  expect(schemas.interview.safeParse({ interviewId: { not: "x" } }).success).toBe(false);
  const login = schemas.login.parse({ email: " Asha@Example.COM ", password: "x" });
  expect(login.email).toBe("asha@example.com");
  expect(schemas.register.safeParse({ name: "A", email: "a@b.co", password: "short" }).success).toBe(false);
  expect(schemas.transcribe.parse({ interviewId: crypto.randomUUID(), line: "abc" }).line).toBeUndefined();
});

test("new passwords use Argon2id and old bcrypt ones still verify", async () => {
  const hash = await hashPassword("Check-12345");
  expect(hash.startsWith("$argon2id$")).toBe(true);
  expect(await verifyPassword("Check-12345", hash)).toBe(true);
  expect(await verifyPassword("wrong", hash)).toBe(false);

  const old = await bcrypt.hash("Check-12345", 4);
  expect(await verifyPassword("Check-12345", old)).toBe(true);
  expect(needsRehash(old)).toBe(true);
  expect(needsRehash(hash)).toBe(false);
});

test("counters count within their window", async () => {
  const key = `test:${Math.random()}`;
  expect((await count(key, 60)).count).toBe(1);
  expect((await count(key, 60)).count).toBe(2);
  expect(await peek(key)).toBe(2);
  await resetCount(key);
  expect(await peek(key)).toBe(0);
});
