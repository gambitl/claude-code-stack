export const REVIEW_GUIDE_PLACE = "cstack/guides/resolve-issue/independent-review.md";

/** The sentences of a text that tell Claude to start an Orca worker, each with its line number. */
export function orcaWorkerSentences(text: string): { line: number; sentence: string }[] {
  const found: { line: number; sentence: string }[] = [];
  let offset = 0;
  for (const sentence of text.split(/(?<=[.!?])\s+/)) {
    const at = text.indexOf(sentence, offset);
    offset = at + sentence.length;
    const startsWorker =
      /orca workers?/i.test(sentence) && /\b(start|starts|started|starting|launch|launches|launched|launcher)\b/i.test(sentence);
    if (startsWorker || sentence.includes("worker-start")) {
      found.push({ line: text.slice(0, at).split("\n").length, sentence });
    }
  }
  return found;
}

export function orcaWorkerProblems(text: string): { line: number; message: string }[] {
  return orcaWorkerSentences(text).map(({ line }) => ({ line, message: "this sentence tells Claude to start an Orca worker" }));
}

export function orcaWorkerRuleApplies(place: string): boolean {
  return (
    place.endsWith(".md") &&
    (place.startsWith("cstack/guides/") || place.startsWith("cstack/skills/")) &&
    place !== REVIEW_GUIDE_PLACE
  );
}
