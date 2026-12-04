import { describe, it, expect } from "vitest";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";

import { Button } from "../ui/Button";

describe("Button", () => {
  it("renders a native button by default with type='button'", () => {
    render(<Button>Click</Button>);
    const btn = screen.getByRole("button", { name: "Click" });
    expect(btn.tagName).toBe("BUTTON");
    expect(btn).toHaveAttribute("type", "button");
  });

  it("renders as an anchor when as='a', without a stray type attribute", () => {
    render(
      <Button as="a" href="https://example.com" target="_blank" rel="noopener noreferrer">
        Visit
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Visit" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "https://example.com");
    expect(link).toHaveAttribute("target", "_blank");
    // `type` is button-only and must not leak onto the anchor.
    expect(link).not.toHaveAttribute("type");
  });

  it("primary is an ink fill with paper text", () => {
    render(<Button>Go</Button>);
    const cls = screen.getByRole("button").className;
    expect(cls).toContain("bg-ink");
    expect(cls).toContain("text-paper");
  });

  it.each(["primary", "secondary"] as const)(
    "%s variant presses like a key and drops the travel under reduced motion",
    (variant) => {
      render(<Button variant={variant}>Go</Button>);
      const cls = screen.getByRole("button").className;
      expect(cls).toContain("active:[translate:0_2px]");
      expect(cls).toContain("motion-reduce:active:[translate:none]");
      expect(cls).toMatch(/shadow-\[0_2px_0_0_/);
    },
  );

  it("animates the property the press moves (translate), so the key travels in 60ms", () => {
    render(<Button>Go</Button>);
    const cls = screen.getByRole("button").className;
    const [, props = "", times = ""] =
      cls.match(/transition-\[([^\]]+)\] duration-\[([^\]]+)\]/) ?? [];
    const timing = Object.fromEntries(props.split(",").map((p, i) => [p, times.split(",")[i]]));
    expect(timing).toMatchObject({ translate: "60ms", "box-shadow": "60ms" });
  });

  it("quiet has no edge and does not move (reference: .btn--quiet)", () => {
    render(<Button variant="quiet">Go</Button>);
    const cls = screen.getByRole("button").className;
    expect(cls).toContain("shadow-none");
    expect(cls).toContain("active:[translate:none]");
    expect(cls).not.toContain("active:[translate:0_2px]");
  });

  it.each(["primary", "secondary", "quiet"] as const)(
    "%s has no backdrop or gradient classes",
    (variant) => {
      render(<Button variant={variant}>Go</Button>);
      const cls = screen.getByRole("button").className;
      expect(cls).not.toContain("backdrop");
      expect(cls).not.toContain("gradient");
    },
  );

  it("sizes are 40px and 48px", () => {
    const { rerender } = render(<Button>Go</Button>);
    expect(screen.getByRole("button").className).toContain("h-10");
    rerender(<Button size="lg">Go</Button>);
    expect(screen.getByRole("button").className).toContain("h-12");
  });

  it("does not suppress the global focus outline", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button").className).not.toContain("outline-none");
  });

  it("passes disabled through and blocks clicks", () => {
    render(<Button disabled>Go</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("renders an anchor when given href with as='a'", () => {
    render(
      <Button as="a" href="/x">
        Go
      </Button>,
    );
    expect(screen.getByRole("link", { name: "Go" })).toHaveAttribute("href", "/x");
  });

  it("forwards its ref to the element", () => {
    const ref = createRef<HTMLElement>();
    render(<Button ref={ref}>Go</Button>);
    expect(ref.current?.tagName).toBe("BUTTON");
  });

  it("draws the key edge from the token, with no dark: shadow variant", () => {
    render(<Button>Go</Button>);
    const cls = screen.getByRole("button").className;
    expect(cls).toContain("var(--key-edge)");
    expect(cls).not.toMatch(/dark:\S*shadow/);
  });
});
