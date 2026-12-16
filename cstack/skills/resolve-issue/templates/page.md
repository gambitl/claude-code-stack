# <ticket key>: <ticket title>

<!-- This is the page of the run. The lead session, the builder, the CTO advisor and the independent reviewer all read it, and the maintainer reads it as an HTML file. Write it in the language of the conversation, except the pull request place, which uses the records language of the settings. Keep it short. The three places at the end have a fixed form. Every other part is free prose, so cut or add parts as the ticket needs. -->

## What the ticket asks

<!-- Say it in a few sentences, with the goal and the acceptance criteria that matter. Do not copy the whole ticket, because every agent reads the ticket itself. -->

## Comments that matter

<!-- Copy here each comment of the ticket that changes what to build, with its author and its date as the source. Write none when no comment matters. -->

## Rules of the brief

<!-- One line for each rule that the message which started this run gives. End each line with "(<date>, from the brief of the run)". A rule of the coordinator that quotes no choice of the user ends with "(<date>, from the coordinator)". Never copy a secret. Write none when the run has no rule. -->

## Approach

<!-- What you will build, and why this way. Name the files to change and the tests to write. -->

## Questions for a person outside the run

<!-- A question for someone who is not in this run never goes into the pull request. Write it here, and the maintainer decides whether to send it. Write none when there is no such question. -->

## Sourced facts

<!--
Write one line for each fact that the approach relies on. A fact belongs here when the approach would change if the fact were wrong.
A line is "- <the fact> Source: <the source>". A source has one of three forms:
- `<path from the repository root>`, line <n>: "<the text of that line, copied as it is>"
- the ticket <key>
- the user, on <YYYY-MM-DD>
Write the word none when no fact is needed.
-->
none

## Decisions taken alone

<!--
Write one line for each choice that you take without asking the maintainer: "- <the decision>". The builder adds its own lines.
A line that says the ticket adds no new behaviour comes first, when that is true. Write the word none when there is none.
-->
none

## Pull request

<!--
The word "not yet" stays until the deliver phase. Then write a line "Title: <title>", and under it the body in a block that opens with four backticks and the word markdown and closes with four backticks. The body ends with the closing reference of the tracker.
-->
not yet
