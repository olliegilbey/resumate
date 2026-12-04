import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { Segmented } from "../ui/Segmented";

const options = [
  { value: "role", label: "Role profile" },
  { value: "jd", label: "Job description" },
  { value: "none", label: "None" },
] as const;

type V = (typeof options)[number]["value"];

function Harness({ initial = "role" }: { initial?: V }) {
  const [v, setV] = useState<V>(initial);
  return <Segmented label="Mode" options={options} value={v} onChange={setV} />;
}

describe("Segmented", () => {
  it("renders a labelled radiogroup with one checked radio in the tab order", () => {
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Mode" })).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["true", "false", "false"]);
    expect(radios.map((r) => r.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
  });

  it("calls onChange when a cell is clicked", async () => {
    const onChange = vi.fn();
    render(<Segmented label="Mode" options={options} value="role" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Job description" }));
    expect(onChange).toHaveBeenCalledWith("jd");
  });

  it("moves forward with ArrowRight and ArrowDown, and wraps", async () => {
    render(<Harness initial="none" />);
    screen.getByRole("radio", { name: "None" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Role profile" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("radio", { name: "Role profile" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Job description" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("moves back with ArrowLeft and ArrowUp, and wraps", async () => {
    render(<Harness />);
    screen.getByRole("radio", { name: "Role profile" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "None" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "None" })).toHaveFocus();
    await userEvent.keyboard("{ArrowUp}");
    expect(screen.getByRole("radio", { name: "Job description" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("does not call onChange when the checked cell is clicked", async () => {
    const onChange = vi.fn();
    render(<Segmented label="Mode" options={options} value="role" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Role profile" }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not call onChange when an arrow key lands on the same value", async () => {
    const onChange = vi.fn();
    render(
      <Segmented
        label="Mode"
        options={[{ value: "only", label: "Only" }]}
        value="only"
        onChange={onChange}
      />,
    );
    screen.getByRole("radio").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("makes the first cell the tab stop when value matches no option", () => {
    render(<Segmented label="Mode" options={options} value={"missing" as V} onChange={() => {}} />);
    expect(screen.getAllByRole("radio").map((r) => r.getAttribute("tabindex"))).toEqual([
      "0",
      "-1",
      "-1",
    ]);
  });
});
