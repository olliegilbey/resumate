import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";

import { Card } from "../ui/Card";

describe("Card", () => {
  it("puts an aria-hidden canvas before the card inside one ply", () => {
    const { container } = render(<Card>Body</Card>);
    const ply = container.firstElementChild as HTMLElement;
    expect(ply).toHaveClass("ply");
    const [canvas, card] = Array.from(ply.children) as [HTMLElement, HTMLElement];
    expect(canvas.tagName).toBe("CANVAS");
    expect(canvas).toHaveClass("ply-lines");
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(card).toHaveClass("card");
    expect(card.tagName).toBe("SECTION");
    expect(card).toHaveTextContent("Body");
  });

  it("sets the defaults: width 520, placement 0, ink 0, over 10", () => {
    const { container } = render(<Card>Body</Card>);
    const card = container.querySelector(".card") as HTMLElement;
    expect(card.style.getPropertyValue("--w")).toBe("520px");
    expect(card.style.getPropertyValue("--at")).toBe("0");
    expect(card).toHaveAttribute("data-ink", "0");
    expect(card).toHaveAttribute("data-over", "10");
  });

  it("carries width, placement, ink and over from its props", () => {
    const { container } = render(
      <Card width={430} at={0.86} ink={5} over={5} as="article" className="extra">
        Body
      </Card>,
    );
    const card = container.querySelector(".card") as HTMLElement;
    expect(card.tagName).toBe("ARTICLE");
    expect(card).toHaveClass("card", "extra");
    expect(card.style.getPropertyValue("--w")).toBe("430px");
    expect(card.style.getPropertyValue("--at")).toBe("0.86");
    expect(card).toHaveAttribute("data-ink", "5");
    expect(card).toHaveAttribute("data-over", "5");
  });

  it("marks a floating ply, and only that one", () => {
    const { container } = render(
      <>
        <Card float="lg">Filter</Card>
        <Card>Body</Card>
      </>,
    );
    const [floating, plain] = Array.from(container.querySelectorAll(".ply")) as [
      HTMLElement,
      HTMLElement,
    ];
    expect(floating).toHaveClass("ply--float-lg");
    expect(plain).not.toHaveClass("ply--float-lg");
  });
});
