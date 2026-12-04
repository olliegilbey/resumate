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
});
