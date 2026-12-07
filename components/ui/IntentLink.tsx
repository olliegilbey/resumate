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
 * A finger gives no warning: touch and tap are one act, so on a phone that
 * head start was nothing, and a page change waited 200 to 400ms. An `eager`
 * link (the nav's) therefore also turns prefetching on at the reader's first
 * act anywhere on the page: a tap, a key, a scroll, a pointer move. A page
 * nobody touches (a crawler, a lab test, a tab left in the background) still
 * fetches nothing, and neither does a reader who asked to save data.
 *
 * @module components/ui/IntentLink
 */
import Link from "next/link";
import { useState, useSyncExternalStore, type ComponentProps } from "react";

/** The reader's first acts on a page. */
const ACTS = ["pointerdown", "pointermove", "touchstart", "keydown", "scroll"] as const;
/** Whether the reader has acted on this page load, and who wants to know. */
let engaged = false;
const waiting = new Set<() => void>();

const engage = () => {
  engaged = true;
  for (const act of ACTS) removeEventListener(act, engage);
  for (const tell of waiting) tell();
};

const subscribe = (tell: () => void) => {
  const saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
  if (!engaged && !saver && !waiting.size)
    for (const act of ACTS) addEventListener(act, engage, { passive: true });
  waiting.add(tell);
  return () => void waiting.delete(tell);
};

/**
 * Whether the reader has acted on this page yet. False on the server and until
 * the first tap, key, scroll or pointer move; always false with Save-Data on.
 *
 * @example
 * const engaged = useEngaged(); // false, then true after the first scroll
 */
export function useEngaged(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => engaged,
    () => false,
  );
}

/**
 * Props for {@link IntentLink}: those of Next's `Link`, less `prefetch`, which
 * the link manages, plus `eager`.
 *
 * @example
 * const props: IntentLinkProps = { href: "/videos", className: "nav", eager: true };
 */
export type IntentLinkProps = Omit<ComponentProps<typeof Link>, "prefetch"> & {
  /** Also prefetch at the reader's first act anywhere on the page. For the few links most followed. */
  eager?: boolean;
};

/**
 * An internal link that prefetches on hover, touch or focus; with `eager`,
 * also at the reader's first act on the page.
 *
 * @example
 * <IntentLink href="/resume/view">experience</IntentLink>
 * <IntentLink href="/resume" eager>resume</IntentLink>
 */
export function IntentLink({
  onMouseEnter,
  onTouchStart,
  onFocus,
  eager,
  ...props
}: IntentLinkProps) {
  const [meant, setIntent] = useState(false),
    acted = useEngaged(),
    intent = meant || (eager && acted);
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
