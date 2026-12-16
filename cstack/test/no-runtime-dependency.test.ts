import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// WHY: ADR-ART-A says the page converter is written for cstack and adds no package that cstack needs at run time.
describe("package.json", () => {
  it("declares no package that cstack needs at run time", () => {
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    expect(manifest.dependencies ?? {}).toEqual({});
  });
});
