import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { locatePlan } from "../plan/locate.js";
import { commitOnBranch, listUnitCommits } from "../plan/commits.js";
import { PlanFormatError, readPlan, type PlanRead } from "../plan/read.js";
import { buildDone, noGoneCommit } from "../phases.js";
import { checkEndToEnd } from "../publish/end-to-end-tests.js";
import { lineInApprovedPlan } from "../plan/approved.js";
import { checkNewTests, newTestLines } from "../publish/new-tests.js";
import { checkOldTests, oldFailureLines } from "../publish/old-tests.js";
import { oldTestLines } from "../audit/old-tests.js";
import { pushBranch, PublishFailure, remoteBranchHead, updateBranch } from "../publish/branch.js";
import { waitForChecks, type ChecksOutcome } from "../publish/checks.js";
import {
  createGithubPullRequest,
  createGitlabMergeRequest,
  detectForge,
  editGithubBody,
  editGitlabBody,
  type ForgeKind,
  findGithubPullRequest,
  findGitlabMergeRequest,
  gitlabIid,
  readGithubBody,
  readGithubChecks,
  readGithubHead,
  readGitlabBody,
  readGitlabChecks,
} from "../publish/forge.js";
import { readPublishRecord, readTestMarker, removeTestMarker, writePublishRecord, writeTestMarker } from "../publish/record.js";
import { postWaitingComments, waitingLine } from "../publish/comments.js";
import { checksSection, withSection } from "../publish/section.js";
import { commitSubjectProblems } from "../publish/commit-subjects.js";
import { homeFolderProblems } from "../publish/home-folder.js";
import { runProgram } from "../publish/program.js";
import { redact } from "../publish/remote.js";
import { runFolder, type PublishRecord } from "../run-state.js";
import { readSettings, SettingsError } from "../settings.js";
import { reviewMarkersTakingLock } from "../temporary-patch.js";
import { lastLines, runTests, testScript } from "../test-run.js";
import { failWith } from "./errors.js";
import { commitLockPath, DEFAULT_LOCK_WAIT_MS } from "../commit-lock.js";

export const PUBLISH_USAGE =
  "Usage: cstack publish [--timeout <minutes>] [--poll <seconds>] [--grace <seconds>] [--checks-only] [--plan <file>]";

/** What `publish` needs from the outside. Tests give a fake `PATH`, a fake clock and a sleep that moves it. */
export interface PublishDeps {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  /** How long to wait for the commit lock before a leftover marker is left alone. */
  lockWaitMs?: number;
}

