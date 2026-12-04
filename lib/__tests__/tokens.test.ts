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
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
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
/** Colours drawn as marks, never as text: 3:1 (WCAG non-text contrast). */
const MARKS = ["orange", "wave", "blue", "seal"];
const COMPONENT = ["key-edge", "on-seal", "on-blue"];

describe("proof tokens", () => {
  it("declares every colour token in day and night", () => {
    for (const name of [...SOLID, "rule", "rule-2"]) {
      expect(day.match(new RegExp(`--${name}:`, "g")), `day ${name}`).toHaveLength(1);
      expect(night.match(new RegExp(`--${name}:`, "g")), `night ${name}`).toHaveLength(1);
    }
  });

  it("keeps the palette at 14 colours and declares component tokens apart", () => {
    expect([...SOLID, "rule", "rule-2"]).toHaveLength(14);
    const expected: Record<string, [string, string]> = {
      "key-edge": ["#6B6B78", "#8D8976"],
      "on-seal": ["#FBF8EF", "#16161D"],
      "on-blue": ["#FBF8EF", "#16161D"],
    };
    for (const name of COMPONENT) {
      const [d, n] = expected[name] ?? ["", ""];
      expect(token(day, name).toLowerCase()).toBe(d.toLowerCase());
      expect(token(night, name).toLowerCase()).toBe(n.toLowerCase());
      expect(css).toContain(`--color-${name}: var(--${name});`);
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

  it.each([
    ["day", day],
    ["night", night],
  ])("keeps mark colours at 3:1 on paper and sheet (%s)", (_mode, source) => {
    for (const name of MARKS) {
      for (const ground of ["paper", "sheet"]) {
        const ratio = contrast(token(source, name), token(source, ground));
        expect(ratio, `${name} on ${ground}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("has no gradients, backdrop filters or translucent colours", () => {
    expect(css).not.toMatch(/gradient/i);
    expect(css).not.toMatch(/backdrop-filter/i);
    expect(css).not.toMatch(/rgba?\(/i);
  });
});

describe("base styles", () => {
  const base = readFileSync(path.join(process.cwd(), "app/styles/base.css"), "utf8");

  /** Returns the text of the top-level `@layer <name> { ... }` block. */
  function layer(name: string): string {
    const start = base.indexOf(`@layer ${name} {`);
    if (start < 0) throw new Error(`no @layer ${name}`);
    let depth = 0;
    for (let i = base.indexOf("{", start); i < base.length; i++) {
      if (base[i] === "{") depth++;
      if (base[i] === "}" && --depth === 0) return base.slice(start, i + 1);
    }
    throw new Error(`unclosed @layer ${name}`);
  }

  it("puts focus, selection, body and reduced motion in @layer base", () => {
    const text = layer("base");
    for (const needle of [":focus-visible", "::selection", "body {", "prefers-reduced-motion"]) {
      expect(text).toContain(needle);
    }
  });

  it("puts the .t- type classes in @layer components", () => {
    const text = layer("components");
    for (const cls of ["display", "h1", "h2", "lede", "body", "small", "ui", "label"]) {
      expect(text).toContain(`.t-${cls} {`);
    }
  });

  it("leaves nothing outside a layer", () => {
    const outside = base.replace(layer("base"), "").replace(layer("components"), "");
    expect(outside.replace(/\/\*[\s\S]*?\*\//g, "").trim()).toBe("");
  });
});

describe("the retired styles are gone", () => {
  /** Reads a stylesheet and, recursively, every local file it `@import`s. */
  function withImports(file: string): Array<[string, string]> {
    const text = readFileSync(file, "utf8");
    const local = [...text.matchAll(/@import\s+"(\.[^"]+)"/g)].map((m) =>
      path.resolve(path.dirname(file), m[1] ?? ""),
    );
    return [[file, text], ...local.flatMap(withImports)];
  }

  const sheets = withImports(path.join(process.cwd(), "app/globals.css"));

  it("follows the local imports of globals.css", () => {
    expect(sheets.map(([file]) => path.basename(file))).toEqual(
      expect.arrayContaining(["globals.css", "tokens.css", "base.css", "found.css"]),
    );
  });

  // Two needles are written as patterns (`[a]`, `[g]`) so that the repo-wide
  // `rg` check for the old class names does not match this file.
  it.each([
    ["the old panel class", /\.gl[a]ss/],
    ["the old tag colours", /--tag-0/],
    ["the old accents", /--accent-/],
    ["the old found tokens", /--found-/],
    ["the old tag classes", /bg-ta[g]-/],
    ["backdrop-filter", /backdrop-filter/],
    ["gradients", /gradient/],
  ])("no stylesheet holds %s", (_name, needle) => {
    for (const [file, text] of sheets) {
      expect(text, path.basename(file)).not.toMatch(needle);
    }
  });
});
