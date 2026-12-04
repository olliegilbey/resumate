import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CompanyCard } from "../CompanyCard";
import { Company } from "@/types/resume";

const company: Company = {
  id: "c-1",
  name: "Northwind Labs",
  dateStart: "2023-03",
  location: "Lisbon, Portugal",
  description: "A small tools company.",
  tags: [],
  priority: 9,
  children: [
    {
      id: "p-1",
      name: "GTM Engineering Lead",
      dateStart: "2024-06",
      tags: [],
      priority: 9,
      children: [
        { id: "b-1", description: "Mid priority lead bullet", tags: ["api"], priority: 6 },
        { id: "b-2", description: "Top priority lead bullet", tags: ["docs"], priority: 10 },
      ],
    },
    {
      id: "p-2",
      name: "GTM Engineer",
      dateStart: "2023-03",
      dateEnd: "2024-05",
      tags: [],
      priority: 8,
      children: [
        { id: "b-3", description: "High priority engineer bullet", tags: ["crm"], priority: 8 },
        { id: "b-4", description: "Equal priority engineer bullet", tags: ["api"], priority: 6 },
      ],
    },
  ],
};

describe("CompanyCard", () => {
  it("is an article card with the name as an h2", () => {
    render(<CompanyCard company={company} />);
    const article = screen.getByRole("article");
    expect(article).toHaveClass("card");
    expect(within(article).getByRole("heading", { level: 2 })).toHaveTextContent("Northwind Labs");
  });

  it("is 680px wide and takes its placement from `at`", () => {
    render(<CompanyCard company={company} at={0.25} />);
    const article = screen.getByRole("article");
    expect(article.style.getPropertyValue("--w")).toBe("680px");
    expect(article.style.getPropertyValue("--at")).toBe("0.25");
  });

  it("shows the company dates and place on one mono line", () => {
    render(<CompanyCard company={company} />);
    expect(screen.getByText("2023-03 — now · Lisbon, Portugal")).toHaveClass("t-label");
  });

  it("leaves the place out when there is none", () => {
    render(<CompanyCard company={{ ...company, location: null }} />);
    expect(screen.getByText("2023-03 — now")).toBeInTheDocument();
  });

  it("shows one mono line per position with role and dates", () => {
    render(<CompanyCard company={company} />);
    expect(screen.getByText("GTM Engineering Lead").closest("li")).toHaveTextContent(
      "GTM Engineering Lead · 2024-06 — now",
    );
    expect(screen.getByText("GTM Engineer").closest("li")).toHaveTextContent(
      "GTM Engineer · 2023-03 — 2024-05",
    );
  });

  it("shows the description when present", () => {
    render(<CompanyCard company={company} />);
    expect(screen.getByText("A small tools company.")).toBeInTheDocument();
  });

  it("lists bullets flattened across positions, priority descending, stable on ties", () => {
    render(<CompanyCard company={company} />);
    const order = screen.getAllByTestId("bullet").map((row) => row.textContent);
    expect(order).toEqual([
      expect.stringContaining("Top priority lead bullet"),
      expect.stringContaining("High priority engineer bullet"),
      expect.stringContaining("Mid priority lead bullet"),
      expect.stringContaining("Equal priority engineer bullet"),
    ]);
  });

  it("does not mutate the company's bullet arrays", () => {
    render(<CompanyCard company={company} />);
    expect(company.children[0]!.children.map((b) => b.id)).toEqual(["b-1", "b-2"]);
  });

  it("passes tag clicks through", async () => {
    const user = userEvent.setup();
    const onTagClick = vi.fn();
    render(<CompanyCard company={company} onTagClick={onTagClick} />);
    await user.click(screen.getByRole("button", { name: "crm" }));
    expect(onTagClick).toHaveBeenCalledWith("crm");
  });

  it("passes the selection through to the rows", () => {
    render(<CompanyCard company={company} onTagClick={vi.fn()} selected={["crm"]} />);
    expect(screen.getByRole("button", { name: "crm" })).toHaveAttribute("aria-pressed", "true");
  });

  it("has no priority stars", () => {
    const { container } = render(<CompanyCard company={company} />);
    expect(container.textContent).not.toContain("★");
  });
});
