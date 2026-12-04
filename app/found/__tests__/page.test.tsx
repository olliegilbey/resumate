import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import FoundPage from "../[[...item]]/page";

vi.mock("@marsidev/react-turnstile", () => ({
  Turnstile: () => <div data-testid="turnstile-widget" />,
}));

vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ theme: "light" }),
}));

describe("found page", () => {
  it("names the item in the one h1", async () => {
    render(await FoundPage({ params: Promise.resolve({ item: ["jacket"] }) }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("You found my jacket.");
  });

  it("falls back to the generic headline", async () => {
    render(await FoundPage({ params: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "You found something of mine.",
    );
  });

  it("has no pill-shaped element", async () => {
    const { container } = render(await FoundPage({ params: Promise.resolve({ item: ["bag"] }) }));

    expect(container.querySelector('[class*="rounded-full"]')).toBeNull();
  });

  it("no longer imports Newsreader or the --found tokens", () => {
    const source = readFileSync(join(__dirname, "../[[...item]]/page.tsx"), "utf8");

    expect(source).not.toMatch(/Newsreader/);
    expect(source).not.toMatch(/--found-/);
  });
});
