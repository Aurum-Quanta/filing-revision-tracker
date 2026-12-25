import { describe, expect, it } from "vitest";
import { copyFactProblems } from "./copy-facts.mjs";

// The totals of the export the copy was approved against (24 Dec 2026).
const MANIFEST = { companies: 8693, revisions: 426706, filedFrom: "2023-01-03", filedTo: "2025-12-31" };
const WITH_QUIRK = 67304;

describe("copyFactProblems", () => {
  it("finds nothing when the copy matches the export", () => {
    expect(copyFactProblems(MANIFEST, WITH_QUIRK)).toEqual([]);
  });

  it("reports a company count the copy does not state", () => {
    expect(copyFactProblems({ ...MANIFEST, companies: 8700 }, WITH_QUIRK)).toEqual([
      'copy does not say "8,700 companies"',
    ]);
  });

  it("reports a later end date wherever the copy states it", () => {
    expect(copyFactProblems({ ...MANIFEST, filedTo: "2026-03-31" }, WITH_QUIRK)).toHaveLength(5);
  });

  it("reports a different quirk count", () => {
    expect(copyFactProblems(MANIFEST, WITH_QUIRK + 1)).toEqual(['copy does not say "(67,305 of 426,706)"']);
  });
});
