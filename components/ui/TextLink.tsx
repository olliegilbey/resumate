/**
 * TextLink: ink text with a hand-drawn underline in the `wave` colour.
 *
 * The underline is a CSS mask (see `app/styles/hand.css`). One of six strokes
 * is picked from a hash of the link text, so the same text always gets the
 * same stroke. Hover turns the mark to ink. External links open in a new tab
 * and get a mono arrow. With `wrap`, the link may break across lines and uses a
 * plain `wave` text underline, which draws on every line.
 *
 * @module components/ui/TextLink
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IntentLink } from "./IntentLink";

/** Props for {@link TextLink}. */
export interface TextLinkProps {
  href: string;
  /** Open in a new tab and show the `↗` arrow. */
  external?: boolean;
  /** Allow the text to wrap; swaps the drawn stroke for a text underline. */
  wrap?: boolean;
  className?: string;
  children: ReactNode;
}

/** Collect the plain text of a node tree (strings and numbers only). */
function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return (node as ReactNode[]).map((n) => textOf(n)).join("");
  return "";
}

/**
 * Pick a stroke number from 1 to 6 for a piece of text. Stable across renders.
 *
 * @param text The link text.
 * @returns An integer from 1 to 6.
 * @example
 * strokeFor("Docs"); // always the same value in 1..6
 */
export function strokeFor(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return (h % 6) + 1;
}

/**
 * A link in running text, in a card, or beside a button.
 *
 * @example
 * <TextLink href="/experience">Experience</TextLink>
 * <TextLink href="https://github.com/example" external>GitHub</TextLink>
 */
export function TextLink({ href, external, wrap, className, children }: TextLinkProps) {
  const classes = cn(
    "font-sans font-medium text-ink no-underline",
    wrap
      ? "underline decoration-wave decoration-[1.5px] underline-offset-4 hover:decoration-ink"
      : cn("inline-block whitespace-nowrap hand-mark", `hand-${strokeFor(textOf(children))}`),
    className,
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
        {children}
        <span aria-hidden="true" className="ml-0.5 font-mono text-[0.85em]">
          ↗
        </span>
      </a>
    );
  }
  return (
    <IntentLink href={href} className={classes}>
      {children}
    </IntentLink>
  );
}
