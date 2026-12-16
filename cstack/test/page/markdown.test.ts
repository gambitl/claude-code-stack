import { describe, expect, it } from "vitest";
import { escapeHtml, inlineToHtml, markdownToHtml, type VisualContent } from "../../src/page/markdown.js";

describe("markdownToHtml escapes before it adds a tag", () => {
  it("turns a script paragraph into escaped text", () => {
    expect(markdownToHtml("<script>alert(1)</script>")).toBe("<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  });
});

describe("escapeHtml", () => {
  it("escapes each of the five characters", () => {
    expect(escapeHtml("&")).toBe("&amp;");
    expect(escapeHtml("<")).toBe("&lt;");
    expect(escapeHtml(">")).toBe("&gt;");
    expect(escapeHtml('"')).toBe("&quot;");
    expect(escapeHtml("'")).toBe("&#39;");
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });
});

describe("inlineToHtml", () => {
  it("reads each mark of the subset", () => {
    expect(inlineToHtml("a **b** c")).toBe("a <strong>b</strong> c");
    expect(inlineToHtml("a *b* c")).toBe("a <em>b</em> c");
    expect(inlineToHtml("a _b_ c")).toBe("a <em>b</em> c");
    expect(inlineToHtml("a `b <i>` c")).toBe("a <code>b &lt;i&gt;</code> c");
    expect(inlineToHtml("a ``b ` c`` d")).toBe("a <code>b ` c</code> d");
    expect(inlineToHtml("[site](https://example.com/a?b=1&c=2)")).toBe('<a href="https://example.com/a?b=1&amp;c=2">site</a>');
  });

  it("reads no mark inside a code span", () => {
    expect(inlineToHtml("`**a** [b](https://x.y)`")).toBe("<code>**a** [b](https://x.y)</code>");
  });

  it("shows the text of a link without other marks", () => {
    expect(inlineToHtml("[**a**](https://x.y)")).toBe('<a href="https://x.y">**a**</a>');
  });

  it("keeps a link that is not https as text with no href", () => {
    for (const address of ["javascript:alert(1)", "file:///etc/passwd", "http://example.com", "https://a b"]) {
      const html = inlineToHtml(`[go](${address})`);
      expect(html).not.toContain("<a");
      expect(html).not.toContain("href");
    }
  });

  it("keeps a mark that is never closed as text", () => {
    expect(inlineToHtml("**a")).toBe("**a");
    expect(inlineToHtml("a * b * c")).toBe("a * b * c");
    expect(inlineToHtml("snake_case_name")).toBe("snake_case_name");
    expect(inlineToHtml("`a")).toBe("`a");
    expect(inlineToHtml("[a](https://x.y")).toBe("[a](https://x.y");
    expect(inlineToHtml("![t](https://x.y)")).toBe("![t](https://x.y)");
  });

  it("takes time in proportion to the length of the text", () => {
    const n = 100_000;
    const inputs = ["*", "**", "_", "`", "[", "![", "]("].map((mark) => mark.repeat(n));
    inputs.push("*_`[](![**".repeat(n / 10));
    inputs.push("](https://x.y ".repeat(n / 14));
    inputs.push("[".repeat(n / 2) + "*a*".repeat(n / 6));
    inputs.push("![".repeat(n / 4) + "**a**".repeat(n / 10));
    inputs.push("_a ".repeat(n / 6) + "*a ".repeat(n / 6) + "b* ".repeat(n / 6));
    for (const input of inputs) {
      const start = performance.now();
      inlineToHtml(input);
      expect(performance.now() - start).toBeLessThan(1000);
    }
  });
});

describe("markdownToHtml blocks", () => {
  it("reads the six levels of heading", () => {
    for (let level = 1; level <= 6; level++) {
      expect(markdownToHtml(`${"#".repeat(level)} A *b*`)).toBe(`<h${level}>A <em>b</em></h${level}>`);
    }
  });

  it("joins the lines of a paragraph and ends it at a blank line", () => {
    expect(markdownToHtml("one\ntwo\n\nthree")).toBe("<p>one<br>two</p>\n<p>three</p>");
  });

  it("reads flat lists", () => {
    expect(markdownToHtml("- a\n- **b**")).toBe("<ul><li>a</li><li><strong>b</strong></li></ul>");
    expect(markdownToHtml("* a\n* b")).toBe("<ul><li>a</li><li>b</li></ul>");
    expect(markdownToHtml("1. a\n2. b")).toBe("<ol><li>a</li><li>b</li></ol>");
    expect(markdownToHtml("- a\n1. b")).toBe("<ul><li>a</li></ul>\n<ol><li>b</li></ol>");
  });

  it("reads a code block fenced with backticks or tildes, with its text escaped and no attribute", () => {
    expect(markdownToHtml("```js onload=x\n<b>&\n```")).toBe("<pre><code>&lt;b&gt;&amp;</code></pre>");
    expect(markdownToHtml("~~~\na\nb\n~~~")).toBe("<pre><code>a\nb</code></pre>");
    expect(markdownToHtml("```\nopen")).toBe("<pre><code>open</code></pre>");
  });

  it("opens a code block at three backticks followed by text, as scan() does", () => {
    expect(markdownToHtml("```a b\nx\n```")).toBe("<pre><code>x</code></pre>");
  });

  it("shows a table, a quote, raw html and an html comment as escaped text", () => {
    expect(markdownToHtml("| a | b |\n|---|---|")).toBe("<p>| a | b |<br>|---|---|</p>");
    expect(markdownToHtml("> quote")).toBe("<p>&gt; quote</p>");
    expect(markdownToHtml("<div onclick=\"x\">hi</div>")).toBe("<p>&lt;div onclick=&quot;x&quot;&gt;hi&lt;/div&gt;</p>");
    expect(markdownToHtml("<!-- a **b**\nc -->")).toBe("<p>&lt;!-- a **b**<br>c --&gt;</p>");
  });

  it("calls listItem for a list item and falls back when it returns nothing", () => {
    const html = markdownToHtml("- a\n- b", { listItem: (line) => (line === 1 ? "<i>one</i>" : undefined) });
    expect(html).toBe("<ul><li><i>one</i></li><li>b</li></ul>");
  });

  it("leaves out the lines of omit as if they were blank", () => {
    expect(markdownToHtml("a\nb\nc", { omit: new Set([2]) })).toBe("<p>a</p>\n<p>c</p>");
  });
});

describe("markdownToHtml visuals", () => {
  const svg = { kind: "svg" as const, bytes: Buffer.from("<svg/>") };
  const visuals = new Map<string, VisualContent>([
    ["2:a.svg", svg],
    ["3:b.html", { kind: "sketch" as const, text: '<p onclick="x">"hi"</p>' }],
    ["4:c.svg", { kind: "missing" as const }],
  ]);
  const page = (lines: string[]) => markdownToHtml(lines.join("\n"), { visuals });

  it("shows a visual on a heading line", () => {
    expect(page(["x", "# ![A](a.svg)"])).toContain("<h1><img alt=\"A\"");
  });

  it("shows an svg and a sketch on their line", () => {
    expect(page(["x", "![A <b>](a.svg)"])).toBe(
      `<p>x<br><img alt="A &lt;b&gt;" src="data:image/svg+xml;base64,${Buffer.from("<svg/>").toString("base64")}"></p>`,
    );
    expect(page(["x", "", "![S](b.html)"])).toContain(
      '<iframe sandbox="" title="S" srcdoc="&lt;p onclick=&quot;x&quot;&gt;&quot;hi&quot;&lt;/p&gt;"></iframe>',
    );
  });

  it("shows a missing visual as a sentence", () => {
    expect(page(["x", "", "", "![C](c.svg)"])).toContain("The visual c.svg is missing from the page folder of the run.");
  });

  it("shows other image syntax as text", () => {
    expect(page(["x", "![t](a.svg) ![t](a.svg)"]).match(/<img/g)).toHaveLength(1);
    expect(page(["x", "![t](other.svg)"])).not.toContain("<img");
    expect(page(["x", "![t](a.svg \"x\")"])).not.toContain("<img");
    expect(page(["x", "![t][r]"])).toBe("<p>x<br>![t][r]</p>");
    expect(page(["x", "`![t](a.svg)`"])).not.toContain("<img");
    expect(page(["![t](a.svg)"])).not.toContain("<img");
  });
});

describe("markdownToHtml never lets a tag through", () => {
  const attackers = [
    "<script>alert(1)</script>",
    "<SCRIPT>alert(1)</SCRIPT>",
    "<img src=x onerror=alert(1)>",
    '<iframe src="https://example.com">',
  ];
  const tags = (html: string) => [...html.matchAll(/<([a-zA-Z][^\s>]*)((?:\s[^>]*)?)>/g)];

  it("gives no script tag and no on* attribute in any place", () => {
    for (const bad of attackers) {
      const source = [
        `# ${bad}`,
        "",
        bad,
        "",
        `- ${bad}`,
        "",
        "```",
        bad,
        "```",
        "",
        `[${bad}](https://x.y)`,
        "",
        `![${bad}](a.svg)`,
        `![${bad}](b.html)`,
      ].join("\n");
      const html = markdownToHtml(source, {
        visuals: new Map<string, VisualContent>([
          ["13:a.svg", { kind: "svg", bytes: Buffer.from("x") }],
          ["14:b.html", { kind: "sketch", text: bad }],
        ]),
      });
      expect(html.toLowerCase()).not.toContain("<script");
      for (const [, name, attributes] of tags(html)) {
        expect(["h1", "p", "br", "ul", "li", "pre", "code", "a", "img", "iframe"]).toContain(name);
        for (const attribute of attributes.replace(/="[^"]*"/g, "=").matchAll(/\s([^\s=]+)=/g)) expect(attribute[1].startsWith("on")).toBe(false);
      }
    }
  });
});
