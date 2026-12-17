import { expect, test } from "bun:test";
import { classifyAnswer } from "../answerIntent";
import { advanceStage } from "../interviewStage";
import { joinWavs, splitForSpeech } from "../kokoro";

test("short commands are recognised", () => {
  expect(classifyAnswer(" Can you repeat the question please?")).toBe("repeat");
  expect(classifyAnswer("I don't know.")).toBe("skip");
  expect(classifyAnswer("I don’t know.")).toBe("skip");
  expect(classifyAnswer("I have no idea, sorry.")).toBe("skip");
});

test("punctuation does not hide unclear audio", () => {
  for (const text of ["", " Yes.", "Okay.", "Thank you."]) {
    expect(classifyAnswer(text)).toBe("unclear");
  }
});

test("command words inside a real answer are ignored", () => {
  expect(
    classifyAnswer("I cached the results so we avoid repeated database queries.")
  ).toBe("answer");
  expect(
    classifyAnswer(
      "With memo we skip rendering the rows that did not change, which keeps long lists fast."
    )
  ).toBe("answer");
});

test("stages run in order and always reach Feedback", () => {
  const seen: string[] = [];
  let state = { stage: "Introduction", count: 0 };

  while (state.stage !== "Feedback") {
    seen.push(state.stage);
    state = advanceStage(state.stage, state.count);
  }

  expect(seen).toEqual([
    "Introduction",
    ...Array(3).fill("Resume"),
    ...Array(2).fill("Broken code"),
    ...Array(8).fill("Technical"),
    ...Array(3).fill("HR"),
  ]);
});

test("long speech is split without losing words", () => {
  const text = "You explained your project clearly and gave good detail. ".repeat(20).trim();
  const parts = splitForSpeech(text);

  expect(parts.length).toBeGreaterThan(1);
  expect(parts.every((part) => part.length <= 280)).toBe(true);
  expect(parts.join(" ")).toBe(text);
});

test("joined audio keeps every sample", () => {
  const wav = (bytes: number) => {
    const buffer = Buffer.alloc(44 + bytes, 1);
    buffer.write("RIFF", 0);
    buffer.writeUInt32LE(36 + bytes, 4);
    buffer.write("WAVEfmt ", 8);
    buffer.writeUInt32LE(16, 16);
    buffer.write("data", 36);
    buffer.writeUInt32LE(bytes, 40);
    return buffer;
  };
  const joined = joinWavs([wav(100), wav(60)]);

  expect(joined.length).toBe(44 + 160);
  expect(joined.readUInt32LE(40)).toBe(160);
  expect(joined.readUInt32LE(4)).toBe(36 + 160);
});
