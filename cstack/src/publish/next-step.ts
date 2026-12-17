// The sentences that name the next step of an agent when `cstack publish` refuses. Each takes the run name, so the command is ready to run.

/** The command that runs `cstack publish` again for the run. */
export const publishCommand = (run: string) => `\`cstack publish --run ${run}\``;

/** The action of every refusal that comes from a tool that failed: try once more, then tell the user. */
export const toolFailedAction = (run: string) =>
  `Run ${publishCommand(run)} once more. If it fails again, tell the user what it printed.`;

/** The action for a change of `.cstack/settings.json`. An agent never makes it, because a branch that edits the file needs a stop about security. */
export const settingsFileAction = (run: string, change: string) =>
  `Ask the user for this change to .cstack/settings.json: ${change}. Never edit that file yourself, because a branch that edits it needs a stop about security. Open that stop with \`cstack report submit question --topic security --run ${run}\`.`;
