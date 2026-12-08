import { spawnSync } from "node:child_process";
import type { Io } from "../io.js";
import type { OldTestsRecord } from "../run-state.js";
import type { TestCommands } from "../settings.js";
import { fileList, runTemporaryPatch } from "../temporary-patch.js";
import { DEFAULT_TEST_TIMEOUT_MS, testScript, usesReport } from "../test-run.js";
import { join } from "node:path";
import { listCommitFiles, listUnitCommits, targetRef } from "../plan/commits.js";
import { isTestFile } from "../unit-files.js";
import { PublishFailure } from "./branch.js";
import { homeForms, hideHome } from "./home-folder.js";
import { redact } from "./remote.js";
import { approvedDeclarations } from "../plan/approved.js";
import type { PlanRead } from "../plan/read.js";
import type { TestCase } from "../junit-report.js";
import { compareRuns, judgeFailures, pullRequestSection, refusalText, type FileRun } from "./old-test-verdict.js";

/** One test file in the version that an old run puts back. */
export interface OldTestFile {
  file: string;
  /** The words that name the version: the target branch, or the units of the commit. */
  version: string;
  /** The full hash of the commit whose version runs. */
  from: string;
  /** The unit numbers of that commit. Empty for the target branch. */
  units: number[];
  /** False when HEAD lacks the file. */
  atHead: boolean;
  /** Turns the HEAD version of the file into the old one. */
  patch: Buffer;
  /** For a snapshot file: the test file that owns it, when HEAD has that test file. */
  owner?: string;
}

/** The test file that owns a snapshot file by the naming rule of vitest and Jest, or undefined. */
export function snapshotOwner(path: string): string | undefined {
  const m = /^(?:(.*)\/)?__snapshots__\/([^/]+)\.snap$/.exec(path);
  if (m === null) return undefined;
  return m[1] === undefined ? m[2] : `${m[1]}/${m[2]}`;
}

/** One run of the check: a test file, in a version, and whether the test process gets `CI=true`. */
export interface OldTestRun {
  file: string;
  version: string;
  /** The snapshot file whose change made this test file run. */
  snapshot?: string;
  ci: boolean;
}

/** Turns the entries of one group into its runs: the owner in place of its snapshot, once per group. */
export function oldTestRuns(group: OldTestFile[]): OldTestRun[] {
  const own = new Set(group.map((e) => e.file));
  const owned = new Set(group.map((e) => snapshotOwner(e.file)));
  const runs: OldTestRun[] = [];
  for (const e of group) {
    if (e.owner === undefined) runs.push({ file: e.file, version: e.version, ci: owned.has(e.file) });
    else if (!own.has(e.owner)) runs.push({ file: e.owner, version: e.version, snapshot: e.file, ci: true });
  }
  return runs;
}

export interface OldTests {
  target: OldTestFile[];
  units: OldTestFile[];
}

function git(root: string, args: string[]): Buffer {
  const r = spawnSync("git", ["--literal-pathspecs", "-c", "color.ui=never", ...args], { cwd: root, maxBuffer: 1 << 30 });
  if (r.status !== 0) {
    throw new PublishFailure(`git ${args[0]} failed: ${redact((r.stderr ?? Buffer.alloc(0)).toString().trim())}`, 5);
  }
  return r.stdout;
}

const text = (root: string, args: string[]) => git(root, args).toString().trim();
const names = (root: string, args: string[]) => git(root, args).toString().split("\0").filter(Boolean);
const has = (root: string, spec: string) =>
  spawnSync("git", ["cat-file", "-e", spec], { cwd: root }).status === 0;

const patchOf = (root: string, commit: string, file: string): Buffer =>
  git(root, ["diff-tree", "-r", "-p", "--binary", "--no-renames", "--diff-filter=AMT", "HEAD", commit, "--", file]);

/**
 * Lists the test files whose old version must run on the new code: the files that the branch changed or
 * deleted since the merge base, and the files of unit commits that a later commit of the branch changed.
 */
