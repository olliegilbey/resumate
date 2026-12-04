import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import resumeData from "@/data/resume-data.json";
import { Navbar } from "../ui/Navbar";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ theme: "light", isOverride: false, isMounted: true, toggleTheme: vi.fn() }),
}));

describe("Navbar", () => {
  it("names the home link with the person's name, even where it is visually hidden", () => {
    render(<Navbar />);
    const home = screen.getByRole("link", { name: resumeData.personal.name });
    expect(home).toHaveAttribute("href", "/");
    // Visually hidden under 640px, not display:none, so the name stays in the accessibility tree.
    const name = screen.getByText(resumeData.personal.name);
    expect(name).toHaveClass("sr-only", "sm:not-sr-only");
    expect(name).not.toHaveClass("hidden");
  });

  it("holds the three links and the toggle", () => {
    render(<Navbar />);
    const nav = screen.getByRole("navigation");
    expect(nav).toContainElement(screen.getByRole("link", { name: "experience" }));
    expect(nav).toContainElement(screen.getByRole("link", { name: "resume" }));
    expect(nav).toContainElement(screen.getByRole("link", { name: "videos" }));
    expect(nav).toContainElement(screen.getByRole("button", { name: "Switch to night" }));
  });
});
