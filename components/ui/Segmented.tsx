/**
 * Segmented — pick one of two or three, as a radio group.
 *
 * @module components/ui/Segmented
 */
import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

/** Props for {@link Segmented}. */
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
 * and moving also selects and focuses the new cell. The focus ring is drawn
 * inside the cell so the group's `overflow-hidden` does not clip it.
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
    onChange(options[next]!.value);
    cells.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-grid auto-cols-fr grid-flow-col overflow-hidden rounded-key border border-rule-2 bg-sheet"
    >
      {options.map((option, index) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              cells.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "h-[38px] cursor-pointer px-4 text-center font-sans text-[13px] font-medium",
              // `!` because base.css's unlayered :focus-visible offset beats layered utilities.
              "focus-visible:outline-offset-[-3px]!",
              index > 0 && "border-l border-rule-2",
              checked ? "bg-ink text-paper" : "text-ink-2 hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
