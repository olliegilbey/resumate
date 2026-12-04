import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";

import { Seal } from "../ui/Seal";
import { initialsOf } from "@/lib/utils";

describe("Seal", () => {
  it("renders the initials and is hidden from assistive tech", () => {
    const { container } = render(<Seal initials="JH" />);
    const seal = container.firstElementChild as HTMLElement;
    expect(seal).toHaveTextContent("JH");
    expect(seal).toHaveAttribute("aria-hidden", "true");
  });

  it("defaults to 28px and honours size", () => {
    const { container, rerender } = render(<Seal initials="JH" />);
    expect((container.firstElementChild as HTMLElement).style.width).toBe("28px");
    rerender(<Seal initials="JH" size={44} />);
    expect((container.firstElementChild as HTMLElement).style.width).toBe("44px");
  });
});

describe("initialsOf", () => {
  it("takes the first letters of up to two words", () => {
    expect(initialsOf("Juno Halloran")).toBe("JH");
    expect(initialsOf("Cher")).toBe("C");
    expect(initialsOf("a b c")).toBe("AB");
  });
});
