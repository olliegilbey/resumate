import { describe, it, expect } from "vitest";
import fixture from "../../e2e/fixtures/resume-data.json";
import { tagHue, TAG_HUES } from "../tag-hue";

/** Collects every distinct string under a `tags` key, at any depth. */
function collectTags(node: unknown, out: Set<string>): Set<string> {
  if (Array.isArray(node)) node.forEach((n) => collectTags(n, out));
  else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "tags" && Array.isArray(value)) value.forEach((t) => out.add(String(t)));
      else collectTags(value, out);
    }
  }
  return out;
}

describe("tagHue", () => {
  it("is deterministic and returns a known hue", () => {
    expect(tagHue("analytics")).toBe(tagHue("analytics"));
    expect(TAG_HUES).toContain(tagHue("anything at all"));
  });

  it("has exactly six hues", () => {
    expect(TAG_HUES).toHaveLength(6);
  });

  it("pins known mappings so a hash change is a visible decision", () => {
    expect(tagHue("analytics")).toBe("carp");
    expect(tagHue("api")).toBe("violet");
    expect(tagHue("docs")).toBe("blue");
  });

  it("does not depend on call order", () => {
    const a = tagHue("api");
    tagHue("security");
    expect(tagHue("api")).toBe(a);
  });

  it("covers all six hues across the fixture's tags", () => {
    const tags = collectTags(fixture, new Set());
    expect(tags.size).toBe(20);
    const hues = new Set([...tags].map(tagHue));
    expect([...hues].sort()).toEqual([...TAG_HUES].sort());
  });
});
