import type { Rule } from "./rule.js";

// WHY: the hook stops mistakes, not an agent that hides a command on purpose. The checks of cstack at the commit
// and at the publish step stay the real safety net. ADR-PVL-B, which #146 writes, explains this limit.
// This list ships empty on purpose. The tickets that follow add the rules, one file each.
export const RULES: readonly Rule[] = [];
