import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { SaveContactCard } from "../SaveContactCard";

vi.mock("@marsidev/react-turnstile", () => ({
  Turnstile: () => <div data-testid="turnstile-widget">turnstile</div>,
}));

vi.mock("@/contexts/ThemeContext", () => ({
  useTheme: () => ({ theme: "light" }),
}));

describe("SaveContactCard", () => {
  it("keeps the verification modal closed until asked", () => {
    render(<SaveContactCard siteKey="test-site-key" />);

    expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
  });

  it("opens the same Turnstile-gated contact-card flow as the home page", () => {
    render(<SaveContactCard siteKey="test-site-key" />);

    fireEvent.click(screen.getByRole("button", { name: /save my contact card/i }));

    expect(screen.getByText(/verify you.re human/i)).toBeInTheDocument();
    expect(screen.getByTestId("turnstile-widget")).toBeInTheDocument();
  });

  it("renders nothing when Turnstile is not configured", () => {
    const { container } = render(<SaveContactCard siteKey="" />);

    expect(container).toBeEmptyDOMElement();
  });
});
