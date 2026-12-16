import { describe, expect, it } from "vitest";
import { buildPageHtml, choosePageState } from "../../src/page/html.js";
import type { VisualContent } from "../../src/page/markdown.js";

const PAGE = [
  "# Page",
  "",
  "## Sourced facts",
  "- The tool reads one file. Source: `src/a.ts`, line 3: \"read()\"",
  "- The ticket asks for it. Source: the ticket #255",
  "- The user agreed. Source: the user, on 2026-12-16",
  "",
  "## Decisions taken alone",
  "- Use a flat list.",
  "",
  "## Pull request",
  "not yet",
  "",
].join("\n");

const build = (state: unknown, extra: { page?: string; visuals?: Map<string, VisualContent>; pullRequest?: unknown } = {}) =>
  buildPageHtml({ run: "r1", page: extra.page ?? PAGE, state, visuals: extra.visuals ?? new Map(), pullRequest: extra.pullRequest });
const stop = (number: number, topic: string, question: string, more: object = {}) => ({ number, time: "t", topic, question, ...more });

describe("choosePageState", () => {
  it("follows the order blocked, missed stop, decision, delivery, none", () => {
    expect(choosePageState({ stops: [stop(1, "architecture", "q"), stop(2, "blocked", "b")] }).state).toBe("blocked");
    expect(choosePageState({ stops: [stop(1, "architecture", "q"), stop(2, "security", "s", { moment: "after-build" })] }).state).toBe("missed stop");
    expect(choosePageState({ stops: [stop(1, "architecture", "q")] }).state).toBe("decision");
    expect(choosePageState({ verdicts: [{ moment: "after-build", value: "go" }] }).state).toBe("delivery");
    expect(choosePageState({ verdicts: [{ moment: "before-code" }] }).state).toBe("none");
    expect(choosePageState({ verdicts: [{ moment: "after-build", value: "send-back" }, { moment: "after-build", value: "go" }] }).state).toBe("delivery");
    expect(choosePageState({ verdicts: [{ moment: "after-build", value: "go" }, { moment: "after-build", value: "stop" }] }).state).toBe("none");
    expect(choosePageState({ verdicts: [{ moment: "after-build", value: "go" }, { moment: "after-build", value: "send-back" }] }).state).toBe("none");
    expect(choosePageState({}).state).toBe("none");
  });
  it("ignores an answered stop and sorts the waiting ones by number", () => {
    const result = choosePageState({ stops: [stop(3, "security", "c"), stop(1, "security", "a", { answer: { time: "t", text: "ok" } }), stop(2, "security", "b")] });
    expect(result.stops.map((s) => s.number)).toEqual([2, 3]);
  });
  it("does not crash on a damaged state", () => {
    expect(choosePageState({ stops: "no" }).state).toBe("none");
    expect(choosePageState({ stops: [1, null, "x", []] }).state).toBe("none");
    expect(choosePageState(null).state).toBe("none");
  });
});

describe("buildPageHtml banners", () => {
  it("shows each state with its sentence and its waiting stops", () => {
    const blocked = build({ stops: [stop(1, "blocked", "What now?")] });
    expect(blocked).toContain("The ticket is blocked.");
    expect(blocked).toContain("Stop 1, on the topic blocked:");
    expect(blocked).toContain("What now?");
    expect(build({ stops: [stop(2, "security", "Late?", { moment: "after-build" })] })).toContain("The build is done, and a decision waits for your answer before the push.");
    expect(build({ stops: [stop(1, "complexity", "Why?")] })).toContain("A decision waits for your answer.");
    expect(build({ verdicts: [{ moment: "after-build", value: "go" }] })).toContain("The ticket is delivered.");
  });
  it("shows no banner with no waiting stop and no verdict", () => {
    expect(build({})).not.toContain('class="banner"');
  });
  it("lets a blocked stop win over another stop, and an after-build stop win over a question", () => {
    const state = { stops: [stop(1, "architecture", "q1"), stop(2, "blocked", "q2")] };
    expect(build(state)).toContain("The ticket is blocked.");
    expect(build(state)).toContain("Stop 1, on the topic architecture:");
    expect(build({ stops: [stop(1, "architecture", "q"), stop(2, "security", "s", { moment: "after-build" })] })).not.toContain("A decision waits for your answer.");
  });
});

