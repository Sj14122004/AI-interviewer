export function extractCandidateName(
  resumeText: string
): string {

  const lines = resumeText
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);

  // Usually first non-empty line is the name
  const firstLine = lines[0];

  if (!firstLine) {
    return "";
  }

  // Remove emails
  if (firstLine.includes("@")) {
    return "";
  }

  // Remove phone numbers
  if (/\d{10}/.test(firstLine)) {
    return "";
  }

  return firstLine;
}