export const defaultPublishDeps = (): PublishDeps => ({
  cwd: process.cwd(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: () => Date.now(),
});

const pushesLine = (record: PublishRecord, madeNow: number) =>
  `Pushes: ${record.pushes.length} in total, ${madeNow} by this run.\n`;

const summary = (record: PublishRecord, madeNow: number) =>
  `Pull request: ${record.pullRequest === "" ? "none yet" : record.pullRequest}\n${pushesLine(record, madeNow)}`;

const WHOLE = /^\d+$/;

function readNumber(value: string | undefined, fallback: number, min: number, flag: string): number {
  if (value === undefined) return fallback;
  if (!WHOLE.test(value) || Number(value) < min) {
    throw new Error(`${flag} takes a whole number of at least ${min}, not "${value}"`);
  }
  return Number(value);
}

/** Every broken rule that stops the command before any push. The list is empty when the plan can be published. */
function brokenRules(root: string, plan: PlanRead, deps: PublishDeps): string[] {
  const git = (args: string[], maxBuffer?: number) => runProgram("git", args, { cwd: root, env: deps.env, maxBuffer });
  const problems: string[] = [];
  const branch = plan.header.Branch;
  const target = plan.header["Target branch"];

  for (const q of plan.blockingQuestions.filter((q) => q.open)) {
    problems.push(`Blocking question ${q.number} (${q.title}) is still open.`);
  }
  if (plan.header.Status !== "ready for review") {
    problems.push(`Status is \`${plan.header.Status}\`, not \`ready for review\`.`);
  }
  if (Number.isNaN(Date.parse(plan.header["Ready for review at"]))) {
    problems.push("`Ready for review at` does not hold a time.");
  }

  try {
    problems.push(...buildDone({ plan, commits: listUnitCommits(root, target) }));
  } catch (error) {
    if (!(error instanceof PlanFormatError)) throw error;
    const exists = git(["rev-parse", "--verify", "--quiet", `refs/heads/${target}`]).ok;
    const advice = exists ? "" : ` Run \`git branch --track ${target} origin/${target}\`, then run \`cstack publish\` again.`;
    problems.push(`cstack cannot tell which units have a commit: ${error.message}${advice}`);
  }
  problems.push(...commitSubjectProblems(git, root, target, readSettings(root).values.commitSubjectPattern));

  const entries = git(["status", "--porcelain=v1", "-z", "--untracked-files=no"]).stdout.split("\0").filter((e) => e !== "");
  const changed: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const path = entries[i].slice(3);
    // A rename or a copy is followed by one more entry, the original name, which has no status letters.
    if (/[RC]/.test(entries[i].slice(0, 2)) && i + 1 < entries.length) changed.push(`${path} (from ${entries[++i]})`);
    else changed.push(path);
  }
  if (changed.length > 0) {
    problems.push(`These tracked files have uncommitted changes, and they would not leave with the push: ${changed.join(", ")}.`);
  }

  if (!plan.pullRequest || plan.pullRequest.title.trim() === "" || plan.pullRequest.body.trim() === "") {
    problems.push("The `## Pull request` section needs a title and a body that is not empty.");
  }

  const current = git(["symbolic-ref", "--short", "-q", "HEAD"]);
  if (!current.ok) {
    problems.push(`HEAD is detached, but the plan names the branch ${branch}. Check out that branch.`);
  } else if (current.stdout.trim() !== branch) {
    problems.push(`The checked-out branch is ${current.stdout.trim()}, but the plan names the branch ${branch}.`);
  }

  for (const [label, name] of [["Branch", branch], ["Target branch", target]]) {
    if (name.startsWith("-") || !git(["check-ref-format", "--branch", name]).ok) {
      problems.push(`The ${label} line holds "${name}", which git does not accept as a branch name.`);
    }
  }
  if (branch === target) problems.push(`The Branch line and the Target branch line name the same branch, ${branch}.`);

  const home = deps.env ? deps.env.HOME : homedir();
  problems.push(...homeFolderProblems(git, home, target, plan.pullRequest));
  return problems;
}

// A check name comes from a forge and may hold terminal escape codes. C0 and C1 control characters are removed.
const plain = (text: string) => text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "");
const names = (list: { name: string }[]) => list.map((c) => plain(c.name)).join(", ");
const listChecks = (list: { name: string; link: string }[]) => list.map((c) => `  - ${plain(c.name)} ${plain(c.link)}`.trimEnd()).join("\n");

function describeOutcome(outcome: ChecksOutcome, pushed: string, kind: ForgeKind): { exitCode: number; message: string; record: string } {
  switch (outcome.kind) {
    case "passed":
      return { exitCode: 0, message: "All checks passed.", record: "passed" };
    case "none":
      return {
        exitCode: 0,
        message:
          "The checks are done: no check ran." +
          (kind === "gitlab" ? " cstack does not recognise merged results pipelines, which run on a temporary merge commit." : ""),
        record: "no check ran",
      };
    case "failed": {
      const running = outcome.running.length > 0 ? `\nThese checks were still running at the timeout:\n${listChecks(outcome.running)}` : "";
      return {
        exitCode: 6,
        message: `These checks failed:\n${listChecks(outcome.failed)}${running}`,
        record: `failed: ${names(outcome.failed)}`,
      };
    }
    case "timeout":
      return {
        exitCode: 7,
        message: `The timeout came while these checks were still running:\n${listChecks(outcome.running)}`,
        record: `timed out: ${names(outcome.running)}`,
      };
    case "stale":
      return {
        exitCode: 7,
        message: `The timeout came and the pull request never showed the pushed commit ${pushed.slice(0, 7)}.`,
        record: "timed out: the pull request never showed the pushed commit",
      };
  }
}

