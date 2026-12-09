// WHY: ADR-RLC-C. A comment that needs the link of the pull request waits in the run folder. `cstack publish` posts it
// once the checks are green. A post that ends in an error stays for the next run, even when the tracker may have received it.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runFolder, type PublishRecord } from "../run-state.js";
import { openTracker } from "../tracker/open.js";
import type { TrackerName } from "../tracker/types.js";
import { programRunner } from "./program.js";
import { readWaitingComments, writePublishRecord } from "./record.js";

const plain = (text: string) => text.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").trim();

export interface PostedComments {
  posted: string[];
  failed: { key: string; reason: string }[];
}

/** Posts each waiting comment that the record does not list yet, and writes the record after each post. */
export async function postWaitingComments(options: {
  root: string;
  folder: string;
  record: PublishRecord;
  env: NodeJS.ProcessEnv | undefined;
  now: () => number;
}): Promise<PostedComments> {
  const { root, folder, record, env } = options;
  const result: PostedComments = { posted: [], failed: [] };
  const run = programRunner(env, root);
  for (const comment of readWaitingComments(folder)) {
    if (record.comments?.some((entry) => entry.key === comment.key)) continue;
    const temporary = mkdtempSync(join(tmpdir(), "cstack-comment-"));
    try {
      const file = join(temporary, "comment.md");
      writeFileSync(file, comment.text.split("{pull-request}").join(record.pullRequest));
      const tracker = await openTracker("comment", { root, tracker: comment.tracker as TrackerName, run, env: env ?? process.env, warn: () => {} });
      await tracker.addComment(comment.key, file);
      record.comments = [...(record.comments ?? []), { key: comment.key, time: new Date(options.now()).toISOString() }];
      writePublishRecord(folder, record);
      result.posted.push(comment.key);
    } catch (error) {
      result.failed.push({ key: comment.key, reason: plain(error instanceof Error ? error.message : String(error)) });
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  }
  return result;
}

/** The line for exit codes 6 and 7, or an empty text when no comment waits. */
export function waitingLine(folder: string, record: PublishRecord): string {
  const keys = readWaitingComments(folder)
    .filter((c) => !record.comments?.some((entry) => entry.key === c.key))
    .map((c) => `'${c.key}'`);
  return keys.length === 0 ? "" : `These waiting comments wait for green checks, and the next cstack publish posts them: ${keys.join(", ")}.\n`;
}
