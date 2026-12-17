import { expect, test } from "bun:test";
import { applyBug, pickFiles, type SourceFile } from "../codeRound";

const lines = Array.from({ length: 30 }, (_, i) => `  const value${i + 1} = ${i + 1};`);
const files: SourceFile[] = [{ repo: "shop", path: "src/cart.ts", url: "", lines }];
const plan = {
  file: 1,
  startLine: 5,
  endLine: 24,
  bugLine: 10,
  originalLine: "const value10 = 10;",
  brokenLine: "const value10 = 11;",
};

test("only the chosen line changes, and it keeps its indentation", () => {
  const { lines: shown, originalLine } = applyBug(files, plan)!;
  const changed = shown.flatMap((line, i) => (line === lines[i + 4] ? [] : [i + 5]));

  expect(shown.length).toBe(20);
  expect(changed).toEqual([10]);
  expect(shown[5]).toBe("  const value10 = 11;");
  expect(originalLine).toBe("  const value10 = 10;");
  expect(files[0]!.lines[9]).toBe("  const value10 = 10;");
});

test("a plan that doesn't match the real file is refused", () => {
  for (const bad of [
    { originalLine: "const invented = 1;" },
    { brokenLine: plan.originalLine },
    { brokenLine: "a\nb" },
    { brokenLine: " " },
    { bugLine: 25 },
    { file: 2 },
    { endLine: 31 },
    { endLine: 10 },
  ]) {
    expect(applyBug(files, { ...plan, ...bad })).toBeNull();
  }
});

test("source files are picked, and used, generated and config files are not", () => {
  const entry = (path: string, size = 3000) => ({ path, size, type: "blob" });
  const picked = pickFiles(
    [
      entry("src/cart.ts"),
      entry("src/used.ts"),
      entry("src/huge.ts", 90000),
      entry("README.md"),
      entry("node_modules/a/index.js"),
      entry("dist/app.js"),
      entry("vite.config.ts"),
      entry("backend/config/auth.php"),
      entry("src/cart.test.ts"),
      { path: "src", type: "tree" } as any,
    ],
    new Set(["src/used.ts"]),
    10
  );

  expect(picked.map((file) => file.path)).toEqual(["src/cart.ts"]);
});
