import { factProblems } from "../facts.js";
import type { PageRead } from "./read.js";

/** One message for each fact of the page whose source is not a real date, or not a real line of a real file inside the repository. */
export function pageFactProblems(root: string, page: PageRead): string[] {
  return factProblems(root, page.facts, "page");
}
