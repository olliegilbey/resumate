/**
 * Progress: the stage of a download, as a stack of short lines.
 *
 * One 2px line per real stage, stacked bottom-up like layers of a print. A
 * stage fills `blue` once complete; the current stage is a partial line with a
 * small ink square at its tip, the pen. Beside the lines: the current stage's
 * label and "step n of m". The spec's Components table calls it a layer
 * print; it replaces the icon step list.
 *
 * Accessible structure: the label block (the current label, "step n of m"
 * and any note) is a `role="status"` live region, so a change of stage is
 * announced as one label. The lines sit beside it, outside the region (a
 * status region is atomic: inside, every change would re-read all five
 * labels). They are an ordered list whose items carry each stage's label as
 * visually hidden text (with ", done" or ", failed"), and the current item is
 * marked `aria-current="step"`.
 *
 * @module components/ui/Progress
 */
import { cn } from "@/lib/utils";

/**
 * Stage of the AI (job-description) download pipeline, as the pipeline sets
 * it. `TurnstileModal` maps it onto the five {@link Progress} stages.
 *
 * @example
 * ```ts
 * const stage: AIProgressStage = "analyzing";
 * ```
 */
export type AIProgressStage =
  | "idle"
  | "verifying" // Turnstile CAPTCHA
  | "analyzing" // AI reading job description
  | "selecting" // AI choosing bullets
  | "validating" // Parsing AI response
  | "retrying" // If validation failed
  | "compiling" // WASM PDF generation
  | "complete"
  | "error";

/**
 * Props for {@link Progress}.
 *
 * @example
 * ```ts
 * const props: ProgressProps = {
 *   stages: [{ id: "verify", label: "Verify identity" }, { id: "compile", label: "Compile PDF" }],
 *   current: "compile",
 * };
 * ```
 */
export interface ProgressProps {
  /** The real stages, in order. The first is drawn lowest. */
  stages: ReadonlyArray<{ id: string; label: string }>;
  /** `id` of the current stage. An unknown id counts as the first stage. */
  current: string;
  /**
   * `running` (default): stages before `current` are complete. `done`: every
   * stage is complete. `error`: the current stage failed and its line is red.
   */
  state?: "running" | "done" | "error";
  /**
   * A warning beside the label, such as "Retry 2 of 3". Set in ink with an
   * orange mark (orange is never text), and the current line turns orange.
   */
  note?: string;
}

/** How one stage's line is drawn. */
type LineState = "complete" | "current" | "warning" | "error" | "pending";

/** Visually hidden suffix that says what the colour of a line says. */
const SPOKEN: Partial<Record<LineState, string>> = { complete: ", done", error: ", failed" };

const LINE: Record<LineState, string> = {
  complete: "bg-blue",
  pending: "bg-rule",
  // The current stage is part-drawn, with the pen (an ink square) at its tip.
  current: "w-[60%] bg-blue after:bg-ink",
  warning: "w-[60%] bg-orange after:bg-ink",
  error: "w-[60%] bg-red",
};

/** Work out the line state of the stage at `index`. */
function lineState(
  index: number,
  currentIndex: number,
  state: ProgressProps["state"],
  hasNote: boolean,
): LineState {
  if (index < currentIndex || state === "done") return "complete";
  if (index > currentIndex) return "pending";
  if (state === "error") return "error";
  return hasNote ? "warning" : "current";
}

/**
 * Renders the stage lines and the current stage's label.
 *
 * @example
 * ```tsx
 * <Progress
 *   stages={[
 *     { id: "verify", label: "Verify identity" },
 *     { id: "select", label: "Select relevant experience" },
 *     { id: "compile", label: "Compile PDF" },
 *   ]}
 *   current="select"
 * />
 * // "Select relevant experience", "step 2 of 3"; the first line is filled blue.
 * ```
 */
export function Progress({ stages, current, state = "running", note }: ProgressProps) {
  const currentIndex = Math.max(
    0,
    stages.findIndex((stage) => stage.id === current),
  );
  const active = stages[currentIndex];

  return (
    <div className="flex items-end gap-3.5">
      <ol className="flex w-14 shrink-0 flex-col-reverse gap-[3px]">
        {stages.map((stage, index) => {
          const line = lineState(index, currentIndex, state, Boolean(note));
          return (
            <li
              key={stage.id}
              aria-current={index === currentIndex ? "step" : undefined}
              data-state={line}
              className={cn(
                "relative h-0.5",
                "after:absolute after:-top-0.5 after:-right-[3px] after:size-1.5 after:content-['']",
                line === "current" || line === "warning" ? "" : "after:hidden",
                LINE[line],
              )}
            >
              <span className="sr-only">
                {stage.label}
                {SPOKEN[line] ?? ""}
              </span>
            </li>
          );
        })}
      </ol>
      <div role="status" className="min-w-0">
        <p className="font-sans text-sm leading-[1.3] text-ink">{active?.label}</p>
        <p className="t-label mt-[3px] text-ink-3">
          step {currentIndex + 1} of {stages.length}
        </p>
        {note && (
          <p className="mt-2 flex items-center gap-2 font-sans text-xs leading-[1.4] text-ink">
            <span aria-hidden="true" className="size-1.5 shrink-0 bg-orange" />
            {note}
          </p>
        )}
      </div>
    </div>
  );
}
