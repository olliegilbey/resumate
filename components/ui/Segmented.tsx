/**
 * Segmented — pick one of two or three, as a radio group.
 *
 * @module components/ui/Segmented
 */
import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

/**
 * Props for {@link Segmented}.
 *
 * @example
 * ```ts
 * const props: SegmentedProps<"a" | "b"> = {
 *   label: "Mode",
 *   options: [{ value: "a", label: "A" }, { value: "b", label: "B" }],
 *   value: "a",
 *   onChange: () => {},
 * };
 * ```
 */
export interface SegmentedProps<T extends string> {
  /** Accessible name of the group (`aria-label`). */
  label: string;
  /** The cells, in order. */
  options: ReadonlyArray<{ value: T; label: string }>;
  /** The selected value. */
  value: T;
  /** Called with the new value on click or arrow key. */
  onChange: (value: T) => void;
}

/**
 * Cells share a hairline; the selected cell is an ink fill. Follows the
 * WAI-ARIA radio group pattern: only the checked cell is in the tab order;
 * ArrowRight/ArrowDown move forward and ArrowLeft/ArrowUp back, both wrap,
 * and moving also selects and focuses the new cell. `onChange` fires only when
 * the value actually changes. If `value` matches no option, the first cell is
 * the tab stop. The group does not clip, so the global blue focus ring (3px
 * offset) is drawn outside the focused cell, over the neighbouring cell or the
 * page, never on the ink fill: blue reads at 3:1 or more on all of those.
 *
 * @example
 * ```tsx
 * <Segmented
 *   label="Scoring mode"
 *   options={[{ value: "role", label: "Role profile" }, { value: "jd", label: "Job description" }]}
 *   value={mode}
 *   onChange={setMode}
 * />
 * ```
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  const cells = useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    const target = options[next]!.value;
    if (target !== value) onChange(target);
    cells.current[next]?.focus();
  };

  const hasMatch = options.some((o) => o.value === value);

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-grid auto-cols-fr grid-flow-col rounded-key border border-rule-2 bg-sheet"
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        // Roving tabindex; with no match, the first cell stays reachable.
        const tabStop = hasMatch ? checked : index === 0;
        return (
          <button
            key={option.value}
            ref={(el) => {
              cells.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={tabStop ? 0 : -1}
            onClick={() => {
              if (!checked) onChange(option.value);
            }}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "h-[38px] cursor-pointer px-4 text-center font-sans text-[13px] font-medium",
              // Inner radius is the group's 3px minus its 1px border.
              "first:rounded-l-[2px] last:rounded-r-[2px]",
              index > 0 && "border-l border-rule-2",
              checked ? "bg-ink text-paper" : "text-ink-2",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
