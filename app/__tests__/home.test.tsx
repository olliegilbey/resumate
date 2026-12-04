import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import fixture from "@/e2e/fixtures/resume-data.json";
import template from "@/data/resume-data-template.json";

// The page imports the data at module level; tests swap this object per case.
const mocked = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
vi.mock("@/data/resume-data.json", () => ({
  get default() {
    return mocked.data;
  },
}));

vi.mock("@/contexts/ThemeContext", () => ({ useTheme: () => ({ theme: "light" }) }));

import HomePage from "../page";

const renderHome = () => render(<HomePage />);

/** A deep copy of a JSON object so a test can delete fields freely. */

type Json = Record<string, any>;
const copy = (value: object) => JSON.parse(JSON.stringify(value)) as Json;

/** The bare template, with the optional personal fields a bare site would lack. */
function bareTemplate() {
  const data = copy(template);
  for (const key of ["linkedin", "github", "tagline", "calendar"]) delete data.personal[key];
  delete data.interests;
  return data;
}

const cards = (container: HTMLElement) => container.querySelectorAll("section.card");

describe("home page", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-key");
  });

  it("with the full fixture: label, name, buttons, links, three cards", () => {
    mocked.data = copy(fixture);
    const { container } = renderHome();
    expect(container.querySelector("header p")).toHaveTextContent(
      "gtm engineering lead · lisbon, portugal",
    );
    // A space before the line break, so the accessible name is two words.
    expect(screen.getByRole("heading", { level: 1, name: "Juno Halloran" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get contact card" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Book a call" })).toHaveAttribute(
      "href",
      "https://cal.example.com/juno",
    );
    expect(screen.getByRole("link", { name: /LinkedIn/ })).toHaveAttribute(
      "href",
      "https://linkedin.com/in/juno-halloran-example",
    );
    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
      "href",
      "https://github.com/juno-example",
    );
    expect(screen.getByText("Builds the tools a sales team runs on.")).toBeInTheDocument();
    expect(cards(container)).toHaveLength(3);
  });

  it("lists the three routes, Nalu as an external link", () => {
    mocked.data = copy(fixture);
    renderHome();
    expect(screen.getByRole("link", { name: /Experience/ })).toHaveAttribute(
      "href",
      "/resume/view",
    );
    expect(screen.getByRole("link", { name: /Resume/ })).toHaveAttribute("href", "/resume");
    const nalu = screen.getByRole("link", { name: /Nalu/ });
    expect(nalu).toHaveAttribute("href", "https://nalu.ollie.gg");
    expect(nalu).toHaveAttribute("target", "_blank");
  });

  it("with the bare template: no booking, no links, no empty paragraph", () => {
    mocked.data = bareTemplate();
    const { container } = renderHome();
    expect(screen.queryByText("Book a call")).toBeNull();
    expect(screen.queryByRole("link", { name: /LinkedIn/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /GitHub/ })).toBeNull();
    expect(Array.from(container.querySelectorAll("p")).filter((p) => !p.textContent)).toEqual([]);
    // Buttons card, about card (the template has a summary), routes card.
    expect(cards(container)).toHaveLength(3);
  });

  it("omits the about card when summary and interests are empty", () => {
    const data = bareTemplate();
    data.summary = "";
    mocked.data = data;
    const { container } = renderHome();
    expect(cards(container)).toHaveLength(2);
  });

  it("keeps a one-word name on one line", () => {
    const data = copy(fixture);
    data.personal.name = "Juno";
    mocked.data = data;
    const { container } = renderHome();
    expect(container.querySelector("h1 br")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Juno");
  });

  it("drops the missing half of the label", () => {
    const data = copy(fixture);
    delete data.personal.location;
    mocked.data = data;
    const { container } = renderHome();
    expect(container.querySelector("header p")).toHaveTextContent(/^gtm engineering lead$/);
  });
});
