/**
 * Checkbox — a real `<input type="checkbox">`, drawn flat.
 *
 * @module components/ui/Checkbox
 */
import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Props for {@link Checkbox}: any native input attribute except `type`.
 *
 * @example
 * ```ts
 * const props: CheckboxProps = { defaultChecked: true, disabled: false };
 * ```
 */
export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type">;

/**
 * 16px box, 3px radius, `rule-2` border. Checked is a blue fill with a tick
 * drawn in `paper` (the page colour, which reads on blue by day and night).
 * Give it a label, either `aria-label` or a wrapping `<label>`.
 *
 * @example
 * ```tsx
 * <label className="inline-flex items-center gap-2 text-sm">
 *   <Checkbox checked={on} onChange={(e) => setOn(e.target.checked)} />
 *   Send me a copy
 * </label>
 * ```
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      type="checkbox"
      className={cn(
        // Every utility is `!important` because globals.css still has a legacy
        // `input[type="checkbox"]` block (aqua fill, 4px radius, white tick) that
        // outranks plain classes. Task 14 removes that block; drop the `!`s then.
        "relative size-4 shrink-0 cursor-pointer appearance-none rounded-key! border! border-rule-2! bg-sheet!",
        "transition-none!",
        "checked:border-blue! checked:bg-blue!",
        // The tick: an 8x4 box with left and bottom borders, rotated.
        "after:absolute after:left-[2.5px]! after:top-[3px]! after:hidden after:h-1! after:w-2! after:transform-none! after:-rotate-45!",
        "after:border-0! after:border-b-[1.5px]! after:border-l-[1.5px]! after:border-on-blue! after:content-['']!",
        "checked:after:block",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
});
