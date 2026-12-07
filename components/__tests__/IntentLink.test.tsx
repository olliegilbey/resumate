import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { IntentLink } from "../ui/IntentLink";

// Whether the page is fetched is Next's work, checked in a browser by e2e/nav.spec.ts.
describe("IntentLink", () => {
  it("renders an internal link with the given props", () => {
    render(
      <IntentLink href="/videos" className="nav" aria-current="page">
        videos
      </IntentLink>,
    );
    const link = screen.getByRole("link", { name: "videos" });
    expect(link).toHaveAttribute("href", "/videos");
    expect(link).toHaveClass("nav");
    expect(link).toHaveAttribute("aria-current", "page");
  });

  it("still calls the caller's hover, touch and focus handlers", () => {
    const onMouseEnter = vi.fn();
    const onTouchStart = vi.fn();
    const onFocus = vi.fn();
    render(
      <IntentLink
        href="/resume"
        onMouseEnter={onMouseEnter}
        onTouchStart={onTouchStart}
        onFocus={onFocus}
      >
        resume
      </IntentLink>,
    );
    const link = screen.getByRole("link", { name: "resume" });
    fireEvent.mouseEnter(link);
    fireEvent.touchStart(link);
    fireEvent.focus(link);
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    expect(onTouchStart).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it("an eager link takes the reader's first act anywhere for intent, and tells its listeners once", async () => {
    vi.resetModules();
    const { useEngaged } = await import("../ui/IntentLink");
    const seen: boolean[] = [];
    const Probe = () => {
      seen.push(useEngaged());
      return null;
    };
    render(<Probe />);
    expect(seen.at(-1)).toBe(false);
    fireEvent.scroll(window);
    expect(seen.at(-1)).toBe(true);
    const renders = seen.length;
    fireEvent.keyDown(window);
    expect(seen).toHaveLength(renders);
  });
});
