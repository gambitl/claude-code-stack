// WHY: these kinds write only state.json (ADR-ART-B). They never read the plan file, so a run with no plan can record them.
import { MOMENTS, RunStateError, TOPICS, readState, writeState, type Moment, type RunState, type Topic, type Verdict } from "../run-state.js";
import { REPORT_KINDS } from "./reports.js";

export const RECORD_KINDS = ["go", "stop", "send-back", "question", "answer", "no-new-behaviour"] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const ALL_KINDS: readonly string[] = [...REPORT_KINDS, ...RECORD_KINDS];

export const isRecordKind = (kind: string): kind is RecordKind => (RECORD_KINDS as readonly string[]).includes(kind);

const TAKES_MOMENT: readonly string[] = ["go", "stop", "send-back"];
const TAKES_TOPIC: readonly string[] = ["stop", "question"];

/** Checks the words of the command line. Returns the sentence to print, or nothing when every word is allowed. */
export function checkWords(kind: string, moment: string | undefined, topic: string | undefined): string | undefined {
  if (!ALL_KINDS.includes(kind)) return `The kind ${kind} is not allowed. Allowed kinds: ${ALL_KINDS.join(", ")}.`;
  if (moment !== undefined && !TAKES_MOMENT.includes(kind)) return `The kind ${kind} does not take --moment.`;
  if (topic !== undefined && !TAKES_TOPIC.includes(kind)) return `The kind ${kind} does not take --topic.`;
  if (TAKES_MOMENT.includes(kind)) {
    if (moment === undefined) return `The kind ${kind} needs --moment before-code or --moment after-build.`;
    if (!(MOMENTS as readonly string[]).includes(moment)) return `The moment ${moment} is not allowed. Allowed moments: ${MOMENTS.join(", ")}.`;
  }
  if (TAKES_TOPIC.includes(kind)) {
    if (topic === undefined) return `The kind ${kind} needs --topic <topic>. Allowed topics: ${TOPICS.join(", ")}.`;
    if (!(TOPICS as readonly string[]).includes(topic)) return `The topic ${topic} is not allowed. Allowed topics: ${TOPICS.join(", ")}.`;
    if (kind === "stop" && topic === "advisor-failed") {
      return "The topic advisor-failed serves only a question after a failed CTO advisor, so the kind stop does not take it.";
    }
  }
  return undefined;
}

export type RecordResult = { ok: true; line: string } | { ok: false; reason: string };

/** Reads the state fresh, adds one record and writes the whole state back. Nothing waits between the read and the write. */
export function applyRecord(
  cwd: string,
  run: string,
  record: { kind: RecordKind; moment?: string; topic?: string; text: string },
  now: Date = new Date(),
): RecordResult {
  const { kind, text } = record;
  if (text.trim() === "") return { ok: false, reason: `A ${kind} report needs a text that is not empty.` };
  const state: RunState | undefined = readState(cwd, run);
  if (!state) throw new RunStateError(`The run ${run} does not exist.`);
  const time = now.toISOString();
  const moment = record.moment as Moment | undefined;
  const topic = record.topic as Topic | undefined;
  let line: string;
  if (kind === "go" || kind === "send-back" || kind === "stop") {
    const value: Verdict = kind;
    state.verdicts = [...(state.verdicts ?? []), { moment: moment!, value, time, text }];
    line = `Recorded the verdict ${value} of the moment ${moment}.`;
    if (kind === "stop") {
      const number = (state.stops?.length ?? 0) + 1;
      state.stops = [...(state.stops ?? []), { number, time, topic: topic!, question: text, moment: moment! }];
      line = `Recorded the verdict stop of the moment ${moment}, and opened stop ${number} on the topic ${topic}.`;
    }
  } else if (kind === "question") {
    const number = (state.stops?.length ?? 0) + 1;
    state.stops = [...(state.stops ?? []), { number, time, topic: topic!, question: text }];
    line = `Opened stop ${number} on the topic ${topic}.`;
  } else if (kind === "answer") {
    const waiting = state.stops?.find((stop) => stop.answer === undefined);
    if (!waiting) return { ok: false, reason: "No stop waits for an answer, so the answer was not recorded." };
    waiting.answer = { time, text };
    line = `Recorded the answer to stop ${waiting.number}.`;
  } else {
    if (state.noNewBehaviour) {
      return { ok: false, reason: `The run already records the line "no new behaviour", since ${state.noNewBehaviour.time}. It was not recorded again.` };
    }
    state.noNewBehaviour = { reason: text, time };
    line = 'Recorded the line "no new behaviour" with its reason.';
  }
  writeState(cwd, run, state);
  return { ok: true, line };
}
