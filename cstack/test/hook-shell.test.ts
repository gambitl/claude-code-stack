import { describe, expect, it } from "vitest";
import { commandsOf } from "../src/hook/shell.js";

describe("commandsOf", () => {
  it("returns one list per command joined by &&, in order", () => {
    expect(commandsOf("cstack a 1 && cstack b 2", ["cstack"])).toEqual([["a", "1"], ["b", "2"]]);
  });
  it.each([";", "||", "|", "\n", "&"])("splits on %j", (sep) => {
    expect(commandsOf(`cstack a ${sep} cstack b`, ["cstack"])).toEqual([["a"], ["b"]]);
  });
  it("skips a leading assignment", () => {
    expect(commandsOf("CSTACK_ORCA_WORKERS=off cstack next", ["cstack"])).toEqual([["next"]]);
  });
  it("removes quotes from words", () => {
    expect(commandsOf("cstack x '#89' --to \"in progress\"", ["cstack"])).toEqual([["x", "#89", "--to", "in progress"]]);
  });
  it("ignores text that is not a call", () => {
    expect(commandsOf('echo "cstack next --done plan"', ["cstack"])).toEqual([]);
    expect(commandsOf("node cstack/dist/bin.js next", ["cstack"])).toEqual([]);
  });
  it("skips heredoc bodies and finds the command after", () => {
    const c = "cat <<EOF\ncstack unit red 2\nEOF\ncstack next";
    expect(commandsOf(c, ["cstack"])).toEqual([["next"]]);
    expect(commandsOf("cat <<-'EOF'\n\tcstack a\n\tEOF\ncstack b", ["cstack"])).toEqual([["b"]]);
    expect(commandsOf('cat <<"X"\ncstack a\nX\ncstack b', ["cstack"])).toEqual([["b"]]);
  });
  it("drops redirections", () => {
    expect(commandsOf("cstack unit green 1 2>&1 | tail -5", ["cstack"])).toEqual([["unit", "green", "1"]]);
    expect(commandsOf("cstack publish > out.txt", ["cstack"])).toEqual([["publish"]]);
    expect(commandsOf("cstack publish >out.txt", ["cstack"])).toEqual([["publish"]]);
  });
  it("finds a command inside $(...)", () => {
    expect(commandsOf("P=$(cstack plan section Decisions)", ["cstack"])).toEqual([["plan", "section", "Decisions"]]);
  });
  it("ignores comments", () => {
    expect(commandsOf("# cstack next", ["cstack"])).toEqual([]);
    expect(commandsOf("cstack a # cstack b\ncstack c", ["cstack"])).toEqual([["a"], ["c"]]);
  });
  it("joins a backslash-newline", () => {
    expect(commandsOf("cstack a \\\n  b", ["cstack"])).toEqual([["a", "b"]]);
  });
  it("keeps variable words and skips keywords", () => {
    expect(commandsOf("cstack unit red $n", ["cstack"])).toEqual([["unit", "red", "$n"]]);
    expect(commandsOf("if cstack a; then cstack b; fi", ["cstack"])).toEqual([["a"], ["b"]]);
  });
});
