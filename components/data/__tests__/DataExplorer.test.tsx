import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataExplorer } from "../DataExplorer";
import { ResumeData } from "@/types/resume";
import { mockResumeData } from "@/lib/__tests__/fixtures/resume-data.fixture";
// The fictional e2e fixture: 6 companies, 120 bullets, 20 tags.
import fixture from "@/e2e/fixtures/resume-data.json";

const mockTrackEvent = vi.fn();
vi.mock("@/lib/posthog-client", () => ({
  useTrackEvent: () => mockTrackEvent,
}));

// JSON literal types do not narrow to ResumeData (optional tagWeights keys), hence via unknown.
const big = fixture as unknown as ResumeData;

const searchBox = () => screen.getByRole("textbox", { name: "search" });

/** The filter card's row checkbox for a tag. */
const tagBox = (tag: string) =>
  screen.getByRole("checkbox", { name: new RegExp(`^${tag}\\s*\\d+$`) });

describe("DataExplorer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the page frame with the h1 Experience", () => {
    render(<DataExplorer data={mockResumeData} />);
    expect(screen.getByRole("main")).toHaveClass("lines-root");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Experience");
  });

  it("puts the search field in the sky, placeholder unchanged", () => {
    render(<DataExplorer data={mockResumeData} />);
    const sky = screen.getByRole("heading", { level: 1 }).closest("header")!;
    expect(within(sky).getByRole("textbox", { name: "search" })).toHaveAttribute(
      "placeholder",
      "Search experience, companies, roles, or tags...",
    );
  });

  it("renders every company as an article card", () => {
    render(<DataExplorer data={mockResumeData} />);
    const names = screen
      .getAllByRole("article")
      .map((a) => within(a).getByRole("heading").textContent);
    expect(names).toEqual(["Tech Corp", "Startup Inc"]);
  });

  it("cycles company placements 0.1, 0.5, 0.25, 0.4", () => {
    render(<DataExplorer data={big} />);
    const ats = screen.getAllByRole("article").map((a) => a.style.getPropertyValue("--at"));
    expect(ats).toEqual(["0.1", "0.5", "0.25", "0.4", "0.1", "0.5"]);
  });

  it("renders all bullets initially", () => {
    render(<DataExplorer data={mockResumeData} />);
    expect(screen.getAllByTestId("bullet")).toHaveLength(4);
  });

  it("the filter card floats from 1024px, 240px wide", () => {
    render(<DataExplorer data={mockResumeData} />);
    const card = screen.getByRole("heading", { name: "filter by tag" }).closest(".card")!;
    expect(card.parentElement).toHaveClass("ply--float-lg");
    expect((card as HTMLElement).style.getPropertyValue("--w")).toBe("240px");
    expect(card).toHaveAttribute("data-over", "5");
  });

  it('shows "n of m shown" only when a search or filter is active', async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={big} />);
    expect(screen.queryAllByText(/ of 120 shown/)).toEqual([]);

    await user.type(searchBox(), "dashboard");
    // The visible line; the live region (sr-only) carries the same words.
    const shown = screen.getAllByText("3 of 120 shown");
    expect(shown.find((el) => !el.classList.contains("sr-only"))).toHaveClass("font-mono");
    expect(screen.getAllByTestId("bullet")).toHaveLength(3);

    await user.clear(searchBox());
    expect(screen.queryAllByText(/ of 120 shown/)).toEqual([]);

    await user.click(tagBox("roadmap"));
    expect(screen.getAllByText("8 of 120 shown")).toHaveLength(2);
  });

  it("keeps one live status region mounted, empty until a search or filter is on", async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={big} />);
    const status = screen.getByRole("status");
    expect(status).toHaveClass("sr-only");
    expect(status).toHaveTextContent(/^$/);

    await user.click(tagBox("roadmap"));
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("8 of 120 shown");

    await user.click(tagBox("roadmap"));
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent(/^$/);
  });

  it('the Filter key reads "Filter (2)" with two tags active', async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={big} />);
    await user.click(tagBox("roadmap"));
    await user.click(tagBox("docs"));
    expect(screen.getByRole("button", { name: "Filter (2)" })).toBeInTheDocument();
  });

  it("Clear empties the filter", async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={big} />);
    await user.click(tagBox("roadmap"));
    await user.click(tagBox("docs"));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked)).toEqual(
      [],
    );
    expect(screen.getAllByTestId("bullet")).toHaveLength(120);
  });

  it("a tag clicked in a bullet row toggles the filter", async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={mockResumeData} />);
    const row = screen.getByText("Scaled to 10k users").closest("[data-testid=bullet]")!;
    await user.click(within(row as HTMLElement).getByRole("button", { name: "backend" }));
    expect(screen.getAllByTestId("bullet")).toHaveLength(1);
    expect(tagBox("backend")).toBeChecked();
  });

  it("no element shows a star or a priority label", () => {
    const { container } = render(<DataExplorer data={big} />);
    expect(screen.queryByText(/★/)).not.toBeInTheDocument();
    expect(container.textContent).not.toContain("★");
    container.querySelectorAll("[aria-label]").forEach((el) => {
      expect(el.getAttribute("aria-label")).not.toMatch(/priority/i);
    });
  });

  it("filters the list as the search is typed", async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={mockResumeData} />);
    await user.type(searchBox(), "deployment");
    expect(screen.getByText("Reduced deployment time by 50%")).toBeInTheDocument();
    expect(screen.queryByText("Mentored 5 junior engineers")).not.toBeInTheDocument();
  });

  it('says "No results found" in a card when search matches nothing', async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={mockResumeData} />);
    await user.type(searchBox(), "nonexistent search term xyz");

    const message = screen.getByText("No results found");
    expect(message.closest(".card")).not.toBeNull();
    expect(
      screen.getByText("Try adjusting your search terms or selected tags."),
    ).toBeInTheDocument();
    expect(screen.queryAllByTestId("bullet")).toHaveLength(0);
  });

  it("should clear search when clear button is clicked", async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={mockResumeData} />);
    await user.type(searchBox(), "deployment");
    expect(screen.queryByText("Mentored 5 junior engineers")).not.toBeInTheDocument();

    await user.click(screen.getByLabelText("Clear search"));

    expect(screen.getAllByTestId("bullet")).toHaveLength(4);
  });

  it("tracks a search on blur", async () => {
    const user = userEvent.setup();
    render(<DataExplorer data={mockResumeData} />);
    await user.type(searchBox(), "deployment");
    await user.tab();
    expect(mockTrackEvent).toHaveBeenCalledWith("search_performed", {
      query: "deployment",
      result_count: 1,
    });
  });

  it("should handle empty experience array", () => {
    render(<DataExplorer data={{ ...mockResumeData, experience: [] }} />);
    expect(screen.getByText("No results found")).toBeInTheDocument();
  });
});
