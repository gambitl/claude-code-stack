import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NATIVE_WINDOWS_MESSAGE } from "../src/doctor/requirements.js";

const LINK = /https:\/\/github\.com\/gambitl\/claude-code-stack\/blob\/main\/(\S+\.md)/;

describe("the Windows guide", () => {
  it("is the file that the refusal of native Windows links to", () => {
    const path = LINK.exec(NATIVE_WINDOWS_MESSAGE)?.[1];
    expect(existsSync(new URL(`../../${path}`, import.meta.url))).toBe(true);
  });
});
