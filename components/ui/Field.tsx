/**
 * Field — a mono label above a form control, with a hint or error below.
 *
 * @module components/ui/Field
 */
import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared look for `<input>`, `<select>` and `<textarea>`: 40px tall, 3px radius,
 * `rule-2` border, `sheet` fill. Focus: blue border and 2px blue outline.
 * `aria-invalid="true"` turns the border red. A `<select>` needs its own arrow;
 * a `<textarea>` should add `h-auto py-2.5 resize-none`.
 *
 * @example
 * ```tsx
 * <input id="email" className={fieldClass} />
 * <textarea id="note" className={cn(fieldClass, "h-auto py-2.5 resize-none")} />
 * ```
 */
export const fieldClass = cn(
  "h-10 w-full rounded-key border border-rule-2 bg-sheet px-3 font-sans text-sm text-ink",
  "placeholder:text-ink-3 outline-none",
  "focus:border-blue focus:outline-2 focus:outline-offset-1! focus:outline-blue",
  "aria-invalid:border-red aria-invalid:focus:outline-red!",
  "disabled:cursor-not-allowed disabled:opacity-60",
);

/** Props for {@link Field}. */
export interface FieldProps {
  /** Label text, set in mono above the control. */
  label: string;
  /** Helper text below the control. Replaced by `error` when that is set. */
  hint?: ReactNode;
  /** Error text, shown in red. Marks the control `aria-invalid`. */
  error?: string;
  /** The control's `id`. The label points at it; the hint gets `${htmlFor}-hint`. */
  htmlFor: string;
  /** One control element, such as `<input id={htmlFor} className={fieldClass} />`. */
  children: ReactNode;
}

/**
 * Wraps one control with a label and a hint or error. The single child gets
 * `aria-describedby` (merged with any it already has) and, on error,
 * `aria-invalid`, by `cloneElement`. The child must carry `id={htmlFor}`.
 *
 * @example
 * ```tsx
 * <Field label="Email" htmlFor="email" hint="We reply within a day" error={err}>
 *   <input id="email" type="email" className={fieldClass} />
 * </Field>
 * ```
 */
export function Field({ label, hint, error, htmlFor, children }: FieldProps) {
  const noteId = `${htmlFor}-hint`;
  const note = error ?? hint;
  const hasNote = error !== undefined || (hint !== undefined && hint !== null && hint !== false);

  const child = Children.only(children);
  const control = isValidElement(child)
    ? cloneElement(child as ReactElement<Record<string, unknown>>, {
        "aria-describedby":
          [
            (child.props as { "aria-describedby"?: string })["aria-describedby"],
            hasNote ? noteId : null,
          ]
            .filter(Boolean)
            .join(" ") || undefined,
        ...(error ? { "aria-invalid": true } : {}),
      })
    : child;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={htmlFor}
        className="font-mono text-[11.5px] leading-[1.4] tracking-[0.02em] text-ink-2"
      >
        {label}
      </label>
      {control}
      {hasNote && (
        <p
          id={noteId}
          className={cn("font-sans text-xs leading-[1.4]", error ? "text-red" : "text-ink-3")}
        >
          {note}
        </p>
      )}
    </div>
  );
}
