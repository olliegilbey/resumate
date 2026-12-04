import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NavLinks } from "../ui/NavLinks";
import { ThemeToggle } from "../ui/ThemeToggle";

const pathname = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.value }));

const theme = vi.hoisted(() => ({ value: "light", mounted: true }));
const toggleTheme = vi.hoisted(() => vi.fn());
vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({
    theme: theme.value,
    isOverride: false,
    isMounted: theme.mounted,
    toggleTheme,
  }),
}));

describe("NavLinks", () => {
  beforeEach(() => {
    pathname.value = "/";
  });

  it("renders the three links with their targets", () => {
    render(<NavLinks />);
    expect(screen.getByRole("link", { name: "experience" })).toHaveAttribute(
      "href",
      "/resume/view",
    );
    expect(screen.getByRole("link", { name: "resume" })).toHaveAttribute("href", "/resume");
    expect(screen.getByRole("link", { name: "videos" })).toHaveAttribute("href", "/videos");
  });

  it("has no Home link", () => {
    render(<NavLinks />);
    expect(screen.queryByRole("link", { name: /home/i })).toBeNull();
  });

  it("marks only the current page", () => {
    pathname.value = "/resume";
    render(<NavLinks />);
    const current = screen.getAllByRole("link").filter((a) => a.hasAttribute("aria-current"));
    expect(current).toHaveLength(1);
    const link = screen.getByRole("link", { name: "resume" });
    expect(current[0]).toBe(link);
    expect(link).toHaveAttribute("aria-current", "page");
    expect(link).toHaveClass("hand-mark", "hand-nav", "nav-on");
  });

  it("marks only experience on /resume/view, not resume", () => {
    pathname.value = "/resume/view";
    render(<NavLinks />);
    expect(screen.getByRole("link", { name: "experience" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "resume" })).not.toHaveAttribute("aria-current");
    expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("marks nothing on an unrelated path", () => {
    pathname.value = "/found/jacket";
    render(<NavLinks />);
    expect(document.querySelector('[aria-current="page"]')).toBeNull();
  });

  it("marks no link on the home page", () => {
    render(<NavLinks />);
    expect(document.querySelector('[aria-current="page"]')).toBeNull();
  });
});

describe("ThemeToggle", () => {
  beforeEach(() => {
    theme.mounted = true;
  });

  it("offers night by day", () => {
    theme.value = "light";
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to night" })).toBeInTheDocument();
  });

  it("offers day by night", () => {
    theme.value = "dark";
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to day" })).toBeInTheDocument();
  });
});
