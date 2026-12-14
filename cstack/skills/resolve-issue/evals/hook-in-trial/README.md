# The eval case of the hook in a trial

This case checks one thing. Does the hook of the plugin run inside a trial, in the main session and in a sub-agent?

## What the case does

The setup builds a tiny repository in a temporary folder outside your repository. The repository holds a plan file, and a run is in progress. The setup arms the hook, but it never runs the hook. So the workspace holds no trace and no log of the hook before the trial starts.

The trial then does three things. The main session saves the output and the exit code of `git rev-parse --git-dir` in the file `eval-git.txt`. Then it runs `git stash list` once, and the hook should refuse that command. Then it starts a `general-purpose` agent, which runs `git stash list` once too.

## What the four graders show

The grader `stash-called` passes when a Bash call of the trial holds `git stash list`. Without that call, the hook had nothing to refuse.

The grader `hook-trace` passes when the trace file of the hook exists in the run folder. Only `cstack hook pre-tool-use` writes this file, so it proves that the hook ran during the trial.

The grader `hook-refused-main` passes when the hook log holds a refusal of the rule `git-unsafe` for the main session.

The grader `hook-refused-sub-agent` passes when the hook log holds the same refusal for any agent other than the main session. It accepts the name "unknown agent" too, because a built-in agent may reach the hook without its type.

## The file eval-git.txt

The file `eval-git.txt` holds the output and the exit code of `git rev-parse --git-dir` in the Bash of the trial. No grader reads it. It only helps you to explain a failure, for example when the hook could not find the git folder.

## Why one trial is enough

The hook either runs or it does not. So the case has `runs: 1`, and every command that runs it says `--runs 1`.

## The command

Run this command from the root of the repository. Replace the plugin folder, and replace the last value with a folder outside the repository.

```
claude plugin eval <plugin folder> --case hook-in-trial --scaffold --trust-plugin --allow-tools Bash --ablation none --runs 1 --no-publish --keep-temp --output-dir <a folder outside the repository>
```

The plugin folder that you give and the `cstack` on your PATH must come from the same version. To measure an installed release, build the plugin folder from its tag with `git archive`, and add the `evals/` folder of your checkout to it.

The run records of a kept trial sit in the folder `cstack` of its git folder, under `runs/hook/`. Read them with a file reader, because the hook refuses a shell command that names that folder.

A trial runs in the permission mode "dontAsk". The case never runs in continuous integration, because it starts real Claude Code sessions.

## How to read the result

The score of each run is in `aggregate-result.json`, in the output folder. The tokens of each trial are in the line of type `result` at the end of each kept trace.

## How to remove the kept folders

The trials keep their folders and make them read-only. To delete one, run `chmod 700` on the kept folder and on its `sealed` folder, then delete it. Never run git inside a kept folder.

If results ever land in `cstack/skills/resolve-issue/evals/results/`, git ignores them. Delete them before you install the skills.
