/**
 * Runs the wording checks of this repository on a draft, before the draft becomes a file.
 *
 * Command, from the repository root:
 *   node cstack/scripts/check-wording.ts <draft> <place>
 *
 * The draft is a file with the text. The place is the path where the text will live.
 * The script registers a resolve hook, because the check modules import each other with a
 * `.js` ending and Node needs the `.ts` file. The script never ships: "files" in package.json
 * lists only dist, skills and guides.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && specifier.endsWith(".js") && context.parentURL) {
      const ts = new URL(specifier.replace(/\.js$/, ".ts"), context.parentURL);
      if (existsSync(fileURLToPath(ts))) return nextResolve(ts.href, context);
    }
    return nextResolve(specifier, context);
  },
});

const usage = "Usage: node cstack/scripts/check-wording.ts <draft> <place>";
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const helpers = join(repoRoot, "cstack", "test", "helpers");

type Problem = { line: number; message: string };
type Check = { name: string; applies: (place: string) => boolean; run: (text: string, place: string, existing?: string) => Problem[] };

function fail(reason: string): void {
  console.error(`${reason}\n${usage}`);
  process.exitCode = 2;
}

async function main(): Promise<void> {
  const [draft, place, ...extra] = process.argv.slice(2);
  if (draft === undefined || place === undefined || extra.length > 0) return fail("Wrong number of arguments.");
  let text: string;
  try {
    text = readFileSync(draft, "utf8");
  } catch (error) {
    return fail(`Cannot read the draft: ${(error as Error).message}`);
  }
  const relativePlace = relative(repoRoot, resolve(place)).split(sep).join("/");
  if (relativePlace.startsWith("..") || relativePlace === "") return fail(`The place ${place} is outside the repository.`);

  const absolutePlace = resolve(place);
  const folder = dirname(absolutePlace);
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    return fail(`The folder of the place ${place} does not exist. The place is a path from the repository root, so run the script from there.`);
  }
  const existing = existsSync(absolutePlace) && statSync(absolutePlace).isFile() ? readFileSync(absolutePlace, "utf8") : undefined;

  const owned = await import(pathToFileURL(`${helpers}/owned-values.ts`).href);
  const publicText = await import(pathToFileURL(`${helpers}/fixtures-public.ts`).href);
  const orca = await import(pathToFileURL(`${helpers}/orca-workers.ts`).href);
  const mentions = await import(pathToFileURL(`${helpers}/command-mentions.ts`).href);
  const checks: Check[] = [
    {
      name: "the values that the settings own",
      applies: owned.ownedValuesApply,
      run: (draftText, _place, existing) => owned.ownedValueProblems(draftText, existing),
    },
    {
      name: "the rule against starting Orca workers",
      applies: orca.orcaWorkerRuleApplies,
      run: (draftText) => orca.orcaWorkerProblems(draftText),
    },
    {
      name: "the names of a sample home folder",
      applies: publicText.sampleNamesApply,
      run: (draftText) => publicText.homePathProblems(draftText),
    },
    {
      name: "the scan of command mentions",
      applies: mentions.mentionScanApplies,
      run: (draftText) => mentions.mentionProblems(draftText),
    },
  ];

  const ran = checks.filter((check) => check.applies(relativePlace));
  if (ran.length === 0) {
    console.log(`No wording check applies to ${place}.`);
    return;
  }
  const problems = ran.flatMap((check) => check.run(text, relativePlace, existing)).sort((a, b) => a.line - b.line);
  if (problems.length === 0) {
    console.log(`No problem found by: ${ran.map((check) => check.name).join(", ")}.`);
    return;
  }
  for (const problem of problems) console.log(`${draft}:${problem.line}: ${problem.message}`);
  process.exitCode = 1;
}

await main();
