import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BulletRow } from "../BulletRow";
import { BulletPoint } from "@/types/resume";

const bullet: BulletPoint = {
  id: "b-1",
  description: "Cut onboarding from two weeks to two days",
  summary: "Rebuilt the checklist as one command.",
  tags: ["onboarding", "data-modeling"],
  priority: 9,
};

describe("BulletRow", () => {
  it('carries data-testid="bullet"', () => {
    render(<BulletRow bullet={bullet} />);
    expect(screen.getByTestId("bullet")).toHaveTextContent(bullet.description);
  });

  it("puts the text before the tags in the DOM, so phones stack text first", () => {
    render(<BulletRow bullet={bullet} />);
    const row = screen.getByTestId("bullet");
    const text = screen.getByText(bullet.description);
    const tag = screen.getByText("onboarding");
    expect(row.textContent?.indexOf(text.textContent ?? "")).toBeLessThan(
      row.textContent?.indexOf(tag.textContent ?? "") ?? -1,
    );
  });

  it("shows the summary in small ink-2, not italic", () => {
    render(<BulletRow bullet={bullet} />);
    const summary = screen.getByText(bullet.summary!);
    expect(summary).toHaveClass("t-small", "text-ink-2");
    expect(summary).not.toHaveClass("italic");
  });

  it("omits the summary when there is none", () => {
    render(<BulletRow bullet={{ ...bullet, summary: undefined }} />);
    expect(screen.queryByText(bullet.summary!)).not.toBeInTheDocument();
  });

  it("renders each tag with dashes as spaces", () => {
    render(<BulletRow bullet={bullet} />);
    expect(screen.getByText("onboarding")).toBeInTheDocument();
    expect(screen.getByText("data modeling")).toBeInTheDocument();
  });

  it("lets a long tag wrap inside the 132px column", () => {
    render(
      <BulletRow bullet={{ ...bullet, tags: ["developer-relations"] }} onTagClick={vi.fn()} />,
    );
    const tag = screen.getByText("developer relations");
    expect(tag).toHaveClass("whitespace-normal", "h-auto", "before:shrink-0");
    expect(tag).not.toHaveClass("whitespace-nowrap", "h-6");
  });

  it("has no priority stars and no priority label", () => {
    const { container } = render(<BulletRow bullet={bullet} onTagClick={vi.fn()} />);
    expect(container.textContent).not.toContain("★");
    expect(container.querySelector("svg")).toBeNull();
    container.querySelectorAll("[aria-label]").forEach((el) => {
      expect(el.getAttribute("aria-label")).not.toMatch(/priority/i);
    });
  });

  it("tags are plain labels without a click handler", () => {
    render(<BulletRow bullet={bullet} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("a tag click calls onTagClick with the tag", async () => {
    const user = userEvent.setup();
    const onTagClick = vi.fn();
    render(<BulletRow bullet={bullet} onTagClick={onTagClick} />);
    await user.click(screen.getByRole("button", { name: "data modeling" }));
    expect(onTagClick).toHaveBeenCalledWith("data-modeling");
  });

  it("tag buttons stay out of the Tab order (the filter card holds the keyboard path)", () => {
    render(<BulletRow bullet={bullet} onTagClick={vi.fn()} />);
    screen.getAllByRole("button").forEach((button) => {
      expect(button).toHaveAttribute("tabindex", "-1");
    });
  });

  it("marks selected tags as pressed", () => {
    render(<BulletRow bullet={bullet} onTagClick={vi.fn()} selected={["onboarding"]} />);
    expect(screen.getByRole("button", { name: "onboarding" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "data modeling" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("renders markdown links as wrapping text links", () => {
    render(
      <BulletRow
        bullet={{ ...bullet, description: "Wrote the [launch notes](https://example.com/notes)." }}
      />,
    );
    const link = screen.getByRole("link", { name: /launch notes/ });
    expect(link).toHaveAttribute("href", "https://example.com/notes");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveClass("underline");
    expect(screen.getByTestId("bullet")).toHaveTextContent("Wrote the launch notes↗.");
  });

  it("renders an unsafe link protocol as plain text", () => {
    render(<BulletRow bullet={{ ...bullet, description: "See [this](javascript:alert(1))" }} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
