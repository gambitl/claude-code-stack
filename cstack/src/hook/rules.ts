import { gitPush, gitUnsafe } from "./git-rules.js";
import { orcaWorkers } from "./orca-workers.js";
import { reportRoles } from "./report-roles.js";
import { installs } from "./installs.js";
import { runRecords } from "./run-records.js";
import type { Rule } from "./rule.js";

// WHY: the hook stops mistakes, not an agent that hides a command on purpose. The checks of cstack at the commit
// and at the publish step stay the real safety net. docs/decisions/ADR-PVL-B-which-guard-does-what.md explains this limit.
// WHY: orcaWorkers comes last and builds the Orca policy of docs/decisions/ADR-CCR-B-what-the-hook-refuses-during-a-run.md.
export const RULES: readonly Rule[] = [gitUnsafe, gitPush, runRecords, reportRoles, installs, orcaWorkers];
