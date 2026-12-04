"use client";

/**
 * PostHog provider + generic `useTrackEvent` hook.
 *
 * Wires the PostHog browser SDK into the React tree via the proxy path and
 * exposes a single typed `useTrackEvent` helper for ad-hoc captures. PostHog
 * starts once the page is idle; captures made before then wait in the queue
 * in `lib/posthog-ready.ts`. Product funnel hooks (`usePostHogResume`,
 * `usePostHogContactCard`) live in `lib/posthog-hooks.tsx`; event type
 * definitions live in `lib/posthog-events.ts`.
 *
 * @module lib/posthog-client
 */

import posthog from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";
import { useEffect, useCallback, useMemo } from "react";

import { getClientEnvironmentContext } from "@/lib/analytics/events";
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
 * Gracefully handles missing PostHog (dev without key).
 *
 * @returns A typed `track(event, properties)` function.
 *
 * @example
 * const track = useTrackEvent();
 * track("search_performed", { query: "rust", result_count: 3 });
 */
export function useTrackEvent() {
  const posthogClient = usePostHog();
  const envContext = useMemo(() => getClientEnvironmentContext(), []);

  return useCallback(
    <E extends ClientAnalyticsEvent>(event: E, properties: EventProperties[E]) => {
      sendWhenPostHogReady(() => posthogClient?.capture(event, { ...envContext, ...properties }));
    },
    [posthogClient, envContext],
  );
}

/** Delay before PostHog starts when the browser has no `requestIdleCallback`. */
const IDLE_FALLBACK_MS = 2000;

/**
 * Runs `start` once the page is idle: on `requestIdleCallback`, or after
 * {@link IDLE_FALLBACK_MS} where that is missing (Safari).
 *
 * @returns A function that cancels the pending start.
 */
function whenIdle(start: () => void): () => void {
  if (typeof globalThis.requestIdleCallback === "function") {
    const id = globalThis.requestIdleCallback(start);
    return () => globalThis.cancelIdleCallback?.(id);
  }
  const id = setTimeout(start, IDLE_FALLBACK_MS);
  return () => clearTimeout(id);
}

/**
 * React context provider that initialises PostHog and wraps children.
 *
 * PostHog starts once the page is idle, so its script work stays off the
 * first paint; events tracked before then are queued and sent after it.
 * Skips initialisation (and the underlying provider) when the public key is
 * missing so local dev without PostHog keeps rendering fine.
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

    return whenIdle(() => {
      try {
        posthog.init(posthogKey, {
          api_host: "/api/_lib",
          ui_host: "https://eu.posthog.com",
          person_profiles: "identified_only",
          defaults: "2025-05-24",
          autocapture: false, // Explicit events only - no input/click noise
          capture_pageview: true,
          capture_pageleave: true,
          debug: process.env.NODE_ENV === "development",
        });
      } catch (error) {
        console.error("[PostHog] Init failed:", error);
      }
      // Send the queue even if init failed: the SDK then drops each capture,
      // which is what it would have done without the queue.
      markPostHogReady();
    });
  }, [posthogKey]);

  // Skip provider wrapper if key is missing
  if (!posthogKey) {
    return <>{children}</>;
  }

  return <PHProvider client={posthog}>{children}</PHProvider>;
}
