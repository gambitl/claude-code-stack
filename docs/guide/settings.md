# The settings file

The file `.cstack/settings.json`, at the root of your repository, holds the choices of the repository for a run of `resolve-issue`. It tells `cstack` how to run the tests, how to bring a branch up to date and who reviews the branch. This page describes each key.

## How cstack reads the file

`cstack next` reads the file at each phase of a run. It prints the values above the guide of the phase, and it marks each value that comes from the default. These values win over any default that a guide gives.

When the file is missing, `cstack` uses the default value of every key. When the file is invalid, `cstack next` prints the reason and exits with code 3. It prints no guide in that case.

Commit the file on the default branch. During the build phase, the run compares the file on the branch with the file on the target branch. When the branch changed the file, the run stops and asks you to confirm the change. The reason is that a branch could otherwise choose its own reviewer. The run does not stop when the page of the run already accepts this change.

An older `cstack` refuses a key that it does not know. So use a new key only when every computer that works on the repository runs a version that knows it. The sections below name the first version that knows each recent key.

## A full example

Here is a full example. Copy it and change the test commands to yours. The settings template of the skill also holds the key `strictHomePaths`, which version 0.8.0 refuses. So with 0.8.0, copy this example and not the template.

```json
{
  "version": 1,
  "integration": "rebase",
  "recordsLanguage": "English",
  "forbiddenTools": [],
  "testCommands": {
    "all": "npx vitest run",
    "file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}",
    "report": "junit"
  }
}
```

## `version`

This key is required. Its value is the number 1, which is the only version of the settings format.

## `testCommands`

This key holds the commands that run your tests. Without it, the independent reviewer saves its report but runs no test. `cstack publish` skips the check of the new tests, and it says so. When the branch changed a test file that already exists, `cstack publish` refuses the push with exit code 3.

- `all` runs the whole test suite. This key is required inside `testCommands`. It must not hold `{file}`.
- `file` runs one test file. Write the placeholder `{file}` exactly once. `cstack` replaces it with the path of the test file.
- `report`, `endToEnd` and `endToEndTimeoutMinutes` are described in the next two sections.

Each command is one line of text. `cstack` refuses an empty command, a line break and any other control character.

### A test report per case

By default, `cstack` knows only whether a test command passed or failed. A test report per case tells `cstack` the result of each test case. A test case is one test, such as one `it(...)` in vitest or one test function in pytest. The report uses the JUnit XML format, which both vitest and pytest can write.

`cstack publish` needs this report to check the tests before the push. Without it, `cstack publish` exits with code 3 when a test needs checking.

To turn the report on, first write the placeholder `{report}` once in `testCommands.file`. Then add the key `"report": "junit"`. The value `"junit"` is the only one that `cstack` accepts.

Here is an example for vitest. It keeps the usual console output and also writes the report.

```json
{
  "testCommands": {
    "file": "npx vitest run --reporter=default --reporter=junit --outputFile.junit={report} {file}",
    "report": "junit"
  }
}
```

Here is an example for pytest.

```json
{
  "testCommands": {
    "file": "pytest --junitxml={report} {file}",
    "report": "junit"
  }
}
```

For each test run, `cstack` replaces `{report}` with a path in a temporary folder of that run. It deletes the folder when the test run ends, so it never reads a report of an old run as the current one. When the report is missing or is not valid JUnit XML, `cstack` still keeps the exit code and the output of the test run. It reports the problem next to them.

`cstack` refuses the settings file in these cases.

- The `report` value is not `"junit"`.
- The `report` key exists without `file`.
- The `report` key exists, but `file` has no `{report}`.
- The `file` command has `{report}`, but there is no `report` key.
- The `{report}` placeholder appears more than once in `file`.
- The placeholder appears in `all` or in `endToEnd`.

The first version that knows the key `report` is 0.4.0.

### Integration and end-to-end tests at the push

An integration test checks that several parts of your product work together. An end-to-end test runs the product the way a user does. When your repository has such tests, `cstack publish` can run them before each push.

To turn this on, write the command of these tests in the key `endToEnd` of `testCommands`. The command may run integration tests too, even though the key only names end-to-end tests. Here is an example.

```json
{
  "testCommands": {
    "all": "npx vitest run",
    "endToEnd": "npx playwright test"
  }
}
```

`cstack publish` runs this command from the root of the repository before each push. When it also runs `testCommands.all`, it runs this command afterwards.

`cstack publish` refuses the push with exit code 1 in three cases.

- The command fails. `cstack publish` then prints the end of its output.
- The command changes a file that git tracks. `cstack publish` then names each such file.
- `HEAD` moves while the command runs.

When git fails after the command, `cstack publish` exits with code 5 and pushes nothing. This happens, for example, when git cannot read `HEAD` or list the changed files.

When the command passes, `cstack publish` remembers the commit. It does not run the command again on that same commit. This matters when you run `cstack publish` again only to wait for the checks.

The command gets ten minutes by default. To give it more time, write a whole number of minutes from 1 to 1440 in the key `endToEndTimeoutMinutes` of `testCommands`. When the command reaches its limit, `cstack publish` stops it and refuses the push. When the command ends, `cstack publish` also stops every process that it left running, such as a server that a test started.

At every push, the body of the pull request says whether these tests passed. Without the key `endToEnd`, the body and the output of `cstack publish` say that the repository has no integration or end-to-end test. The settings template of the skill does not show these keys. A sample command would fail in a repository that has no such tests.

