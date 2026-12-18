import { homedir } from "node:os";
import { parseArgs } from "node:util";
import type { Io } from "../io.js";
import { locateRun, type LocatedRun } from "../run-locate.js";
import { readPage } from "../page/read.js";
import { readStoredPage } from "../page/store.js";
import { buildRunHtml } from "../page/run-html.js";
import { copySubjectProblems, pageHomeProblems, planCopy, writePageCopy } from "../publish/page-copy.js";
import { isDone, markDone } from "../run-progress.js";
import { readState } from "../run-state.js";
import { newestReviewerReport } from "../report/reports.js";
import { checkEndToEnd } from "../publish/end-to-end-tests.js";
import { checkNewTests, newTestLines } from "../publish/new-tests.js";
import { checkOldTests, oldFailureLines, oldTestLines } from "../publish/old-tests.js";
import { pushBranch, PublishFailure, readHead, remoteBranchHead, updateBranch } from "../publish/branch.js";
import { waitForChecks, type ChecksOutcome } from "../publish/checks.js";
import {
  createGithubPullRequest,
  createGitlabMergeRequest,
  detectForge,
  readOrigin,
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
import { publishCommand, toolFailedAction } from "../publish/next-step.js";
import { homeFolderProblems, plain } from "../publish/home-folder.js";
import { runProgram } from "../publish/program.js";
import { redact } from "../publish/remote.js";
import type { PublishRecord } from "../run-state.js";
import { readSettings, SettingsError } from "../settings.js";
import { reviewMarkersTakingLock } from "../temporary-patch.js";
import { lastLines, runTests, testScript } from "../test-run.js";
import { failWith } from "./errors.js";
import { commitLockPath, DEFAULT_LOCK_WAIT_MS } from "../commit-lock.js";

export const PUBLISH_USAGE =
  "Usage: cstack publish [--timeout <minutes>] [--poll <seconds>] [--grace <seconds>] [--checks-only] [--run <name>]";

/** What `publish` needs from the outside. Tests give a fake `PATH`, a fake clock and a sleep that moves it. */
export interface PublishDeps {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  /** How long to wait for the commit lock before a leftover marker is left alone. */
  lockWaitMs?: number;
  /** How long each `git apply` of the checks may run. Tests make it short. */
  gitTimeoutMs?: number;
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

/** Writes the end of the deliver phase at an exit with 0. It reads the state fresh and never moves an end that exists. */
function recordDelivered(run: LocatedRun, deps: PublishDeps): void {
  const state = readState(run.root, run.run);
  if (state !== undefined && !isDone(state, "deliver")) markDone(run.root, run.run, "deliver", new Date(deps.now()));
}

const WHOLE = /^\d+$/;

function readNumber(value: string | undefined, fallback: number, min: number, flag: string): number {
  if (value === undefined) return fallback;
  if (!WHOLE.test(value) || Number(value) < min) {
    throw new Error(`${flag} takes a whole number of at least ${min}, not "${value}"`);
  }
  return Number(value);
}

/** Every broken rule that stops the command before any push. The list is empty when the run can be published. */
function brokenRules(root: string, run: LocatedRun, pageText: string | undefined, deps: PublishDeps): string[] {
  const git = (args: string[], maxBuffer?: number) => runProgram("git", args, { cwd: root, env: deps.env, maxBuffer });
  const problems: string[] = [];
  const { branch, targetBranch: target, noNewBehaviour } = run.state;

  if (!isDone(run.state, "build")) {
    problems.push(
      `The build phase of the run ${run.run} is still open, so nothing was pushed. Close it with \`cstack next --done build --run ${run.run}\`, as \`cstack guide build\` says, then run \`cstack publish --run ${run.run}\` again.`,
    );
  }

  for (const stop of (run.state.stops ?? []).filter((s) => s.answer === undefined)) {
    problems.push(
      `Stop ${stop.number}, about ${plain(stop.topic)}, still waits for an answer: "${plain(stop.question.split("\n")[0])}". Ask the user for the answer first, as the verdict \`stop\` of \`cstack guide check\` says. Then record it with \`cstack report submit answer --run ${run.run}\`, and run ${publishCommand(run.run)} again.`,
    );
  }

  const reviewer = newestReviewerReport({ root, run: run.run });
  if (reviewer === undefined) {
    problems.push(`The run ${run.run} holds no saved report of the independent reviewer. The reviewer saves it with \`cstack report submit independent-review --run ${run.run}\`. Launch the independent reviewer, as \`cstack guide build\` says, then run ${publishCommand(run.run)} again.`);
  } else if (noNewBehaviour !== undefined && Date.parse(noNewBehaviour.time) > Date.parse(reviewer.report.time)) {
    problems.push(
      `The run state records the line "no new behaviour" at ${noNewBehaviour.time}, after the newest report of the independent reviewer at ${reviewer.report.time}. Launch the independent reviewer again, so that it checks the reason, then run ${publishCommand(run.run)} again.`,
    );
  }

  if (branch === undefined) problems.push(`The run state holds no branch. \`cstack next\` records the branch and the target branch of the run. You cannot write the run state, so tell the user.`);
  if (target === undefined) problems.push(`The run state holds no target branch. \`cstack next\` records the branch and the target branch of the run. You cannot write the run state, so tell the user.`);

  const entries = git(["status", "--porcelain=v1", "-z", "--untracked-files=no"]).stdout.split("\0").filter((e) => e !== "");
  const changed: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const path = entries[i].slice(3);
    // A rename or a copy is followed by one more entry, the original name, which has no status letters.
    if (/[RC]/.test(entries[i].slice(0, 2)) && i + 1 < entries.length) changed.push(`${path} (from ${entries[++i]})`);
    else changed.push(path);
  }
  if (changed.length > 0) {
    problems.push(`These tracked files have uncommitted changes, and they would not leave with the push: ${changed.join(", ")}. Commit each of them, or restore it with \`git restore -- <file>\`, then run ${publishCommand(run.run)} again.`);
  }

  let pullRequest: { title: string; body: string } | undefined;
  if (pageText === undefined) {
    problems.push(`No page is stored for the run ${run.run}, so the pull request has no title and no body. Store the page with \`cstack page save <file> --run ${run.run}\`.`);
  } else {
    const page = readPage(pageText);
    if (page.pullRequest === "not yet") {
      problems.push(`The place \`## Pull request\` of the page still holds \`not yet\`. Write the title and the body of the pull request there, then store the page again with \`cstack page save <file> --run ${run.run}\`.`);
    } else if (page.pullRequest === undefined) {
      const lines = page.problems.filter((p) => p.place === "Pull request").map((p) => `\n  - line ${p.line}: ${p.rule}`);
      problems.push(`The place \`## Pull request\` of the page is missing or badly written. Fix it, then store the page again with \`cstack page save <file> --run ${run.run}\`.${lines.join("")}`);
    } else if (page.pullRequest.body.trim() === "") {
      problems.push(`The place \`## Pull request\` of the page has an empty body. Write the body, then store the page again with \`cstack page save <file> --run ${run.run}\`.`);
    } else {
      pullRequest = page.pullRequest;
    }
  }

  problems.push(...pageHomeProblems(run.folder, run.run, deps.env ? deps.env.HOME : homedir(), noNewBehaviour?.reason, readSettings(root).values.strictHomePaths));

  if (branch !== undefined) {
    const current = git(["symbolic-ref", "--short", "-q", "HEAD"]);
    if (!current.ok) {
      problems.push(`HEAD is detached, but the run state names the branch ${branch}. Check out that branch.`);
    } else if (current.stdout.trim() !== branch) {
      problems.push(`The checked-out branch is ${current.stdout.trim()}, but the run state names the branch ${branch}. Check out the branch ${branch}, then run ${publishCommand(run.run)} again.`);
    }
  }

  let targetUsable = false;
  for (const [label, name] of [["branch", branch], ["target branch", target]]) {
    if (name === undefined) continue;
    if (name.startsWith("-") || !git(["check-ref-format", "--branch", name]).ok) {
      problems.push(`The run state names the ${label} "${name}", which git does not accept as a branch name. You cannot write the run state, so tell the user.`);
    } else if (label === "target branch") {
      targetUsable = true;
    }
  }
  if (branch !== undefined && branch === target) problems.push(`The run state names the same branch, ${branch}, as the branch and the target branch. You cannot write the run state, so tell the user.`);
  if (target !== undefined && targetUsable && !git(["rev-parse", "--verify", "--quiet", `refs/heads/${target}`]).ok) {
    problems.push(`The target branch ${target} does not exist in this repository. Run \`git branch --track ${target} origin/${target}\`, then run ${publishCommand(run.run)} again.`);
  }

  if (target !== undefined) {
    problems.push(...commitSubjectProblems(git, root, target, readSettings(root).values.commitSubjectPattern, run.run));
    const home = deps.env ? deps.env.HOME : homedir();
    problems.push(...homeFolderProblems(git, home, target, run.run, pullRequest));
    if (pullRequest !== undefined && targetUsable) {
      problems.push(...copySubjectProblems(planCopy(git, root, run.state, pullRequest.title, deps.now()), readSettings(root).values.commitSubjectPattern, run.run));
    }
  }
  return problems;
}

// A check name comes from a forge and may hold terminal escape codes. `plain()` removes C0 and C1 control characters.
const names = (list: { name: string }[]) => list.map((c) => plain(c.name)).join(", ");
const listChecks = (list: { name: string; link: string }[]) => list.map((c) => `  - ${plain(c.name)} ${plain(c.link)}`.trimEnd()).join("\n");

// WHY: ADR-CCR-A (docs/decisions/ADR-CCR-A-where-the-action-after-a-refusal-lives.md). The message says what to do next, so no guide describes these exit codes.
function describeOutcome(
  outcome: ChecksOutcome,
  pushed: string,
  kind: ForgeKind,
  runName: string,
): { exitCode: number; message: string; record: string } {
  const again = `\`cstack publish --run ${runName}\``;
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
        message:
          `These checks failed:\n${listChecks(outcome.failed)}${running}\n` +
          `Fix the cause test-first, in a new commit. Add one item to the "Improve" heading of the retrospective in the same commit. Fix a real security finding the same way. ` +
          `To explain a false positive, edit the body of the pull request on the forge with ${kind === "gitlab" ? "`glab mr update`" : "`gh pr edit`"} and keep the section of the checks. ` +
          `\`cstack publish\` replaces only that section in the body that the forge holds, so a change of the page does not reach an open pull request. ` +
          `Then run ${again} again. When you cannot make a check green, tell the user which check fails and why.`,
        record: `failed: ${names(outcome.failed)}`,
      };
    }
    case "timeout":
      return {
        exitCode: 7,
        message: `The timeout came while these checks were still running:\n${listChecks(outcome.running)}\nTell the user that these checks still run, together with the line below that names the comments that still wait, when there is one.`,
        record: `timed out: ${names(outcome.running)}`,
      };
    case "stale":
      return {
        exitCode: 7,
        message: `The timeout came and the pull request never showed the pushed commit ${pushed.slice(0, 7)}. Tell the user that the pull request never showed the pushed commit, so \`cstack publish\` could not read the checks of that commit.`,
        record: "timed out: the pull request never showed the pushed commit",
      };
  }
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
        run: { type: "string" },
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
    const run = locateRun(deps.cwd, parsed.values.run);
    const located = { root: run.root };
    const pageText = readStoredPage(run.folder);
    const settings = readSettings(located.root).values;
    const markers = await reviewMarkersTakingLock(located.root, run.folder, {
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
    const problems = [...left, ...lockLine, ...brokenRules(located.root, run, pageText, deps)];
    if (problems.length > 0) {
      io.stderr(`cstack publish: nothing was pushed, because ${problems.length} rule(s) are broken.\n${problems.map((p) => `- ${p}\n`).join("")}`);
      return 1;
    }
    const checksOnly = parsed.values["checks-only"] === true;
    const detected = checksOnly ? undefined : detectForge(located.root, deps.env);
    if (detected !== undefined && !detected.ok) {
      const action = detected.noHost
        ? "Tell the user that cstack finds no forge for this repository."
        : `Tell the user what to install or what to log in to: \`gh\` for GitHub with \`gh auth login\`, or \`glab\` for GitLab with \`glab auth login\`. Then run ${publishCommand(run.run)} again.`;
      io.stderr(`cstack publish: nothing was pushed.\n${detected.reasons.map((r) => `- ${r}\n`).join("")}${action}\n`);
      return 4;
    }
    // brokenRules() has refused a run with no branch, no target branch or no usable pull request place.
    const branch = run.state.branch as string;
    const targetBranch = run.state.targetBranch as string;
    const pullRequest = readPage(pageText as string).pullRequest as { title: string; body: string };
    const options = { cwd: located.root, env: deps.env };
    const folder = run.folder;
    const record = readPublishRecord(folder) ?? { pullRequest: "", pushes: [] };
    let madeNow = 0;
    try {
      const updated = !checksOnly && remoteBranchHead(branch, options) === undefined && updateBranch(targetBranch, settings.integration, run.run, options);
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
                `${why} Then git could not read HEAD, so nothing was pushed. The branch now holds the update, and the next run will test again.\n${redact(lastLines(tests.output))}\n${read.error}`,
                5,
              );
            }
            const fix = tests.timedOut
              ? `Run ${publishCommand(run.run)} once more. If the tests time out again, tell the user.`
              : `Fix the code test-first on top of the target branch, in a new commit, then run ${publishCommand(run.run)} again.`;
            io.stderr(
              `cstack publish: ${why} Nothing was pushed. The branch now holds the update, and the next run will test again. ${fix}\n${redact(lastLines(tests.output))}\n${summary(record, madeNow)}`,
            );
            return 1;
          }
          removeTestMarker(folder);
        }
      }
      const headRead = readHead(options);
      if ("error" in headRead) {
        throw new PublishFailure(
          `git could not read HEAD before the integration and end-to-end tests, so nothing was pushed.\n${headRead.error}`,
          5,
        );
      }
      const head = headRead.commit;
      const endToEnd = await checkEndToEnd({ root: located.root, run: run.run, commands: settings.testCommands, head, passedOn: record.endToEndPassed });
      if (endToEnd.kind === "refused" || endToEnd.kind === "tool failed") {
        io.stderr(`cstack publish: ${endToEnd.message}\n${endToEnd.kind === "tool failed" ? `${toolFailedAction(run.run)}\n` : ""}${summary(record, madeNow)}`);
        return endToEnd.kind === "refused" ? 1 : 5;
      }
      if (endToEnd.kind === "passed") {
        record.endToEndPassed = endToEnd.commit;
        writePublishRecord(folder, record);
      }
      io.stdout(`${endToEnd.line}\n`);
      const checkIo: Io = { stdout: (t) => io.stdout(redact(t)), stderr: (t) => io.stderr(redact(t)) };
      const checkOptions = {
        root: located.root,
        run: run.run,
        runDir: folder,
        targetBranch,
        commands: settings.testCommands,
        io: checkIo,
        home: deps.env ? deps.env.HOME : homedir(),
        lock: { path: commitLockPath(located.root), waitMs: DEFAULT_LOCK_WAIT_MS },
        now: deps.now,
        ...(deps.gitTimeoutMs === undefined ? {} : { gitTimeoutMs: deps.gitTimeoutMs }),
        ...(run.state.noNewBehaviour ? { noNewBehaviour: { reason: run.state.noNewBehaviour.reason } } : {}),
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
      const git = (args: string[]) => runProgram("git", args, { cwd: located.root, env: deps.env });
      const plan = planCopy(git, located.root, run.state, pullRequest.title, deps.now());
      let copyCommitted = false;
      if (plan !== undefined) {
        const html = buildRunHtml({ run: run.run, runFolder: folder, page: pageText as string, state: run.state });
        const copy = await writePageCopy({ root: located.root, run: run.run, git, plan, html, lockWaitMs: deps.lockWaitMs ?? DEFAULT_LOCK_WAIT_MS });
        io.stdout(`cstack publish: the copy of the page is ${copy.path} (${copy.kind}).\n`);
        if (copy.committed) {
          copyCommitted = true;
          // The copy commit changes one file under docs/plans, so the end-to-end result of its parent holds for it too.
          if ((endToEnd.kind === "passed" || endToEnd.kind === "passed before") && endToEnd.commit === head) {
            const after = readHead(options);
            if ("error" in after) {
              throw new PublishFailure(`git could not read HEAD after the commit of the copy of the page, so nothing was pushed.\n${after.error}`, 5);
            }
            record.endToEndPassed = after.commit;
            writePublishRecord(folder, record);
          }
        }
      }
      if (checksOnly || detected === undefined) {
        const forgeless = readOrigin(located.root, deps.env).remote === undefined;
        io.stdout(
          `cstack publish: the checks are done. Nothing was pushed, because of --checks-only.${forgeless ? "" : " The deliver phase stays open until `cstack publish` pushes the branch."}\n`,
        );
        if (forgeless) recordDelivered(run, deps);
        return 0;
      }
      const forge = detected;
      const pushed = pushBranch(branch, options, { run: run.run, integration: settings.integration });
      if (pushed !== undefined) {
        record.pushes.push({ commit: pushed, time: new Date(deps.now()).toISOString() });
        // The checks result belongs to the last push, so the result of the previous push no longer applies.
        delete record.checks;
        writePublishRecord(folder, record);
        madeNow += 1;
      }
      const github = forge.kind === "github";
      const found = github ? findGithubPullRequest(forge, branch, options) : findGitlabMergeRequest(forge, branch, options);
      const create = github ? createGithubPullRequest : createGitlabMergeRequest;
      const section = checksSection(fresh.record, old.record, endToEnd.pullRequestLine, copyCommitted);
      let sectionFailure: string | undefined;
      if (found === undefined) {
        record.pullRequest = create(
          forge,
          { branch, target: targetBranch, title: pullRequest.title, body: [pullRequest.body, section].filter((part) => part !== "").join("\n\n") },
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
          io.stderr(`cstack publish: the section of the checks in the pull request is out of date, because ${sectionFailure}. The push is done and the pull request is open. Run \`cstack publish --run ${run.run}\` once more. When it fails again, tell the user that the section of the checks is out of date.\n`);
        }
      }
      writePublishRecord(folder, record);

      const pushedRead = readHead(options);
      if ("error" in pushedRead) {
        throw new PublishFailure(
          `git could not read HEAD after the push, so cstack publish did not wait for the checks. The push is done and the pull request is open.\n${pushedRead.error}`,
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
      const verdict = describeOutcome(outcome, pushedCommit, forge.kind, run.run);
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
          `cstack publish: ${verdict.message} The pull request is open, but ${comments.failed.length} waiting comment(s) could not be posted. Run ${publishCommand(run.run)} once more to post them. If they still fail, tell the user which waiting comments still wait.\n${lines}${summary(record, madeNow)}`,
        );
        return 5;
      }
      io.stdout(`${record.pullRequest}\n${verdict.message}\n${pushesLine(record, madeNow)}`);
      if (sectionFailure !== undefined) return 5;
      recordDelivered(run, deps);
      return 0;
    } catch (error) {
      if (!(error instanceof PublishFailure)) throw error;
      io.stderr(`cstack publish: ${error.message}\n${error.exitCode === 5 && !error.ownAction ? `${toolFailedAction(run.run)}\n` : ""}${summary(record, madeNow)}`);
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
