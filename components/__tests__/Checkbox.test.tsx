import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Checkbox } from "../ui/Checkbox";

describe("Checkbox", () => {
  it("is a real checkbox input that toggles", async () => {
    render(<Checkbox aria-label="Remember me" />);
    const box = screen.getByRole("checkbox", { name: "Remember me" });
    expect(box.tagName).toBe("INPUT");
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(box).toBeChecked();
  });

  it("passes native attributes through", () => {
    render(<Checkbox aria-label="x" defaultChecked disabled className="extra" />);
    const box = screen.getByRole("checkbox");
    expect(box).toBeChecked();
    expect(box).toBeDisabled();
    expect(box).toHaveClass("extra");
  });
});
