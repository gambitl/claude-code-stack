import { readPublishRecord, readWaitingComments } from "../publish/record.js";
import { RunStateError } from "../run-state.js";
import type { Line } from "./evaluate.js";

/** The posts that `publish.json` records. A broken file records none, as for the lines of the old tests. */
function postedComments(folder: string): { key: string; time: string }[] {
  try {
    const comments = readPublishRecord(folder)?.comments;
    return Array.isArray(comments) ? comments : [];
  } catch (error) {
    if (!(error instanceof RunStateError)) throw error;
    return [];
  }
}

/** One line for each waiting comment of the run folder. It is done when `publish.json` records the post of its key. */
export function waitingCommentLines(folder: string): Line[] {
  const waiting = readWaitingComments(folder);
  if (waiting.length === 0) return [];
  const posted = postedComments(folder);
  return waiting.map((comment) => {
    const text = `publish: waiting comment on '${comment.key}'`;
    const time = Date.parse(posted.find((entry) => entry?.key === comment.key)?.time ?? "");
    return Number.isNaN(time) ? { text, verdict: "skipped" } : { text, verdict: "done", time, record: "run state" };
  });
}
