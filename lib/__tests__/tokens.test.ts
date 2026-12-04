import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(process.cwd(), "app/styles/tokens.css"), "utf8");

/** Returns the body of the first rule whose selector is exactly `selector`. */
function block(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`no ${selector} block in tokens.css`);
  return match[1] ?? "";
}

const day = block(":root");
const night = block(":root.dark");

/** Reads `--name: value;` out of a block. */
function token(source: string, name: string): string {
  const match = source.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`--${name} missing`);
  return (match[1] ?? "").trim();
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.x contrast ratio between two `#RRGGBB` colours. */
function contrast(a: string, b: string): number {
  const hi = Math.max(luminance(a), luminance(b));
  const lo = Math.min(luminance(a), luminance(b));
  return (hi + 0.05) / (lo + 0.05);
}

const SOLID = [
  "paper",
  "sheet",
  "well",
  "ink",
  "ink-2",
  "ink-3",
  "blue",
  "blue-wash",
  "seal",
  "red",
  "orange",
  "wave",
];
const TEXT = ["ink", "ink-2", "ink-3", "blue", "red"];

describe("proof tokens", () => {
  it("declares every colour token in day and night", () => {
    for (const name of [...SOLID, "rule", "rule-2"]) {
      expect(day.match(new RegExp(`--${name}:`, "g")), `day ${name}`).toHaveLength(1);
      expect(night.match(new RegExp(`--${name}:`, "g")), `night ${name}`).toHaveLength(1);
    }
  });

  it("uses the spec hex values for the anchor tokens", () => {
    const expected: Record<string, [string, string]> = {
      paper: ["#F4F0E4", "#16161D"],
      ink: ["#1F1F28", "#DCD7BA"],
      wave: ["#4D699B", "#C0A36E"],
      seal: ["#C84053", "#E46876"],
    };
    for (const [name, [d, n]] of Object.entries(expected)) {
      expect(token(day, name).toLowerCase()).toBe(d.toLowerCase());
      expect(token(night, name).toLowerCase()).toBe(n.toLowerCase());
    }
  });

  it("builds the rules from ink at 14% and 42%", () => {
    for (const source of [day, night]) {
      expect(token(source, "rule")).toBe("color-mix(in srgb, var(--ink) 14%, transparent)");
      expect(token(source, "rule-2")).toBe("color-mix(in srgb, var(--ink) 42%, transparent)");
    }
  });

  it("declares six tag hues with a tone and a wash in both modes", () => {
    for (const hue of ["blue", "aqua", "green", "carp", "sakura", "violet"]) {
      for (const source of [day, night]) {
        expect(token(source, `tag-${hue}`)).toMatch(/^#[0-9a-f]{6}$/i);
        expect(token(source, `tag-${hue}-wash`)).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it.each([
    ["day", day],
    ["night", night],
  ])("keeps text tokens at 4.5:1 on paper and sheet (%s)", (_mode, source) => {
    for (const name of TEXT) {
      for (const ground of ["paper", "sheet"]) {
        const ratio = contrast(token(source, name), token(source, ground));
        expect(ratio, `${name} on ${ground}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("has no gradients, backdrop filters or translucent colours", () => {
    expect(css).not.toMatch(/gradient/i);
    expect(css).not.toMatch(/backdrop-filter/i);
    expect(css).not.toMatch(/rgba?\(/i);
  });
});
