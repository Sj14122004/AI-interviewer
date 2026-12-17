export type AnswerIntent = "repeat" | "unclear" | "skip" | "answer";

// What speech recognition returns for silence, noise or a stray word.
const UNCLEAR = new Set([
  "", "you", "thank you", "thanks", "yeah", "yes", "ok", "okay", "hmm", "uh", "um",
]);

const REPEAT =
  /\b(repeat (that|it|the question|your question|please)|(say|ask) (that|it|the question) again|repeat)\b/;

const SKIP =
  /\b(don'?t know|do not know|not sure|no idea|skip|next question|can'?t answer|cannot answer)\b/;

export function classifyAnswer(transcript: string): AnswerIntent {
  const text = transcript
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (UNCLEAR.has(text)) return "unclear";

  // Only a short reply can be a command. In a real answer, words such as
  // "repeated queries" or "skip rendering" are just part of the explanation.
  if (text.split(" ").length <= 10) {
    if (REPEAT.test(text)) return "repeat";
    if (SKIP.test(text)) return "skip";
  }

  return "answer";
}
