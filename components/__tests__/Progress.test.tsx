import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { Progress } from "../ui/Progress";

const STAGES = [
  { id: "verify", label: "Verify identity" },
  { id: "analyze", label: "Analyze job description" },
  { id: "select", label: "Select relevant experience" },
  { id: "validate", label: "Validate selection" },
  { id: "compile", label: "Compile PDF" },
] as const;

/** The stage list items, in stage order. */
function items() {
  return within(screen.getByRole("list")).getAllByRole("listitem");
}

describe("Progress", () => {
  it("is a status region showing the current label and 'step n of m'", () => {
    render(<Progress stages={STAGES} current="analyze" />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Analyze job description");
    expect(status).toHaveTextContent("step 2 of 5");
  });

  it("keeps the list out of the status region, so a change reads one label, not five", () => {
    render(<Progress stages={STAGES} current="analyze" />);
    const status = screen.getByRole("status");
    expect(within(status).queryByRole("list")).toBeNull();
    expect(status).not.toHaveTextContent("Verify identity");
    expect(status.contains(screen.getByRole("list"))).toBe(false);
  });

  it("draws one line per stage and marks the current one aria-current='step'", () => {
    render(<Progress stages={STAGES} current="analyze" />);
    const list = items();
    expect(list).toHaveLength(5);
    expect(list.map((li) => li.getAttribute("aria-current"))).toEqual([
      null,
      "step",
      null,
      null,
      null,
    ]);
    expect(list[1]).toHaveTextContent("Analyze job description");
  });

  it("marks earlier stages complete and later stages not", () => {
    render(<Progress stages={STAGES} current="select" />);
    const list = items();
    expect(list.map((li) => li.dataset.state)).toEqual([
      "complete",
      "complete",
      "current",
      "pending",
      "pending",
    ]);
    // The state is in the accessible text too, not only in the colour.
    expect(list[0]).toHaveTextContent(/verify identity, done/i);
    expect(list[3]).not.toHaveTextContent(/done/i);
  });

  it("fills every line, the current one included, when done", () => {
    render(<Progress stages={STAGES} current="compile" state="done" />);
    expect(items().map((li) => li.dataset.state)).toEqual(Array(5).fill("complete"));
    expect(screen.getByRole("status")).toHaveTextContent("step 5 of 5");
  });

  it("marks the current stage as failed on error", () => {
    render(<Progress stages={STAGES} current="validate" state="error" />);
    const list = items();
    expect(list[3]!.dataset.state).toBe("error");
    expect(list[3]).toHaveTextContent(/validate selection, failed/i);
  });

  it("shows a note beside the label, with an orange mark", () => {
    render(<Progress stages={STAGES} current="validate" note="Retry 2 of 3" />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Retry 2 of 3");
    expect(items()[3]!.dataset.state).toBe("warning");
  });

  it("stacks the lines bottom-up, first stage lowest", () => {
    render(<Progress stages={STAGES} current="verify" />);
    expect(screen.getByRole("list")).toHaveClass("flex-col-reverse");
  });

  it("works with the three-stage quick path", () => {
    const quick = [STAGES[0], STAGES[2], STAGES[4]];
    render(<Progress stages={quick} current="compile" />);
    expect(screen.getByRole("status")).toHaveTextContent("step 3 of 3");
  });
});
