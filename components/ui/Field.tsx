/**
 * Field — a mono label above a form control, with a hint or error below.
 *
 * @module components/ui/Field
 */
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared look for `<input>`, `<select>` and `<textarea>`: 40px tall, 3px radius,
 * `rule-2` border, `sheet` fill. Focus: blue border and 2px solid blue outline.
 * `aria-invalid="true"` turns the border red. It removes native appearance, so
 * a `<select>` should use {@link selectClass}, which adds the arrow. A
 * `<textarea>` should add `h-auto py-2.5 resize-none`.
 *
 * @example
 * ```tsx
 * <input id="email" className={fieldClass} />
 * <textarea id="note" className={cn(fieldClass, "h-auto py-2.5 resize-none")} />
 * ```
 */
export const fieldClass = cn(
  "h-10 w-full appearance-none rounded-key border border-rule-2 bg-sheet px-3 font-sans text-sm text-ink",
  "placeholder:text-ink-3 outline-none",
  // `outline-none` sets --tw-outline-style to none, which `focus:outline-2` reads,
  // so the focus state names its style itself.
  "focus:border-blue focus:outline-2 focus:outline-solid focus:outline-offset-1 focus:outline-blue",
  "aria-invalid:border-red aria-invalid:focus:outline-red",
  "disabled:cursor-not-allowed disabled:opacity-60",
);

/**
 * {@link fieldClass} plus the reference's drawn arrow (two ink triangles), for
 * `<select>`.
 *
 * @example
 * ```tsx
 * <select id="role" className={selectClass}><option>GTM Engineer</option></select>
 * ```
 */
export const selectClass = cn(
  fieldClass,
  "pr-8 bg-no-repeat bg-size-[5px_5px] bg-position-[calc(100%-17px)_17px,calc(100%-12px)_17px]",
  "bg-[linear-gradient(45deg,transparent_50%,var(--ink)_50%),linear-gradient(135deg,var(--ink)_50%,transparent_50%)]",
);

/**
 * Props for {@link Field}.
 *
 * @example
 * ```ts
 * const props: Omit<FieldProps, "children"> = { label: "Email", htmlFor: "email", hint: "Optional" };
 * ```
 */
export interface FieldProps {
  /** Label text, set in mono above the control. */
  label: string;
  /** Helper text below the control. Replaced by `error` when that is set. */
  hint?: ReactNode;
  /** Error text, shown in red. Marks the control `aria-invalid`. */
  error?: string;
  /** The control's `id`. The label points at it; the hint gets `${htmlFor}-hint`. */
  htmlFor: string;
  /**
   * Exactly one React element (the control), such as
   * `<input id={htmlFor} className={fieldClass} />`. Fragments, strings and
   * several children are not supported: the wiring clones that one element.
   */
  children: ReactElement<Record<string, unknown>>;
}

/**
 * Wraps one control with a label and a hint or error. The single child gets
 * `aria-describedby` (merged with any it already has) and, on a non-empty error,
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
  // An empty error string counts as no error, for the note and `aria-invalid`.
  const hasError = Boolean(error);
  const hasHint = hint !== undefined && hint !== null && hint !== false && hint !== "";
  const hasNote = hasError || hasHint;
  const existing = (children.props as { "aria-describedby"?: string })["aria-describedby"];

  const control = cloneElement(children, {
    "aria-describedby": [existing, hasNote ? noteId : null].filter(Boolean).join(" ") || undefined,
    ...(hasError ? { "aria-invalid": true } : {}),
  });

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
        // Polite live region: an error that appears later is announced
        // without taking focus.
        <p
          id={noteId}
          aria-live="polite"
          className={cn("font-sans text-xs leading-[1.4]", hasError ? "text-red" : "text-ink-3")}
        >
          {hasError ? error : hint}
        </p>
      )}
    </div>
  );
}