/** Reads HEAD. It gives the commit, or the error output of git when git fails. */
function readHead(options: { cwd: string; env: NodeJS.ProcessEnv | undefined }): { commit: string } | { error: string } {
  const r = runProgram("git", ["rev-parse", "--verify", "HEAD"], options);
  return r.ok ? { commit: r.stdout.trim() } : { error: redact(r.stderr).trim() };
}

export async function publish(args: string[], io: Io, deps: PublishDeps = defaultPublishDeps()): Promise<number> {
  let parsed;
  let timeoutMinutes: number;
  let pollSeconds: number;
  let graceSeconds: number;
  try {
    parsed = parseArgs({
      args,
      options: {
        timeout: { type: "string" },
        poll: { type: "string" },
        grace: { type: "string" },
        "checks-only": { type: "boolean" },
        plan: { type: "string" },
      },
      strict: true,
      allowPositionals: false,
    });
    timeoutMinutes = readNumber(parsed.values.timeout, 30, 1, "--timeout");
    pollSeconds = readNumber(parsed.values.poll, 15, 1, "--poll");
    graceSeconds = readNumber(parsed.values.grace, 120, 0, "--grace");
  } catch (error) {
    io.stderr(`cstack publish: ${error instanceof Error ? error.message : String(error)}\n${PUBLISH_USAGE}\n`);
    return 2;
  }

  try {
    const located = locatePlan(deps.cwd, parsed.values.plan);
    const plan = readPlan(readFileSync(located.path, "utf8"));
    const settings = readSettings(located.root).values;
    const markers = await reviewMarkersTakingLock(located.root, runFolder(located.root, located.relative), {
      path: commitLockPath(located.root),
      number: 0,
      waitMs: deps.lockWaitMs ?? DEFAULT_LOCK_WAIT_MS,
    });
    for (const marker of markers.back) io.stdout(`cstack publish: ${marker.text}\n`);
    const left = markers.others.map((m) => `${m.text} Then run this command again.`);
    const lockLine =
      markers.lockMessage === undefined
        ? []
        : [`${markers.lockMessage} cstack removes a leftover marker only while it holds this lock, so it removed nothing. Run this command again when that process ends.`];
    const problems = [...left, ...lockLine, ...brokenRules(located.root, plan, deps)];
    if (problems.length > 0) {
      io.stderr(`cstack publish: nothing was pushed, because ${problems.length} rule(s) are broken.\n${problems.map((p) => `- ${p}\n`).join("")}`);
      return 1;
    }
    const checksOnly = parsed.values["checks-only"] === true;
    const detected = checksOnly ? undefined : detectForge(located.root, deps.env);
    if (detected !== undefined && !detected.ok) {
      io.stderr(`cstack publish: nothing was pushed.\n${detected.reasons.map((r) => `- ${r}\n`).join("")}`);
      return 4;
    }
    const options = { cwd: located.root, env: deps.env };
    const folder = runFolder(located.root, located.relative);
    const record = readPublishRecord(folder) ?? { pullRequest: "", pushes: [] };
    let madeNow = 0;
    try {
      const branch = plan.header.Branch;
      const updated = !checksOnly && remoteBranchHead(branch, options) === undefined && updateBranch(plan.header["Target branch"], settings.integration, options);
      if (!checksOnly && (updated || readTestMarker(folder) !== undefined)) {
        if (settings.testCommands === undefined) {
          io.stdout("The tests did not run because .cstack/settings.json has no testCommands.\n");
          removeTestMarker(folder);
        } else {
          const tests = await runTests(located.root, testScript(settings.testCommands), undefined);
          if (tests.exitCode !== 0) {
            const read = readHead(options);
            writeTestMarker(folder, { commit: "commit" in read ? read.commit : "", time: new Date(deps.now()).toISOString() });
            const why = tests.timedOut ? "The tests timed out." : "The tests failed.";
            if ("error" in read) {
              throw new PublishFailure(
                `${why} Then git could not read HEAD, so nothing was pushed. The branch now holds the update, and the next run will test again. Check the repository, then run cstack publish again.\n${redact(lastLines(tests.output))}\n${read.error}`,
                5,
              );
            }
            io.stderr(
              `cstack publish: ${why} Nothing was pushed. The branch now holds the update, and the next run will test again.\n${redact(lastLines(tests.output))}\n${summary(record, madeNow)}`,
            );
            return 1;
          }
          removeTestMarker(folder);
        }
      }
      const headRead = readHead(options);
      if ("error" in headRead) {
        throw new PublishFailure(
          `git could not read HEAD before the integration and end-to-end tests, so nothing was pushed. Check the repository, then run cstack publish again.\n${headRead.error}`,
          5,
        );
      }
      const head = headRead.commit;
      const endToEnd = await checkEndToEnd({ root: located.root, commands: settings.testCommands, head, passedOn: record.endToEndPassed });
      if (endToEnd.kind === "refused" || endToEnd.kind === "tool failed") {
        io.stderr(`cstack publish: ${endToEnd.message}\n${summary(record, madeNow)}`);
        return endToEnd.kind === "refused" ? 1 : 5;
      }
      if (endToEnd.kind === "passed") {
        record.endToEndPassed = endToEnd.commit;
        writePublishRecord(folder, record);
      }
      io.stdout(`${endToEnd.line}\n`);
      const checkIo: Io = { stdout: (t) => io.stdout(redact(t)), stderr: (t) => io.stderr(redact(t)) };
      // WHY: this check comes after the tests of the update. A refusal before them would leave no test marker, so the next run would push the rebased code untested (plan of ticket #165).
      const gone = noGoneCommit({ plan, commitOnBranch: (word) => commitOnBranch(located.root, plan.header["Target branch"], word) });
      if (gone.length > 0) {
        io.stderr(`cstack publish: nothing was pushed, because ${gone.length} rule(s) are broken.\n${gone.map((p) => `- ${p}\n`).join("")}${summary(record, madeNow)}`);
        return 1;
      }
      const checkOptions = {
        root: located.root,
        runDir: folder,
        targetBranch: plan.header["Target branch"],
        planFile: located.relative,
        commands: settings.testCommands,
        io: checkIo,
        home: deps.env ? deps.env.HOME : homedir(),
        lock: { path: commitLockPath(located.root), waitMs: DEFAULT_LOCK_WAIT_MS },
        now: deps.now,
        ...(plan.noNewBehaviour ? { noNewBehaviour: { reason: plan.noNewBehaviour.reason }, lineInApproved: () => lineInApprovedPlan(located.root, located.relative) } : {}),
      };
      const fresh = await checkNewTests(checkOptions);
      record.newTests = fresh.record;
      if (fresh.refusal === "" && fresh.exitCode !== 0) {
        // The old-tests result belongs to an earlier push, so it must not stay next to this one.
        delete record.oldTests;
        writePublishRecord(folder, record);
        io.stderr(summary(record, madeNow));
        return fresh.exitCode;
      }
      const old = await checkOldTests(checkOptions);
      record.oldTests = old.record;
      writePublishRecord(folder, record);
      if (old.exitCode !== 0) {
        io.stderr(summary(record, madeNow));
        return old.exitCode;
      }
      for (const line of [...newTestLines(fresh.record), ...oldTestLines(folder, true), ...oldFailureLines(old.record)]) checkIo.stdout(`${line}\n`);
      if (fresh.refusal !== "") {
        io.stderr(`${redact(fresh.refusal)}${summary(record, madeNow)}`);
        return fresh.exitCode;
      }
      if (checksOnly || detected === undefined) {
        io.stdout("cstack publish: the checks are done. Nothing was pushed, because of --checks-only.\n");
        return 0;
      }
      const forge = detected;
      const pushed = pushBranch(plan.header.Branch, options);
      if (pushed !== undefined) {
        record.pushes.push({ commit: pushed, time: new Date(deps.now()).toISOString() });
        // The checks result belongs to the last push, so the result of the previous push no longer applies.
        delete record.checks;
        writePublishRecord(folder, record);
        madeNow += 1;
      }
      const github = forge.kind === "github";
      const found = github ? findGithubPullRequest(forge, plan.header.Branch, options) : findGitlabMergeRequest(forge, plan.header.Branch, options);
      const create = github ? createGithubPullRequest : createGitlabMergeRequest;
      const section = checksSection(fresh.record, old.record, endToEnd.pullRequestLine);
      let sectionFailure: string | undefined;
      if (found === undefined) {
        record.pullRequest = create(
          forge,
          { branch: plan.header.Branch, target: plan.header["Target branch"], title: plan.pullRequest!.title, body: [plan.pullRequest!.body, section].filter((part) => part !== "").join("\n\n") },
          options,
        );
      } else {
        record.pullRequest = found;
        try {
          if (github) editGithubBody(forge, found, withSection(readGithubBody(forge, found, options), section), options);
          else {
            const iid = gitlabIid(found);
            editGitlabBody(forge, iid, withSection(readGitlabBody(forge, iid, options), section), options);
          }
        } catch (error) {
          if (!(error instanceof PublishFailure)) throw error;
          sectionFailure = error.message;
          io.stderr(`cstack publish: the section of the checks in the pull request is out of date, because ${sectionFailure}. The next cstack publish updates it.\n`);
        }
      }
      writePublishRecord(folder, record);

      const pushedRead = readHead(options);
      if ("error" in pushedRead) {
        throw new PublishFailure(
          `git could not read HEAD after the push, so cstack publish did not wait for the checks. The push is done and the pull request is open. Run cstack publish again to wait for the checks.\n${pushedRead.error}`,
          5,
        );
      }
      const pushedCommit = pushedRead.commit;
      const url = record.pullRequest;
      // On GitLab the pipeline carries its own commit, so the checks are empty until it shows the pushed one.
      const iid = github ? "" : gitlabIid(url);
      const outcome = await waitForChecks({
        read: () =>
          github
            ? { head: readGithubHead(forge, url, options), checks: () => readGithubChecks(forge, url, options) }
            : { head: pushedCommit, checks: () => readGitlabChecks(forge, iid, pushedCommit, options) },
        pushed: pushedCommit,
        timeoutMs: timeoutMinutes * 60_000,
        pollMs: pollSeconds * 1000,
        graceMs: graceSeconds * 1000,
        sleep: deps.sleep,
        now: deps.now,
      });
      const verdict = describeOutcome(outcome, pushedCommit, forge.kind);
      record.checks = verdict.record;
      writePublishRecord(folder, record);
      if (verdict.exitCode !== 0) {
        io.stderr(`cstack publish: ${verdict.message}\n${summary(record, madeNow)}${waitingLine(folder, record)}`);
        return verdict.exitCode;
      }
      const comments = await postWaitingComments({ root: located.root, folder, record, env: deps.env, now: deps.now });
      for (const key of comments.posted) io.stdout(`Posted the waiting comment on '${key}'.\n`);
      if (comments.failed.length > 0) {
        const lines = comments.failed.map((f) => `- '${f.key}': ${f.reason}\n`).join("");
        io.stderr(
          `cstack publish: ${verdict.message} The pull request is open, but ${comments.failed.length} waiting comment(s) could not be posted. The next cstack publish posts them.\n${lines}${summary(record, madeNow)}`,
        );
        return 5;
      }
      io.stdout(`${record.pullRequest}\n${verdict.message}\n${pushesLine(record, madeNow)}`);
      return sectionFailure === undefined ? 0 : 5;
    } catch (error) {
      if (!(error instanceof PublishFailure)) throw error;
      io.stderr(`cstack publish: ${error.message}\n${summary(record, madeNow)}`);
      return error.exitCode;
    }
  } catch (error) {
    if (error instanceof SettingsError) {
      io.stderr(`cstack publish: ${error.message}\n`);
      return 3;
    }
    return failWith(error, io, "cstack publish: ");
  }
}
