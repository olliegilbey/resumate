import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Tag } from "../ui/Tag";

describe("Tag", () => {
  it("is a plain span without onClick, with dashes shown as spaces", () => {
    render(<Tag tag="data-modeling" />);
    expect(screen.queryByRole("button")).toBeNull();
    const el = screen.getByText("data modeling");
    expect(el.tagName).toBe("SPAN");
  });

  it("is a button with aria-pressed when onClick is set", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Tag tag="api" onClick={onClick} />);
    const btn = screen.getByRole("button", { name: "api" });
    expect(btn).toHaveAttribute("type", "button");
    expect(btn).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<Tag tag="api" onClick={onClick} active />);
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
  });

  it("merges className", () => {
    render(<Tag tag="api" className="extra" />);
    expect(screen.getByText("api")).toHaveClass("extra");
  });
});
