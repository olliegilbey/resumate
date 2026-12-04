/**
 * Button: a flat key.
 *
 * One element, no layered spans. A 2px bottom edge makes it a key; on press it
 * moves down 2px and the edge closes. Reduced motion removes the travel. Focus
 * uses the global blue outline from `base.css`, so no outline is set here.
 *
 * Variants: `primary` (ink fill), `secondary` (sheet fill, `rule-2` border),
 * `quiet` (no fill). Sizes: `md` 40px, `lg` 48px.
 *
 * @module components/ui/Button
 */
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { AnchorHTMLAttributes, ButtonHTMLAttributes, ElementType, forwardRef } from "react";

// The key edge is the `--key-edge` token, which changes under `:root.dark`, so
// no `dark:` variant is needed (one would out-rank `disabled:shadow-none`).
// The press travel sets the CSS `translate` property directly, so a caller that
// positions the key with `translate` (the video play key) can restate it.
const buttonVariants = cva(
  cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-key border",
    "font-sans text-sm font-medium leading-none tracking-[-0.005em] no-underline cursor-pointer",
    "transition-[translate,box-shadow,background-color] duration-[60ms,60ms,150ms] ease-out",
    "active:[translate:0_2px] motion-reduce:active:[translate:none]",
    "disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed",
    "[&_svg]:size-[15px] [&_svg]:shrink-0",
  ),
  {
    variants: {
      variant: {
        primary: cn(
          "bg-ink text-paper border-ink",
          "shadow-[0_2px_0_0_var(--key-edge)]",
          "hover:bg-[color-mix(in_oklab,var(--ink)_84%,var(--paper))]",
          "active:shadow-[0_0_0_0_var(--key-edge)]",
          "motion-reduce:active:shadow-[0_2px_0_0_var(--key-edge)]",
        ),
        secondary: cn(
          "bg-sheet text-ink border-rule-2",
          "shadow-[0_2px_0_0_var(--rule-2)]",
          "hover:bg-paper",
          "active:shadow-[0_0_0_0_var(--rule-2)]",
          "motion-reduce:active:shadow-[0_2px_0_0_var(--rule-2)]",
        ),
        quiet: cn(
          "bg-transparent text-ink border-transparent shadow-none",
          "hover:bg-well active:[translate:none]",
        ),
      },
      size: {
        md: "h-10 px-4",
        lg: "h-12 px-5 text-[15px]",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

/**
 * Props accepted by {@link Button} — standard button attrs, the anchor
 * attributes needed for link CTAs (`href`/`target`/`rel`/`download`), and CVA
 * variants.
 *
 * The button is polymorphic: it defaults to a native `<button>`, but `as`
 * lets it render as another element so a link CTA is a *single* interactive
 * element rather than a `<button>` nested inside an `<a>` (invalid HTML, and a
 * duplicated control in the accessibility tree).
 */
export interface ButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    Pick<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "target" | "rel" | "download">,
    VariantProps<typeof buttonVariants> {
  /**
   * Element or component to render as. Defaults to `"button"`. Use `"a"` for
   * external links or a router component (e.g. Next's `Link`) for internal
   * navigation.
   */
  as?: ElementType;
}

/**
 * Renders a flat key button, as a `<button>` by default or as the element
 * given by `as` (e.g. `"a"` / Next `Link`) for link CTAs.
 *
 * @param className - Extra Tailwind classes merged via `cn()`.
 * @param variant - `primary` (ink fill, default) | `secondary` | `quiet`.
 * @param size - `md` (40px, default) | `lg` (48px).
 * @param as - Element/component to render as. Defaults to `"button"`.
 * @param type - HTML button type. Defaults to `"button"` (applied only when
 *   rendering as a native `<button>`) so an unspecified `<Button>` inside a
 *   form does not accidentally submit it.
 * @param children - Button content (icons, label text).
 * @param props - Any other attributes valid on the rendered element (e.g.
 *   `onClick`, `disabled` for buttons; `href`, `target`, `rel` for links).
 * @returns Forward-ref'd key rendered as `as` (default `<button>`).
 *
 * @example
 * <Button variant="primary" size="lg">Get contact card</Button>
 * <Button as="a" href="https://example.com" target="_blank" rel="noopener noreferrer">Visit</Button>
 * <Button as={Link} href="/resume" variant="secondary">View profile</Button>
 */
const Button = forwardRef<HTMLElement, ButtonProps>(
  ({ className, variant, size, as, type, children, ...props }, ref) => {
    const Comp = as ?? "button";
    // `type` is only meaningful on a native button; never leak it onto an
    // anchor/router element (would render an invalid `type` attribute).
    const buttonOnlyProps = Comp === "button" ? { type: type ?? "button" } : {};
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...buttonOnlyProps}
        {...props}
      >
        {children}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button };
