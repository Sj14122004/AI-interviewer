import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { Server } from "http";

// Runs the real app against a test database. Set TEST_DATABASE_URL to a
// database you can throw away (CI starts one); without it these are skipped,
// so they never touch the database in apps/backend/.env.
const TEST_DB = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DB)("API against a test database", () => {
  let server: Server;
  let base = "";
  let prisma: typeof import("../db").prisma;
  const email = `it-${Date.now()}@example.com`;
  let ip = 0;
  // Each request comes from its own address, so rate limits don't interfere.
  const call = (path: string, init: RequestInit = {}) =>
    fetch(base + path, {
      ...init,
      headers: { "x-real-ip": `10.99.0.${++ip % 250}`, ...(init.headers as Record<string, string>) },
    });
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    call(path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DB;
    process.env.TRUST_PROXY = "vercel";
    process.env.JWT_SECRET ||= "integration-test-secret";
    ({ prisma } = await import("../db"));
    const { app } = await import("../index");
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    base = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}/api/v1`;
  });

  afterAll(async () => {
    await prisma?.user.deleteMany({ where: { email } });
    server?.close();
  });

  test("health checks answer", async () => {
    expect((await call("/health")).status).toBe(200);
    const ready = await call("/health/ready");
    expect(ready.status).toBe(200);
    expect((await ready.json()).checks.database).toBe("ok");
  });

  test("every response has a request ID and security headers", async () => {
    const res = await call("/reviews", { headers: { "x-request-id": "test-request-0001" } });
    expect(res.headers.get("x-request-id")).toBe("test-request-0001");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-powered-by")).toBeNull();
  });

  test("register, cookie session, me, logout", async () => {
    const reg = await post("/auth/register", { name: "Integration Test", email, password: "Integration-1" });
    expect(reg.status).toBe(201);
    const cookie = reg.headers.get("set-cookie")!.split(";")[0]!;
    expect(cookie.startsWith("session=")).toBe(true);
    expect(reg.headers.get("set-cookie")).toContain("HttpOnly");

    const me = await call("/auth/me", { headers: { cookie } });
    expect(me.status).toBe(200);
    expect((await me.json()).user.email).toBe(email);

    expect((await call("/auth/me")).status).toBe(401);
  });

  test("wrong password is refused, right one works", async () => {
    expect((await post("/auth/login", { email, password: "wrong-password" })).status).toBe(401);
    const ok = await post("/auth/login", { email: email.toUpperCase(), password: "Integration-1" });
    expect(ok.status).toBe(200);
    expect(JSON.stringify(await ok.json())).not.toContain("token");
  });

  test("bodies are checked", async () => {
    expect((await post("/auth/login", { email: { not: "" }, password: "x" })).status).toBe(400);
    const bad = await post("/auth/register", { name: "X", email: "not-an-email", password: "Integration-1" });
    expect(bad.status).toBe(400);
  });

  test("other websites can't send changes", async () => {
    const res = await post("/auth/logout", {}, { origin: "https://evil.example", "sec-fetch-site": "cross-site" });
    expect(res.status).toBe(403);
  });

  test("private routes need a session", async () => {
    expect((await call("/interviews/history")).status).toBe(401);
    expect((await call("/interviews/scores")).status).toBe(401);
  });

  test("metrics are hidden without the token", async () => {
    expect((await call("/metrics")).status).toBe(404);
  });

  test("browser errors are accepted", async () => {
    expect((await post("/client-errors", { detail: "TypeError: test", page: "/home" })).status).toBe(204);
    expect((await post("/client-errors", { detail: "x", page: "not a path" })).status).toBe(400);
  });

  test("unknown routes get a plain 404", async () => {
    const res = await call("/does-not-exist");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ success: false, message: "Route not found" });
  });
});
