"use client";

/**
 * IntentLink: a Next `Link` that fetches its page on intent, not on sight.
 *
 * A plain `Link` prefetches every page it points at as soon as it scrolls
 * into view. On a page with a nav and a route card that is every page of the
 * site: about 70 KB of server payload and script on each first load, most of
 * it never used. This link starts with prefetching off and turns it on at the
 * first sign the reader means to follow it: the pointer enters it, a finger
 * lands on it, or it takes keyboard focus. The fetch then runs as Next's own
 * prefetch, so a click a moment later still lands at once.
 *
 * @module components/ui/IntentLink
 */
import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Props for {@link IntentLink}: those of Next's `Link`, less `prefetch`, which
 * the link manages.
 *
 * @example
 * const props: IntentLinkProps = { href: "/videos", className: "nav" };
 */
export type IntentLinkProps = Omit<ComponentProps<typeof Link>, "prefetch">;

/**
 * An internal link that prefetches on hover, touch or focus.
 *
 * @example
 * <IntentLink href="/resume/view">experience</IntentLink>
 */
export function IntentLink({ onMouseEnter, onTouchStart, onFocus, ...props }: IntentLinkProps) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      {...props}
      // `null` is Next's default ("auto"): from here on, the link prefetches as usual.
      prefetch={intent ? null : false}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
      onFocus={(event) => {
        setIntent(true);
        onFocus?.(event);
      }}
    />
  );
}
