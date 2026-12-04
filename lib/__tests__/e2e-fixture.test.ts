import { describe, expect, it } from "vitest";
import fixture from "@/e2e/fixtures/resume-data.json";
import { getSortedTags } from "@/lib/tags";
import type { ResumeData } from "@/types/resume";

describe("e2e fixture", () => {
  const bullets = fixture.experience.flatMap((c) => c.children.flatMap((p) => p.children));
  it("has the size the budgets are measured on", () => {
    expect(fixture.experience).toHaveLength(6);
    expect(fixture.experience.filter((c) => c.children.length > 1).length).toBeGreaterThanOrEqual(
      3,
    );
    expect(bullets).toHaveLength(120);
    expect(getSortedTags(fixture as unknown as ResumeData)).toHaveLength(20);
  });
  it("sets the optional fields", () => {
    expect(fixture.personal.tagline).toBeTruthy();
    expect(fixture.personal.calendar).toMatch(/^https:\/\/cal\.example\.com\//);
    expect(fixture.interests.length).toBeGreaterThanOrEqual(3);
  });
  it("is fictional", () => {
    const text = JSON.stringify(fixture);
    expect(fixture.personal.email).toMatch(/@example\.com$/);
    expect(fixture.personal.phone).toMatch(/^\+1555010\d{4}$/);
    expect(text).not.toMatch(/gilbey|ollie/i);
  });
  it("gives the specs their anchors", () => {
    expect(bullets.filter((b) => b.tags.includes("automation")).length).toBeGreaterThanOrEqual(12);
    expect(bullets.filter((b) => /pipeline/i.test(b.description))).toHaveLength(5);
  });
});