describe("buildPageHtml decisions taken alone", () => {
  it("puts them right after the banner in a delivery, with no new behaviour first and no repeat", () => {
    const html = build({ verdicts: [{ moment: "after-build", value: "go" }], noNewBehaviour: { reason: "only **docs**", time: "t" } });
    expect(html).toContain("<h2>Decisions taken alone</h2>\n<ul><li>No new behaviour: only <strong>docs</strong></li><li>Use a flat list.</li></ul>");
    expect(html.indexOf("Decisions taken alone")).toBeLessThan(html.indexOf("Sourced facts"));
    expect(html.split("Use a flat list.").length).toBe(2);
    expect(html.split("Decisions taken alone").length).toBe(2);
  });
  it("says that no decision was taken alone", () => {
    const page = PAGE.replace("- Use a flat list.", "none");
    expect(build({ verdicts: [{ moment: "after-build", value: "go" }] }, { page })).toContain("<p>The agents took no decision alone.</p>");
  });
  it("leaves the place where the page has it in a stop for a decision", () => {
    const html = build({ stops: [stop(1, "complexity", "Why?")] });
    expect(html.indexOf("Sourced facts")).toBeLessThan(html.indexOf("Decisions taken alone"));
    expect(html).toContain("<li>Use a flat list.</li>");
  });
});

describe("buildPageHtml document", () => {
  it("puts the source of a fact under it, and styles it grey and small", () => {
    const html = build({});
    expect(html).toContain('<div class="source">Source: <code>src/a.ts</code>, line 3: "read()"</div>');
    expect(html).toContain('<div class="source">Source: the ticket #255</div>');
    expect(html).toContain('<div class="source">Source: the user, on 2026-12-16</div>');
    expect(html).toMatch(/\.source\{color:#666;font-size:\.85em\}/);
    expect(html).not.toContain("url(");
  });
  it("starts the head with the Content Security Policy", () => {
    const html = build({});
    expect(html).toContain("<head>\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'\">");
    expect(html).toContain("<title>Page of the run r1</title>");
  });
  it("shows an SVG as an image and a sketch as a sandboxed frame", () => {
    const page = PAGE + "\n![A chart](chart.svg)\n\n![A sketch](sketch.html)\n";
    const visuals = new Map<string, VisualContent>([
      ["chart.svg", { kind: "svg", bytes: new TextEncoder().encode("<svg/>") }],
      ["sketch.html", { kind: "sketch", text: "<p>hi</p>" }],
    ]);
    const html = build({}, { page, visuals });
    expect(html).toContain('<img alt="A chart" src="data:image/svg+xml;base64,');
    expect(html).toContain('<iframe sandbox="" title="A sketch" srcdoc="&lt;p&gt;hi&lt;/p&gt;"></iframe>');
  });
  it("ends with the pull request, as a link only for https", () => {
    const html = build({}, { pullRequest: "https://github.com/x/y/pull/1" });
    expect(html).toContain('<p>Pull request: <a href="https://github.com/x/y/pull/1">https://github.com/x/y/pull/1</a></p>\n</body>');
    const plain = build({}, { pullRequest: "javascript:alert(1)" });
    expect(plain).toContain("<p>Pull request: javascript:alert(1)</p>");
    expect(plain).not.toContain("<a href");
    expect(build({})).not.toContain("Pull request: ");
  });
  it("does not crash on odd values, and shows objects and numbers as JSON text", () => {
    const html = build({ stops: [{ number: 1, topic: 7, question: { a: 1 } }] });
    expect(html).toContain("on the topic 7:");
    expect(html).toContain("{&quot;a&quot;:1}");
    expect(() => build({ stops: "nope", noNewBehaviour: 4 })).not.toThrow();
    expect(build({}, { pullRequest: { a: 1 } })).toContain("{&quot;a&quot;:1}");
  });
});

describe("buildPageHtml with hostile text", () => {
  const evil = "<script>alert(1)</script>";
  const page = [
    `# ${evil}`,
    "",
    "## Sourced facts",
    `- ${evil} Source: the ticket #1`,
    "",
    "## Decisions taken alone",
    `- ${evil}`,
    "",
    "## Pull request",
    "not yet",
    "",
    evil,
    "",
    "![s](s.html)",
    "",
  ].join("\n");
  const html = buildPageHtml({
    run: evil,
    page,
    state: {
      verdicts: [{ moment: "after-build", value: "go" }],
      noNewBehaviour: { reason: evil, time: "t" },
      stops: [stop(1, evil, evil, { moment: "after-build" })],
    },
    visuals: new Map<string, VisualContent>([["s.html", { kind: "sketch", text: `${evil}<img src=x onerror=alert(1)>` }]]),
    pullRequest: `${evil}https://x`,
  });
  it("holds no script tag and shows each tag as text", () => {
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });
  it("has no event attribute, no frame source, no allow word, and only safe addresses", () => {
    for (const tag of html.match(/<[a-zA-Z][^>]*>/g) ?? []) {
      const attributes = [...tag.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/gi)].map((match) => ({ name: match[1].toLowerCase(), value: match[2] ?? "" }));
      for (const { name, value } of attributes) {
        expect(name.startsWith("on")).toBe(false);
        if (name === "src") expect(value.startsWith("data:")).toBe(true);
        if (name === "href") expect(value.startsWith("https://")).toBe(true);
        if (tag.startsWith("<iframe")) {
          expect(name).not.toBe("src");
          expect(value).not.toContain("allow-");
        }
      }
    }
  });
});
