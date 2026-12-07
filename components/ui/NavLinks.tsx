"use client";

import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { IntentLink } from "./IntentLink";

/** The nav's text links, in order. Lower-case on purpose: they are mono labels. */
const LINKS = [
  { href: "/resume/view", label: "experience" },
  { href: "/resume", label: "resume" },
  { href: "/videos", label: "videos" },
] as const;

/**
 * The three mono text links of the nav.
 *
 * The link for the current path carries `aria-current="page"` and a hand-drawn
 * mark (`hand-mark hand-nav nav-on`) that draws in once. Matching is exact, so
 * `/resume/view` does not light up `resume`, and the home page marks nothing.
 * Focus uses the global blue outline from `base.css`.
 *
 * @example
 * <NavLinks />
 */
export function NavLinks() {
  const pathname = usePathname();

  return (
    <div className="ml-auto flex gap-5 font-mono text-xs leading-none tracking-[0.01em]">
      {LINKS.map(({ href, label }) => {
        const current = pathname === href;
        return (
          <IntentLink
            key={href}
            href={href}
            eager
            aria-current={current ? "page" : undefined}
            className={cn(
              "py-1.5 text-ink-2 no-underline hover:text-ink",
              current && "hand-mark hand-nav nav-on text-ink",
            )}
          >
            {label}
          </IntentLink>
        );
      })}
    </div>
  );
}
