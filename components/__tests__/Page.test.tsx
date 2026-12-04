import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import { Page } from "../ui/Page";
import { Card } from "../ui/Card";

const FOOTER_TEXT = /Company No\. 17374210/;

function renderPage() {
  return render(
    <Page
      label="builder · lisbon"
      title="Juno Halloran"
      lede="One sentence."
      sky={<input aria-label="Search" />}
    >
      <Card>First</Card>
      <Card width={400} at={0.5}>
        Second
      </Card>
    </Page>,
  );
}

describe("Page", () => {
  it("renders one main lines root with exactly one h1", () => {
    const { container } = renderPage();
    const root = container.querySelector("main.lines-root");
    expect(root).not.toBeNull();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Juno Halloran");
  });

  it("puts the label, title, lede and sky content in a bare header card in the first ply", () => {
    const { container } = renderPage();
    const first = container.querySelector(".lines-root > .ply") as HTMLElement;
    const [canvas, header] = Array.from(first.children) as [HTMLElement, HTMLElement];
    expect(canvas).toHaveClass("ply-lines");
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(header.tagName).toBe("HEADER");
    expect(header).toHaveClass("card", "card--bare");
    expect(header).toHaveAttribute("data-rest", "22");
    expect(header).toHaveAttribute("data-over", "34");
    expect(header).toHaveAttribute("data-ink", "-2");
    expect(header).toHaveTextContent("builder · lisbon");
    expect(header).toHaveTextContent("One sentence.");
    expect(header.querySelector("input[aria-label='Search']")).not.toBeNull();
  });

  it("uses the display size by default and the h1 size on request", () => {
    const { rerender } = render(<Page title="Home">x</Page>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("t-display");
    rerender(
      <Page title="Resume" titleSize="h1">
        x
      </Page>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("t-h1");
  });

  it("puts the footer text in the last bordered card, with the footer's line limits", () => {
    const { container } = renderPage();
    const bordered = Array.from(container.querySelectorAll(".card:not(.card--bare)"));
    const last = bordered.at(-1) as HTMLElement;
    expect(last).toHaveTextContent(FOOTER_TEXT);
    expect(last).toHaveAttribute("data-over", "4");
    expect(last).toHaveAttribute("data-ink", "3");
    expect(screen.getAllByText(FOOTER_TEXT)).toHaveLength(1);
  });

  it("ends with an empty ply so the lines run past the footer", () => {
    const { container } = renderPage();
    const plies = container.querySelectorAll(".lines-root > .ply");
    const tail = plies[plies.length - 1] as HTMLElement;
    expect(tail.textContent).toBe("");
    expect(tail.querySelector(".card.card--bare")).not.toBeNull();
    expect(tail.querySelector("canvas.ply-lines")).not.toBeNull();
  });

  it("keeps the children between the sky and the footer, in order", () => {
    const { container } = renderPage();
    const texts = Array.from(container.querySelectorAll(".lines-root > .ply")).map((p) =>
      p.textContent?.slice(0, 10),
    );
    expect(texts[1]).toBe("First");
    expect(texts[2]).toBe("Second");
  });
});
