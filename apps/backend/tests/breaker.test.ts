import { expect, test } from "bun:test";
import { breaker, openBreakers, ServiceDownError } from "../breaker";

const fail = (status?: number) => () => Promise.reject(Object.assign(new Error("down"), { status }));
const ok = () => Promise.resolve("ok");

test("opens after repeated outages and fails fast while open", async () => {
  const run = breaker("t1", { label: "Test", failures: 3, openSeconds: 60 });
  for (let i = 0; i < 3; i++) await expect(run(fail(503))).rejects.toThrow("down");
  expect(openBreakers()).toContain("t1");
  let called = false;
  await expect(run(async () => { called = true; return 1; })).rejects.toBeInstanceOf(ServiceDownError);
  expect(called).toBe(false);
});

test("a caller's mistake, such as 404, doesn't count as an outage", async () => {
  const run = breaker("t2", { label: "Test", failures: 2 });
  for (let i = 0; i < 5; i++) await expect(run(fail(404))).rejects.toThrow("down");
  expect(await run(ok)).toBe("ok");
});

test("after the pause one test call closes it again", async () => {
  const run = breaker("t3", { label: "Test", failures: 1, openSeconds: 0.05 });
  await expect(run(fail())).rejects.toThrow("down");
  await expect(run(ok)).rejects.toBeInstanceOf(ServiceDownError);
  await Bun.sleep(80);
  expect(await run(ok)).toBe("ok");
  expect(openBreakers()).not.toContain("t3");
});

test("a failed test call opens it again at once", async () => {
  const run = breaker("t4", { label: "Test", failures: 3, openSeconds: 0.05 });
  for (let i = 0; i < 3; i++) await expect(run(fail(500))).rejects.toThrow();
  await Bun.sleep(80);
  await expect(run(fail(500))).rejects.toThrow("down");
  await expect(run(ok)).rejects.toBeInstanceOf(ServiceDownError);
});
