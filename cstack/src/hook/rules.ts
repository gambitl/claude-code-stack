import { gitPush, gitUnsafe } from "./git-rules.js";
import { orcaWorkers } from "./orca-workers.js";
import { reportRoles } from "./report-roles.js";
import { installs } from "./installs.js";
import { pageSave, reviewLaunch } from "./review-and-page.js";
import { runRecords } from "./run-records.js";
import type { Rule } from "./rule.js";

// WHY: the hook stops mistakes, not an agent that hides a command on purpose. The checks of cstack at the commit
// and at the publish step stay the real safety net. docs/decisions/ADR-PVL-B-which-guard-does-what.md explains this limit.
// WHY: ADR-CCR-B, docs/decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md. Only the main session launches the
// independent reviewer, and only the main session and the builder save the page.
// WHY: orcaWorkers comes last and builds the Orca policy of docs/decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md.
export const RULES: readonly Rule[] = [gitUnsafe, gitPush, runRecords, reportRoles, installs, reviewLaunch, pageSave, orcaWorkers];
