"use client";

/**
 * PostHog provider + generic `useTrackEvent` hook.
 *
 * Starts the PostHog browser SDK (via the proxy path) and exposes a single
 * typed `useTrackEvent` helper for ad-hoc captures. The SDK is imported and
 * started once the page is idle, so it is not in the page's first download;
 * captures made before then wait in the queue in `lib/posthog-ready.ts`. Product funnel hooks (`usePostHogResume`,
 * `usePostHogContactCard`) live in `lib/posthog-hooks.tsx`; event type
 * definitions live in `lib/posthog-events.ts`.
 *
 * @module lib/posthog-client
 */

import { useEffect, useCallback, useMemo } from "react";

import { getClientEnvironmentContext } from "@/lib/analytics/events";
import { watchOutboundLinks } from "@/lib/analytics/outbound-links";
import { markPostHogReady, sendWhenPostHogReady } from "@/lib/posthog-ready";
import type {
  AIProvider,
  CancelStage,
  DownloadType,
  ErrorCategory,
  ErrorStage,
  GenerationMethod,
} from "@/lib/analytics/events";
import type { ClientAnalyticsEvent, EventProperties } from "@/lib/posthog-events";

// Re-export enum-shaped types for consumers
export type { DownloadType, GenerationMethod, AIProvider, ErrorStage, ErrorCategory, CancelStage };

// Re-export client event types so existing imports from this module keep working
export type {
  ClientAnalyticsEvent,
  TagFilterChangedProperties,
  SearchPerformedProperties,
  ContactCardInitiatedProperties,
  ContactCardVerifiedProperties,
  ContactCardDownloadedProperties,
  ContactCardErrorProperties,
  ContactCardCancelledProperties,
  ResumeInitiatedProperties,
  ResumeVerifiedProperties,
  ResumeCompiledProperties,
  ResumeDownloadedProperties,
  ResumeErrorProperties,
  ResumeCancelledProperties,
} from "@/lib/posthog-events";

// Re-export funnel hooks so existing imports from this module keep working
export { usePostHogResume, usePostHogContactCard } from "@/lib/posthog-hooks";

/**
 * Hook for tracking client-side analytics events.
 * Events go direct to PostHog via Next.js proxy (/api/_lib).
 * Automatically injects environment context (env, source, is_server).
 * Events tracked before PostHog has started are sent once it has.
 * Without a key (local dev, tests, the e2e build) events are dropped.
 *
 * @returns A typed `track(event, properties)` function.
 *
 * @example
 * const track = useTrackEvent();
 * track("search_performed", { query: "rust", result_count: 3 });
 */
export function useTrackEvent() {
  const envContext = useMemo(() => getClientEnvironmentContext(), []);

  return useCallback(
    <E extends ClientAnalyticsEvent>(event: E, properties: EventProperties[E]) => {
      sendWhenPostHogReady((client) => client.capture(event, { ...envContext, ...properties }));
    },
    [envContext],
  );
}

/**
 * The longest PostHog waits to start: the idle callback's timeout, and the
 * delay used where the browser has no `requestIdleCallback`.
 */
const IDLE_FALLBACK_MS = 2000;

/**
 * Runs `start` once the page is idle, or after {@link IDLE_FALLBACK_MS} at
 * most: on `requestIdleCallback` with that timeout, or on a timer where it is
 * missing (Safari).
 *
 * @returns A function that cancels the pending start.
 */
function whenIdle(start: () => void): () => void {
  if (typeof globalThis.requestIdleCallback === "function") {
    const id = globalThis.requestIdleCallback(start, { timeout: IDLE_FALLBACK_MS });
    return () => globalThis.cancelIdleCallback?.(id);
  }
  const id = setTimeout(start, IDLE_FALLBACK_MS);
  return () => clearTimeout(id);
}

/**
 * Drops the one error that is browser noise, not a fault: Chrome reports
 * "ResizeObserver loop completed with undelivered notifications" as an
 * unhandled error whenever a resize callback changes layout, and the page
 * works on. Every other event passes unchanged.
 *
 * @param event - An event about to be sent, or `null` if already dropped.
 * @returns The event, or `null` to drop it.
 *
 * @example
 * posthog.init(key, { capture_exceptions: true, before_send: dropBrowserNoise });
 */
export function dropBrowserNoise<E extends { event: string; properties?: unknown } | null>(
  event: E,
): E | null {
  if (event?.event !== "$exception") return event;
  return JSON.stringify(event.properties ?? {}).includes("ResizeObserver loop") ? null : event;
}

/**
 * Imports the PostHog SDK, starts it, and hands it the queued sends. If the
 * import or `init` fails, the queue is dropped.
 *
 * @param key - The public project key.
 */
async function startPostHog(key: string): Promise<void> {
  try {
    const { default: posthog } = await import("posthog-js");
    posthog.init(key, {
      api_host: "/api/_lib",
      ui_host: "https://eu.posthog.com",
      person_profiles: "identified_only",
      defaults: "2025-05-24",
      autocapture: false, // Explicit events only - no input/click noise
      // A page view on load and on every in-site navigation. `true` would count the landing
      // page only: the site moves between pages without a full load.
      capture_pageview: "history_change",
      capture_pageleave: true,
      // Unhandled errors and promise rejections, as `$exception`. Its script (4 KB gzipped) is
      // fetched after init.
      capture_exceptions: true,
      before_send: dropBrowserNoise,
      // Extras this site never uses, each a script fetched after init: surveys (51 KB) and
      // dead-click capture (9 KB). Session replay and web vitals stay on.
      disable_surveys: true,
      capture_dead_clicks: false,
      debug: process.env.NODE_ENV === "development",
    });
    markPostHogReady(posthog);
  } catch (error) {
    console.error("[PostHog] Init failed:", error);
    markPostHogReady(null);
  }
}

/**
 * Starts PostHog once the page is idle, and renders its children unchanged.
 *
 * The SDK is a dynamic import made at that point, so it stays out of the
 * page's first download and off the first paint; events tracked before then
 * are queued and sent after it. Does nothing when the public key is missing,
 * so local dev without PostHog keeps rendering fine.
 *
 * @example
 * <PostHogProvider>
 *   <App />
 * </PostHogProvider>
 */
export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;

  useEffect(() => {
    // Guard: Skip init if key is missing (local/dev envs)
    if (!posthogKey) {
      console.warn("[PostHog] Key missing, analytics disabled");
      return;
    }
    // Clicks are watched from mount: one made before the SDK starts waits in the queue.
    const stopWatching = watchOutboundLinks();
    const cancelStart = whenIdle(() => void startPostHog(posthogKey));
    return () => {
      stopWatching();
      cancelStart();
    };
  }, [posthogKey]);

  return <>{children}</>;
}