export function listOldTests(root: string, targetBranch: string): OldTests {
  const ref = targetRef(root, targetBranch);
  const base = text(root, ["merge-base", "HEAD", ref]);
  const atHead = (file: string) => has(root, `HEAD:${file}`);
  const result: OldTests = { target: [], units: [] };
  const ownerOf = (file: string) => {
    const owner = snapshotOwner(file);
    return owner !== undefined && isTestFile(owner, "") && atHead(owner) ? { owner } : {};
  };

  const changed = names(root, ["diff-tree", "-r", "-z", "--name-only", "--no-renames", "--diff-filter=MDT", base, "HEAD"]);
  for (const file of changed.filter((f) => isTestFile(f, "") && has(root, `${base}:${f}`))) {
    const patch = patchOf(root, base, file);
    if (patch.length > 0) result.target.push({ file, version: "the version on the target branch", from: base, units: [], atHead: atHead(file), patch, ...ownerOf(file) });
  }

  const unitsOf = new Map<string, number[]>();
  for (const [unit, hashes] of Object.entries(listUnitCommits(root, targetBranch).units)) {
    for (const hash of hashes) unitsOf.set(hash, [...(unitsOf.get(hash) ?? []), Number(unit)].sort((a, b) => a - b));
  }
  const order = text(root, ["rev-list", "--topo-order", `${ref}..HEAD`]).split("\n").filter((h) => unitsOf.has(h));
  const files = listCommitFiles(root, order);
  const seen = new Set<string>();
  for (const hash of order) {
    for (const file of files[hash].filter((f) => isTestFile(f, "") && !seen.has(f))) {
      seen.add(file);
      if (!has(root, `${hash}:${file}`)) continue;
      if (text(root, ["rev-list", "--no-merges", "HEAD", `^${hash}`, `^${ref}`, "--", file]) === "") continue;
      const patch = patchOf(root, hash, file);
      if (patch.length === 0) continue;
      const numbers = unitsOf.get(hash)!;
      const version = `the version of unit${numbers.length > 1 ? "s" : ""} ${numbers.join(" and ")} (commit ${hash.slice(0, 7)})`;
      result.units.push({ file, version, from: hash, units: numbers, atHead: atHead(file), patch, ...ownerOf(file) });
    }
  }
  return result;
}

export interface CheckOldTestsOptions {
  root: string;
  /** The run folder, which `runFolder()` gives. */
  runDir: string;
  targetBranch: string;
  /** The plan as it is now, for the declarations that came after the approval. */
  plan: Pick<PlanRead, "units" | "blockingQuestions">;
  /** The path of the plan file, relative to the root. */
  planFile: string;
  commands: TestCommands | undefined;
  /** Every printed text passes through the redaction of the caller. */
  io: Io;
  home: string | undefined;
  lock: { path: string; waitMs: number };
  now: () => number;
}

const PREFIX = "cstack publish: ";
const isFailure = (c: TestCase) => c.outcome === "failed" || c.outcome === "error";
const stoppedBack = "cstack was stopped, and the test files are back as the branch has them. Nothing was pushed.";
const notBack = (marker: string, files: string[]) =>
  `These test files do not match the branch after cstack removed the old versions:\n${fileList(files)}Put them back before anything else. Copy them from ${marker}/files, or remove the patch with \`git apply -R --recount ${marker}/break.patch\` from the root of the repository. A listed file that is not in ${marker}/files did not exist before the patch, so delete it. Until then, \`cstack publish\` refuses to run. Nothing was pushed.\n`;

/**
 * Runs the old version of each test file that the branch changed or deleted, on the new code, and judges the result.
 * WHY: ADR-PVL-C. Only the declarations of the approved plan count, because a declaration that the run wrote
 * after the approval could hide the very change that the old test exists to catch. A late declaration needs
 * the answer "Yes" of the user in a blocking question.
 */
