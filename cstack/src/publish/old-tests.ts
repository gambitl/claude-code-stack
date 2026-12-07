import { spawnSync } from "node:child_process";
import { listCommitFiles, listUnitCommits, targetRef } from "../plan/commits.js";
import { isTestFile } from "../unit-files.js";
import { PublishFailure } from "./branch.js";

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
}

export interface OldTests {
  target: OldTestFile[];
  units: OldTestFile[];
}

function git(root: string, args: string[]): Buffer {
  const r = spawnSync("git", ["--literal-pathspecs", "-c", "color.ui=never", ...args], { cwd: root, maxBuffer: 1 << 30 });
  if (r.status !== 0) {
    throw new PublishFailure(`git ${args[0]} failed: ${(r.stderr ?? Buffer.alloc(0)).toString().trim()}`, 5);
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

  const changed = names(root, ["diff-tree", "-r", "-z", "--name-only", "--no-renames", "--diff-filter=MDT", base, "HEAD"]);
  for (const file of changed.filter((f) => isTestFile(f, "") && has(root, `${base}:${f}`))) {
    const patch = patchOf(root, base, file);
    if (patch.length > 0) result.target.push({ file, version: "the target branch", from: base, units: [], atHead: atHead(file), patch });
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
      const version = `unit${numbers.length > 1 ? "s" : ""} ${numbers.join(" and ")}`;
      result.units.push({ file, version, from: hash, units: numbers, atHead: atHead(file), patch });
    }
  }
  return result;
}
