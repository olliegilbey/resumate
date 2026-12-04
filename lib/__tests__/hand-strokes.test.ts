import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { buildHandCss, handStroke } from "../../scripts/gen-hand-strokes.mjs";

const css = readFileSync(join(__dirname, "../../app/styles/hand.css"), "utf8");

describe("hand strokes", () => {
  it("declares six --hand-N variables and the nav one", () => {
    for (let n = 1; n <= 6; n++) {
      expect(css).toMatch(new RegExp(`--hand-${n}: url\\("data:image/svg\\+xml,`));
      expect(css).toContain(`.hand-${n} {`);
    }
    expect(css).not.toContain("--hand-7");
    expect(css).toMatch(/--hand-nav: url\(/);
    expect(css).toContain(".hand-nav {");
  });
  it("wraps everything in the components layer", () => {
    expect(css).toMatch(/@layer components \{\n  :root \{/);
  });
  it("is deterministic and differs by seed", () => {
    expect(handStroke(1, 1)).toBe(handStroke(1, 1));
    expect(handStroke(1, 1)).not.toBe(handStroke(2, 1));
  });
  it("matches the committed file byte for byte", () => {
    expect(buildHandCss()).toBe(css);
  });
});
