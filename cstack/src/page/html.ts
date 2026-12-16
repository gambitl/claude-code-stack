// WHY: ADR-ART-A (docs/decisions/ADR-ART-A-the-page-replaces-the-plan-file.md).
// The HTML file holds everything it shows, and every text that comes from the page or the run state is escaped first.
import { scan } from "../markdown-scan.js";
import { readPage } from "./read.js";
import { escapeHtml, inlineToHtml, markdownToHtml, type VisualContent } from "./markdown.js";
import type { FactSource } from "../facts.js";

type PageStateName = "blocked" | "missed stop" | "decision" | "delivery" | "none";

const BANNERS: Record<Exclude<PageStateName, "none">, string> = {
  blocked: "The ticket is blocked.",
  "missed stop": "The build is done, and a decision waits for your answer before the push.",
  decision: "A decision waits for your answer.",
  delivery: "The ticket is delivered.",
};

const CONTENT_SECURITY_POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
const STYLE =
  "body{font-family:sans-serif;max-width:60em;margin:2em auto;padding:0 1em;line-height:1.5}" +
  ".source{color:#666;font-size:.85em}" +
  ".banner{border:1px solid #999;padding:.5em 1em;margin-bottom:1.5em}" +
  "iframe{width:100%;min-height:24em;border:1px solid #ccc}" +
  "img{max-width:100%}" +
  "pre{overflow-x:auto}";

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A value from the run state or from `publish.json`, as text: a string stays, anything else becomes its JSON text. */
function text(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value) ?? String(value);
}

export interface WaitingStop {
  number: unknown;
  topic: unknown;
  question: unknown;
  moment: unknown;
}

/** The state of the page and the waiting stops in the order of their number. It never throws on a damaged state. */
export function choosePageState(state: unknown): { state: PageStateName; stops: WaitingStop[] } {
  const record = isObject(state) ? state : {};
  const stops = (Array.isArray(record.stops) ? record.stops : [])
    .filter(isObject)
    .filter((stop) => !stop.answer)
    .map((stop) => ({ number: stop.number, topic: stop.topic, question: stop.question, moment: stop.moment }));
  const order = (stop: WaitingStop) => (typeof stop.number === "number" ? stop.number : Number.MAX_SAFE_INTEGER);
  stops.sort((a, b) => order(a) - order(b));
  let name: PageStateName = "none";
  if (stops.some((stop) => stop.topic === "blocked")) name = "blocked";
  else if (stops.some((stop) => stop.moment === "after-build")) name = "missed stop";
  else if (stops.length > 0) name = "decision";
  else if (Array.isArray(record.verdicts)) {
    const afterBuild = record.verdicts.filter((verdict) => isObject(verdict) && verdict.moment === "after-build");
    const last = afterBuild.at(-1);
    if (isObject(last) && last.value === "go") name = "delivery";
  }
  return { state: name, stops };
}

export interface PageHtmlInput {
  run: string;
  page: string;
  state: unknown;
  /** The content of each visual, by its name. */
  visuals: Map<string, VisualContent>;
  /** The `pullRequest` of `publish.json`, of any type. */
  pullRequest?: unknown;
}

function sourceHtml(source: FactSource): string {
  if (source.kind === "file") return `<code>${escapeHtml(source.path)}</code>, line ${source.line}: "${escapeHtml(source.quote)}"`;
  if (source.kind === "ticket") return `the ticket ${escapeHtml(source.key)}`;
  return `the user, on ${escapeHtml(source.date)}`;
}

export function buildPageHtml(input: PageHtmlInput): string {
  const read = readPage(input.page);
  const { state, stops } = choosePageState(input.state);
  const record = isObject(input.state) ? input.state : {};

  const visuals = new Map<string, VisualContent>();
  for (const visual of read.visuals) {
    visuals.set(`${visual.line}:${visual.name}`, input.visuals.get(visual.name) ?? { kind: "missing" });
  }
  const factAt = new Map(read.facts.map((fact) => [fact.line, fact]));

  const body: string[] = [];
  if (state !== "none") {
    const waiting = stops.map(
      (stop) => `<p>Stop ${escapeHtml(text(stop.number))}, on the topic ${escapeHtml(text(stop.topic))}:</p>\n${markdownToHtml(text(stop.question))}`,
    );
    body.push(`<div class="banner">\n<p>${BANNERS[state]}</p>\n${waiting.join("\n")}\n</div>`);
  }

  const omit = new Set<number>();
  if (state === "delivery" || state === "missed stop") {
    const lines = input.page.split(/\r?\n/);
    if (lines.at(-1) === "") lines.pop();
    const { headings } = scan(lines);
    const first = headings.find((heading) => heading.level === 2 && heading.text === "Decisions taken alone");
    if (first) {
      const next = headings.find((heading) => heading.line > first.line && heading.level <= 2);
      for (let line = first.line; line < (next?.line ?? lines.length + 1); line++) omit.add(line);
    }
    const items: string[] = [];
    if (isObject(record.noNewBehaviour)) items.push(`No new behaviour: ${inlineToHtml(text(record.noNewBehaviour.reason))}`);
    for (const decision of read.decisions) items.push(inlineToHtml(decision.text));
    body.push("<h2>Decisions taken alone</h2>");
    body.push(items.length ? `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>` : "<p>The agents took no decision alone.</p>");
  }

  body.push(
    markdownToHtml(input.page, {
      visuals,
      omit,
      listItem: (line) => {
        const fact = factAt.get(line);
        return fact ? `${inlineToHtml(fact.text)}<div class="source">Source: ${sourceHtml(fact.source)}</div>` : undefined;
      },
    }),
  );

  if (input.pullRequest !== undefined && input.pullRequest !== null && input.pullRequest !== "") {
    const link = text(input.pullRequest);
    const shown = escapeHtml(link);
    body.push(`<p>Pull request: ${link.startsWith("https://") ? `<a href="${shown}">${shown}</a>` : shown}</p>`);
  }

  return [
    "<!DOCTYPE html>",
    "<html>",
    "<head>",
    `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">`,
    '<meta charset="utf-8">',
    `<title>Page of the run ${escapeHtml(input.run)}</title>`,
    `<style>${STYLE}</style>`,
    "</head>",
    "<body>",
    ...body,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}
