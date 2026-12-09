import { readPublishRecord, readWaitingComments } from "../publish/record.js";
import type { Line } from "./evaluate.js";

/** One line for each waiting comment of the run folder. It is done when `publish.json` records the post of its key. */
export function waitingCommentLines(folder: string): Line[] {
  const posted = readPublishRecord(folder)?.comments ?? [];
  return readWaitingComments(folder).map((comment) => {
    const text = `publish: waiting comment ${comment.key} posted`;
    const time = Date.parse(posted.find((entry) => entry.key === comment.key)?.time ?? "");
    return Number.isNaN(time) ? { text, verdict: "skipped" } : { text, verdict: "done", time, record: "run state" };
  });
}
