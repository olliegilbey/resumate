import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TagFilter } from "../TagFilter";
import { BulletPoint, Tag } from "@/types/resume";

describe("TagFilter", () => {
  const mockBullets: BulletPoint[] = [
    {
      id: "bullet-1",
      description: "First achievement",
      tags: ["leadership", "blockchain"],
      priority: 10,
    },
    {
      id: "bullet-2",
      description: "Second achievement",
      tags: ["blockchain", "machine-learning"],
      priority: 9,
    },
    {
      id: "bullet-3",
      description: "Third achievement",
      tags: ["leadership"],
      priority: 8,
    },
  ];

  const allTags = ["leadership", "blockchain", "machine-learning", "unused-tag"];

  const renderFilter = (
    selectedTags: Tag[] = [],
    props: Partial<Parameters<typeof TagFilter>[0]> = {},
  ) =>
    render(
      <TagFilter
        selectedTags={selectedTags}
        onTagToggle={vi.fn()}
        onClear={vi.fn()}
        bullets={mockBullets}
        allTags={allTags}
        {...props}
      />,
    );

  /** The row for a tag: its <label>. */
  const rowOf = (tag: string) => screen.getByText(tag).closest("label")!;

  it("should render title", () => {
    renderFilter();
    expect(screen.getByRole("heading", { name: "filter by tag" })).toBeInTheDocument();
  });

  it("should display only tags that have bullets with counts", () => {
    renderFilter();

    expect(screen.getByText("leadership")).toBeInTheDocument();
    // leadership and blockchain both have a count of 2
    expect(screen.getAllByText("2")).toHaveLength(2);

    expect(screen.getByText("blockchain")).toBeInTheDocument();
    expect(screen.getByText(/machine.learning/i)).toBeInTheDocument();

    // Tag without bullets should not be displayed
    expect(screen.queryByText(/unused.tag/)).not.toBeInTheDocument();
  });

  it("should show correct tag counts, in mono", () => {
    renderFilter();

    // leadership: 2, blockchain: 2, machine-learning: 1
    expect(within(rowOf("leadership")).getByText("2")).toHaveClass("font-mono");
    expect(within(rowOf("blockchain")).getByText("2")).toBeInTheDocument();
    expect(within(rowOf("machine learning")).getByText("1")).toBeInTheDocument();
  });

  it("each row is a label holding a checkbox, the tag and the count", () => {
    renderFilter();
    const row = rowOf("leadership");
    expect(row.tagName).toBe("LABEL");
    expect(within(row).getByRole("checkbox")).toBeInTheDocument();
  });

  it("should render checkboxes for each tag", () => {
    renderFilter();
    expect(screen.getAllByRole("checkbox")).toHaveLength(3); // Only tags with bullets
  });

  it("should check selected tags and mark their tag active", () => {
    renderFilter(["leadership", "blockchain"]);

    const checkboxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(checkboxes.filter((cb) => cb.checked)).toHaveLength(2);
    expect(screen.getByText("leadership")).toHaveClass("bg-(--w)");
    expect(screen.getByText("machine learning")).not.toHaveClass("bg-(--w)");
  });

  it("should call onTagToggle when checkbox is clicked", async () => {
    const user = userEvent.setup();
    const onTagToggle = vi.fn();
    renderFilter([], { onTagToggle });

    await user.click(within(rowOf("leadership")).getByRole("checkbox"));
    expect(onTagToggle).toHaveBeenCalledWith("leadership");
  });

  it("clicking the row's label toggles too", async () => {
    const user = userEvent.setup();
    const onTagToggle = vi.fn();
    renderFilter([], { onTagToggle });

    await user.click(screen.getByText("blockchain"));
    expect(onTagToggle).toHaveBeenCalledWith("blockchain");
  });

  it("should hide Clear when no tags selected", () => {
    renderFilter();
    expect(screen.queryByRole("button", { name: /^clear$/i })).not.toBeInTheDocument();
  });

  it("should show Clear when tags are selected", () => {
    renderFilter(["leadership"]);
    expect(screen.getByRole("button", { name: /^clear$/i })).toBeInTheDocument();
  });

  it("should call onClear once when Clear is clicked", async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    const onTagToggle = vi.fn();
    renderFilter(["leadership", "blockchain"], { onClear, onTagToggle });

    await user.click(screen.getByRole("button", { name: /^clear$/i }));

    expect(onClear).toHaveBeenCalledTimes(1);
    expect(onTagToggle).not.toHaveBeenCalled();
  });

  it("moves focus to the first checkbox after Clear, when the rows show", async () => {
    const user = userEvent.setup();
    renderFilter(["leadership"]);
    await user.click(screen.getByRole("button", { name: /^clear$/i }));
    expect(screen.getAllByRole("checkbox")[0]).toHaveFocus();
  });

  describe("with the rows collapsed (below 1024px)", () => {
    // jsdom has no Tailwind: give `hidden` its meaning so the rows read as collapsed.
    const style = document.createElement("style");
    style.textContent = ".hidden { display: none; }";
    afterEach(() => style.remove());

    it("moves focus to the Filter key after Clear", async () => {
      document.head.appendChild(style);
      const user = userEvent.setup();
      renderFilter(["leadership"]);
      await user.click(screen.getByRole("button", { name: /^clear$/i }));
      expect(screen.getByRole("button", { name: /^Filter/ })).toHaveFocus();
    });
  });

  it("lets a long tag wrap inside its row instead of overflowing", () => {
    renderFilter([], {
      bullets: [{ ...mockBullets[0]!, tags: ["developer-relations"] }],
      allTags: ["developer-relations"],
    });
    const tag = screen.getByText("developer relations");
    expect(tag).toHaveClass("whitespace-normal", "h-auto", "before:shrink-0");
    expect(tag).not.toHaveClass("whitespace-nowrap", "h-6");
  });

  it("should preserve tag order from allTags prop", () => {
    renderFilter([], { allTags: ["machine-learning", "blockchain", "leadership"] });

    const labels = screen.getAllByRole("checkbox").map((cb) => cb.closest("label"));
    expect(labels[0]?.textContent).toContain("machine learning");
    expect(labels[1]?.textContent).toContain("blockchain");
    expect(labels[2]?.textContent).toContain("leadership");
  });

  describe("the Filter key (below 1024px)", () => {
    it('reads "Filter" with nothing active', () => {
      renderFilter();
      expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
    });

    it("counts the active filters", () => {
      renderFilter(["leadership", "blockchain"]);
      expect(screen.getByRole("button", { name: "Filter (2)" })).toBeInTheDocument();
    });

    it("starts collapsed and expands the rows in place", async () => {
      const user = userEvent.setup();
      renderFilter();
      const key = screen.getByRole("button", { name: "Filter" });
      const list = document.getElementById(key.getAttribute("aria-controls")!)!;

      expect(key).toHaveAttribute("aria-expanded", "false");
      expect(list).toHaveClass("hidden", "lg:block");

      await user.click(key);
      expect(key).toHaveAttribute("aria-expanded", "true");
      expect(list).not.toHaveClass("hidden");
      expect(list).toContainElement(rowOf("leadership"));

      await user.click(key);
      expect(key).toHaveAttribute("aria-expanded", "false");
    });

    it("is a large secondary key (phones use lg) hidden from 1024px", () => {
      renderFilter();
      expect(screen.getByRole("button", { name: "Filter" })).toHaveClass(
        "lg:hidden",
        "bg-sheet",
        "h-12",
      );
    });
  });

  it("should apply custom className", () => {
    const { container } = renderFilter([], { className: "custom-class" });
    expect(container.firstChild).toHaveClass("custom-class");
  });
});