The `resolve-issue` skill runs this command only through `cstack publish`. The independent review and the update of the branch skip `endToEnd` when they run the commands of `testCommands`.

`cstack` refuses the settings file in these cases.

- The `endToEnd` command is empty or holds a line break.
- It holds `{file}` or `{report}`.
- Its first word is in `forbiddenTools`.
- The key `endToEndTimeoutMinutes` is not a whole number from 1 to 1440.
- The key `endToEndTimeoutMinutes` appears without `endToEnd`.

The first version that knows these two keys is 0.7.0.

## `integration`

This key says how `cstack publish` brings the branch of the run up to date with its target branch, before the first push. The value is `"rebase"` or `"merge"`, and the default is `"rebase"`.

With `"rebase"`, git replays the commits of the branch on top of the target branch. With `"merge"`, git adds a merge commit that brings the target branch into the branch. `cstack publish` never forces a push. So it updates the branch only while the branch is not on the remote yet.

## `recordsLanguage`

This key names the language of every text that the run writes. These texts are the page of the run, the pull request, the comments on the tickets and the retrospective. The default is `"English"`. The conversation with you still follows your own language.

The value is 1 to 40 letters, spaces and hyphens, and it starts with a letter.

## `forbiddenTools`

This key holds a list of command names, such as `["curl"]`. No command of `testCommands` may start with one of these names. `cstack` refuses the settings file when one does. The default is an empty list.

Each name is 1 to 64 characters long. It holds only letters, digits and the characters `.`, `_`, `+` and `-`.

## `review`

This key chooses the agent and the model of the independent review. The independent reviewer is the agent that reviews the branch after the build, before the pull request opens. When you write the key, give both `agent` and `model`. The default is the agent `claude` with the model `opus`.

```json
{
  "review": { "agent": "claude", "model": "opus" }
}
```

When the agent is `claude`, the run starts the reviewer of the skill, `resolve-issue:pr-reviewer`, with this model. Any other agent, such as `codex`, starts only through a launcher that Claude Code or Orca offers for that agent. In Orca, that launcher is an Orca worker. When no launcher exists for the agent, the run stops and asks you.

The agent name is 1 to 32 lowercase letters, digits and hyphens, and it starts with a letter. The model name holds letters, digits and the characters `.`, `_`, `-`, `[` and `]`.

## `strictHomePaths` (from 0.9.0)

From 0.9.0, `cstack publish` commits a copy of the page of each run into `docs/plans/`. Before it writes that copy, it refuses a page that holds the path of your own home folder. [The commands](commands.md#the-copy-of-the-page-from-090) explains the copy.

By default, the check looks only for your own home folder. A page that quotes another home folder passes, such as `/home/node/app` inside a container. To refuse every home folder, set the key `strictHomePaths` to `true`.

```json
{
  "strictHomePaths": true
}
```

Then `cstack publish` refuses every path under `/Users/<name>/` or `/home/<name>/`. It also refuses the dashed form `-Users-<name>-` that Claude Code gives to project folders. It still accepts the sample names `user`, `someone` and `runner`. So a page can show an example path such as `/Users/user/repo`.

The default value is `false`. `cstack` refuses the settings file when the value is not `true` or `false`. Version 0.8.0 does not know this key, so it refuses a settings file that holds it.

## `commitSubjectPattern`

The subject of a commit is the first line of its message, such as `fix(cli): read the saved break time`. You can ask `cstack publish` to check the subject of every commit of the branch before it pushes. To turn the check on, write a regular expression in the key `commitSubjectPattern`. Without this key, `cstack publish` checks no subject.

`cstack publish` reads the commits that the branch has and the target branch lacks. It skips merge commits. When a subject does not match the pattern, `cstack publish` refuses to push. Its message names each such commit by its short hash, and it quotes its subject.

A run cannot rewrite a commit, because the hook refuses `git commit --amend`. So the run stops and asks you. You rewrite each subject yourself, in your own terminal. The message names the refused commits from the oldest to the newest. Run `git rebase -i --rebase-merges <commit>^`, where `<commit>` is the first commit that the message names. Then mark each refused commit with the word `reword`. This rewrites only the refused commits and the commits that follow them. The option `--rebase-merges` keeps the merge commits. Change only the first line of each message.

`cstack` reads the pattern with no flag. The check looks for a match anywhere in the subject. So start the pattern with `^` when it describes the start of the subject. `cstack` refuses the settings file when the value is not a valid regular expression.

Here is a pattern that asks for a scope on every type except `docs` and `chore`. The scope must be one of the words `cli`, `skill` and `tests`.

```json
{
  "commitSubjectPattern": "^((docs|chore)(\\([a-z-]+\\))?|[a-z]+\\((cli|skill|tests)\\)): \\S"
}
```

This pattern accepts `fix(cli): read the saved break time` and `docs: add the plan of #167`. It refuses `fix: read the saved break time`, because that subject has no scope.

The first version that knows this key is 0.6.0.

## Keys that left cstack

The settings file no longer accepts the keys `setupCommand` and `watchIntervalMinutes`. When your file still holds one of them, `cstack` refuses the file, and the message tells you to remove the line.

- `setupCommand` named the command that prepares a new workspace, such as `npm ci`. Orca now runs that command. [Use cstack with Orca](orca.md) explains how.
- `watchIntervalMinutes` served the command `cstack wave`, which left `cstack`.

A settings file copied from an older template holds `watchIntervalMinutes`. So remove that line after you update `cstack`.

The key `commitAttribution` left too. `cstack` refuses it like any key that it does not know, so remove it.
