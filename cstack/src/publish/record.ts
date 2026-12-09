// WHY: ADR-SIC-B. `publish.json` and the test marker live in the run folder. They are read and written here, so `src/run-state.ts` stays as it is.
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { RunStateError, writeFileAtomic, type PublishRecord } from "../run-state.js";

/** `publish-tests.json`: the tests failed after the branch was updated, so the next run tests again before any push. */
export interface TestMarker {
  commit: string;
  time: string;
}

function readJson<T>(path: string): T | undefined {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw new RunStateError(`The file ${path} cannot be read.`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new RunStateError(`The file ${path} is not valid JSON.`);
  }
}

const writeJson = (path: string, value: unknown) => writeFileAtomic(path, `${JSON.stringify(value, null, 2)}\n`);

export const readPublishRecord = (folder: string) => readJson<PublishRecord>(join(folder, "publish.json"));

export const writePublishRecord = (folder: string, record: PublishRecord) =>
  writeJson(join(folder, "publish.json"), record);

export const readTestMarker = (folder: string) => readJson<TestMarker>(join(folder, "publish-tests.json"));

export const writeTestMarker = (folder: string, marker: TestMarker) =>
  writeJson(join(folder, "publish-tests.json"), marker);

export const removeTestMarker = (folder: string) => rmSync(join(folder, "publish-tests.json"), { force: true });

/** A comment that `cstack tracker comment --after-publish` keeps until `cstack publish` has its pull request link. */
export interface WaitingComment {
  key: string;
  tracker: string;
  text: string;
  time: string;
}

/** Writes `<folder>/comments/<key without #>.json`. A second write for the same key replaces the first. */
export const writeWaitingComment = (folder: string, comment: WaitingComment) =>
  writeJson(join(folder, "comments", `${comment.key.replace(/^#/, "")}.json`), comment);

/** The waiting comments of `<folder>/comments/`, in the order of their file names. No folder means no comments. */
export function readWaitingComments(folder: string): WaitingComment[] {
  let names: string[];
  try {
    names = readdirSync(join(folder, "comments"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new RunStateError(`The folder ${join(folder, "comments")} cannot be read.`);
  }
  return names
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => readJson<WaitingComment>(join(folder, "comments", name)))
    .filter((comment): comment is WaitingComment => comment !== undefined);
}
