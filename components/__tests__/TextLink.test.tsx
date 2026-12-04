import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import { TextLink } from "../ui/TextLink";

const handClass = (el: HTMLElement | undefined) => el?.className.match(/hand-\d/)?.[0];

describe("TextLink", () => {
  it("opens an external link in a new tab with an aria-hidden arrow", () => {
    render(
      <TextLink href="https://example.com" external>
        Docs
      </TextLink>,
    );
    const link = screen.getByRole("link", { name: /Docs/ });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    const arrow = link.querySelector("[aria-hidden='true']");
    expect(arrow?.textContent).toBe("↗");
  });

  it("keeps an internal link in the tab, with no arrow", () => {
    render(<TextLink href="/about">About</TextLink>);
    const link = screen.getByRole("link", { name: "About" });
    expect(link).not.toHaveAttribute("target");
    expect(link).not.toHaveAttribute("rel");
    expect(link.querySelector("[aria-hidden]")).toBeNull();
  });

  it("gives the same text the same stroke", () => {
    render(
      <>
        <TextLink href="/a">Same</TextLink>
        <TextLink href="/b">Same</TextLink>
      </>,
    );
    const [a, b] = screen.getAllByRole("link");
    expect(handClass(a)).toMatch(/^hand-[1-6]$/);
    expect(handClass(a)).toBe(handClass(b));
  });

  it("drops the stroke class when it wraps", () => {
    render(
      <TextLink href="/a" wrap>
        A long link
      </TextLink>,
    );
    const link = screen.getByRole("link");
    expect(link.className).not.toMatch(/hand-/);
    expect(link.className).toContain("underline");
  });
});
