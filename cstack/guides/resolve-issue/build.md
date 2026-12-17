# Phase `build`: the builder builds, then two readers read the branch

In this phase one builder builds the ticket. Then an independent reviewer reviews the branch, and the CTO advisor reads the result.

## Hand the build to the builder

Launch a fresh sub-agent, `resolve-issue:builder`. Give it these inputs and nothing from the conversation.

- The page path, which `cstack page save` printed.
- The run name.
- The repository path.
- The conventions file path.
- The path of `writing.md` in the skill folder.
- The settings block that `cstack next` printed.
- The ticket key and the tracker name.

Wait for its final message in this same turn, and never end your turn while the builder runs. The first line of that message names its kind, `done`, `stop` or `failed`. When it names no kind, treat it as `failed`.

The builder commits its work. The builder may have saved the page. So before you change the page, copy the stored page and its visuals again, with the Read tool, from the folder that `cstack page save` printed. Store it again with `cstack page save <file> --run <run name>`, as you did in the check phase.

### Report `done`

Go on with the check of the settings below.

### Report `stop`

The builder recorded the stop, and its report gives the number. Put the decisions of the stop first on the page, before every other part. Store the page, run `cstack page html --run <run name>`, and give the user the path that it prints. Ask each decision as the verdict `stop` of `cstack guide check` says.

Then send a message to the same builder. It tells the builder only to read the answer in the run state, and then to go on with the build. When that builder is gone, launch a fresh one with the same inputs. It starts from the page, the run state and the branch.

### Report `failed`

Tell the user what the builder reports. End the run with its retrospective, as `cstack guide deliver` says.

## Check the settings

The settings are read from the file on disk, not from a committed copy. A branch that edits `.cstack/settings.json` could choose its own reviewer. So first run `git diff --name-only <target branch> -- .cstack/settings.json`. It compares the target branch with your working tree, so it also shows changes that are not committed. Also run `git status --porcelain -- .cstack/settings.json`, which shows a file that git does not track yet.

When either command prints something, look on the page for a line that accepts this change. If there is none, open a stop with `cstack report submit question --topic security --run <run name>`. Name the change, and ask the user to confirm it as at the verdict `stop`.

## The independent review

The `review` setting names the agent and the model of the review. Give the reviewer these inputs and nothing more: the repository path, the branch name, the target branch, the page path, the ticket key, the tracker name, the run name and the conventions file path. It reviews the local branch against its target, because the pull request does not exist yet.

- When the agent is `claude`, launch `resolve-issue:pr-reviewer`. Pass a model only when `.cstack/settings.json` has a `review` key.
- Any other agent name is started only through a launcher that the harness offers for that exact agent, such as an Orca worker. In Orca, that launcher is `orca orchestration worker-start` with `--agent` set to the agent of the `review` setting. Never run the name as a command. When the harness offers no launcher for it, open a stop with `cstack report submit question --topic blocked --run <run name>` that names the agent, and ask the user as at the verdict `stop`.

A reviewer that is not Claude does not read the prompt of `resolve-issue:pr-reviewer`. Give it the text of `agents/pr-reviewer.md` in the skill folder, without its header, as its task. Tell it in its task to end by piping its report into `cstack report submit independent-review --run <run name>`, in a shell call with the longest time limit it has.

Read its report. Write each judgment call of the reviewer on the page under `## Decisions taken alone`, so that the pull request tells it.

## The reading after the build

Launch a fresh sub-agent, `resolve-issue:cto-review`, with the moment `after-build`. Give it the inputs of the check phase, and the target branch too. The advisor records its own verdict.

The verdict is `go` or `stop`. The advisor never gives `send-back` after the build.

- At `go`, no stop is due. Go on to the end of the phase.
- At `stop`, the advisor found a decision on the four topics that the agents took alone. Put each such decision first on the page, store it, run `cstack page html --run <run name>`, and ask the user as at the verdict `stop` of `cstack guide check`.

When the answer keeps the decision, go on to the end of the phase. When the answer changes a decision, the build phase is still open. Tell the same builder to read the answer in the run state and to change the code. Run the independent review again, then the reading after the build again.

When the advisor fails, open a stop as `cstack guide check` says for the moment `before-code`.

## A question for a person outside the run

A question for someone who is not in this run goes on the page, under `## Questions for a person outside the run`. The maintainer decides whether to send it.

## Close the phase

Run `cstack next --done build --run <run name>`.