export async function checkOldTests(o: CheckOldTestsOptions): Promise<{ exitCode: number; record: OldTestsRecord; section: string }> {
  const { root, io } = o;
  const head = spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();
  const base = { time: new Date(o.now()).toISOString(), commit: head, declared: [] };
  const listed = listOldTests(root, o.targetBranch);
  const files = [...listed.target, ...listed.units];
  if (files.length === 0) {
    io.stdout(`${PREFIX}no old test changed, so there was nothing to check.\n`);
    return { exitCode: 0, record: { ...base, result: "nothing to check", runs: [] }, section: "" };
  }
  const commands = o.commands;
  const record: OldTestsRecord = { ...base, result: "passed", runs: [] };
  const stopHere = (reason: string, exitCode: number, text: string) => {
    io.stderr(text);
    record.result = "stopped";
    record.reason = reason;
    return { exitCode, record, section: "" };
  };
  if (commands === undefined || !usesReport(commands, files[0].file)) {
    return stopHere(
      "the settings declare no per-case report",
      3,
      `${PREFIX}an old test needs checking, but the settings declare no per-case report, so cstack cannot see which case fails. Add {report} to testCommands.file and "report": "junit" to testCommands in .cstack/settings.json. Nothing was pushed.\n`,
    );
  }
  const marker = join(o.runDir, "publish-pending");
  const failures: FileRun[] = [];
  // The second pass puts back the versions of the unit commits, with a patch of its own.
  let ran = 0;
  for (const { group, file } of [listed.target, listed.units].flatMap((group) => oldTestRuns(group).map((file) => ({ group, file })))) {
    ran++;
    const patch = Buffer.concat(group.map((f) => f.patch));
    const patchFiles = group.filter((f) => f.atHead).map((f) => f.file);
    const watched = group.map((f) => f.file);
    // A file with a failing case runs once more, whole, with the same patch, so that an unstable case does not block.
    const reports: TestCase[][] = [];
    for (let pass = 0; pass < 2; pass++) {
      // WHY: ADR-PVL-C. CI=true stops vitest and Jest from writing a missing entry into the old snapshot, so the case fails instead.
      const result = await runTemporaryPatch({
        root,
        runDir: o.runDir,
        marker,
        patch,
        patchFiles,
        watched,
        test: { script: testScript(commands, file.file), testFile: file.file, timeoutMs: DEFAULT_TEST_TIMEOUT_MS, report: true, ...(file.ci ? { env: { CI: "true" } } : {}) },
        lock: { path: o.lock.path, number: 0, waitMs: o.lock.waitMs },
        info: { files: patchFiles },
        io,
        prefix: PREFIX,
        words: { stoppedBack, notBack },
      });
      if (result.kind === "stopped") return stopHere("another marker stopped the check", result.code, "");
      if (result.kind === "locked") return stopHere("the commit lock is held", 1, `${PREFIX}${result.message}\n`);
      if (result.kind === "does not apply") {
        return stopHere("git cannot put back the old test files", 1, `${PREFIX}git cannot put back the old test files: ${result.says}\nNothing was applied, and nothing was pushed.\n`);
      }
      if (result.kind === "not back") return stopHere("the test files are not back", 5, "");
      const run = result.run;
      const problem = run.timedOut
        ? `it did not end within ${DEFAULT_TEST_TIMEOUT_MS / 60_000} minutes`
        : run.exitCode === 126 || run.exitCode === 127
          ? `the test command could not start (exit code ${run.exitCode})`
          : run.report !== undefined && "cases" in run.report
            ? undefined
            : `it wrote no report that cstack can read: ${run.report === undefined ? "the run gave no report." : run.report.message}`;
      if (problem !== undefined || run.report === undefined || !("cases" in run.report)) {
        const said =
          file.snapshot === undefined
            ? `the old version of ${file.file}`
            : `the test file ${file.file}, with its snapshot \`${file.snapshot}\` in ${file.version},`;
        return stopHere(problem ?? "no report", 5, `${PREFIX}${said} could not run, because ${problem}. Every file is back. Nothing was pushed.\n`);
      }
      reports.push(run.report.cases);
      if (!reports[0].some(isFailure)) break;
    }
    const { failedTwice, unstable } = compareRuns(reports[0], reports[1] ?? []);
    const forms = homeForms(o.home);
    const hidden = (names: string[]) => names.map((n) => (forms.length === 0 ? n : hideHome(forms, n)));
    const snap = file.snapshot === undefined ? {} : { snapshot: file.snapshot };
    record.runs.push({ file: file.file, version: file.version, ...snap, cases: reports[0].length, rerun: reports.length > 1, failedTwice: hidden(failedTwice), unstable: hidden(unstable) });
    failures.push({ file: file.file, version: file.version, ...snap, failedTwice: hidden(failedTwice), unstable: hidden(unstable) });
  }
  const after = spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim();
  if (after !== head) {
    return stopHere(
      "HEAD moved",
      1,
      `${PREFIX}HEAD moved from ${head.slice(0, 7)} to ${after.slice(0, 7)} while the old tests ran, so the check does not cover the commit to push. Run cstack publish again. Nothing was pushed.\n`,
    );
  }
  const verdict = judgeFailures(
    failures,
    o.plan,
    failures.some((f) => f.failedTwice.length > 0) ? approvedDeclarations(root, o.planFile) : { approved: false },
  );
  record.declared = verdict.declared;
  const section = pullRequestSection(verdict);
  if (verdict.blocking.length > 0) {
    record.result = "blocked";
    io.stderr(refusalText(verdict));
    return { exitCode: 1, record, section };
  }
  io.stdout(`${PREFIX}the old tests ran on ${ran} file(s), and none of them blocks the push.\n`);
  return { exitCode: 0, record, section };
}
