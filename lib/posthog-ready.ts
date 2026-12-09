import type { PostHog } from "posthog-js";

import { VISITOR_HEADERS, VISITOR_PARAMS } from "@/lib/analytics/visitor";

/**
 * Holds analytics sends until PostHog has started, and owns the started client.
 *
 * `PostHogProvider` imports and starts PostHog once the page is idle, so the
 * SDK is neither in the page's first download nor on the first paint. The
 * tracking hooks route each send through {@link sendWhenPostHogReady}: while a
 * start is pending it waits in a queue, and {@link markPostHogReady} hands the
 * queue the client, in order. With no key nothing ever starts, and every send
 * is dropped.
 *
 * The queue is decided at module load, before any component mounts, because
 * a child's mount effect runs before the provider's.
 *
 * @module lib/posthog-ready
 */

/**
 * One analytics send, made with the started client.
 *
 * @example
 * const send: PostHogSend = (client) => client.capture("search_performed", props);
 */
export type PostHogSend = (client: PostHog) => void;

/** Sends waiting for PostHog to start; `null` once it has (or failed), or with no key. */
// eslint-disable-next-line functional/no-let -- module state, reset once on start
let pending: PostHogSend[] | null = process.env.NEXT_PUBLIC_POSTHOG_KEY ? [] : null;

/** The started client; `null` before the start, after a failed one, or with no key. */
// eslint-disable-next-line functional/no-let -- module state, set once on start
let client: PostHog | null = null;

/**
 * Runs `send` with the client if PostHog has started, queues it while a start
 * is pending, and drops it when PostHog will never start.
 *
 * @param send - The capture call to make.
 *
 * @example
 * sendWhenPostHogReady((client) => client.capture("search_performed", props));
 */
export function sendWhenPostHogReady(send: PostHogSend): void {
  if (pending) pending.push(send);
  else if (client) send(client);
}

/**
 * Marks the start as done and sends everything queued, in order, to
 * `started`. Pass `null` when the start failed: the queue is dropped and later
 * sends are too. Calling it again does nothing more.
 *
 * @param started - The initialised client, or `null` if it could not start.
 *
 * @example
 * posthog.init(key, options);
 * markPostHogReady(posthog);
 */
export function markPostHogReady(started: PostHog | null): void {
  if (client) return;
  const queued = pending ?? [];
  pending = null;
  client = started;
  if (started) queued.forEach((send) => send(started));
}

/**
 * PostHog's ids for this visitor and this visit, once it has started. Before
 * the start, after a failed one, or with no key, there are none.
 */
function visitorIds(): { distinctId?: string; sessionId?: string } {
  if (!client) return {};
  try {
    return { distinctId: client.get_distinct_id(), sessionId: client.get_session_id() };
  } catch {
    // Analytics must never break the request it rides on.
    return {};
  }
}

/**
 * Headers that tell the server which visitor and visit a `fetch` belongs to,
 * so its server event joins this reader's browser events. Empty until PostHog
 * has started.
 *
 * @returns Zero, one or two headers to spread into a request.
 *
 * @example
 * fetch("/api/resume/select", {
 *   method: "POST",
 *   headers: { "Content-Type": "application/json", ...visitorHeaders() },
 *   body,
 * });
 */
export function visitorHeaders(): Record<string, string> {
  const { distinctId, sessionId } = visitorIds();
  return {
    ...(distinctId && { [VISITOR_HEADERS.distinctId]: distinctId }),
    ...(sessionId && { [VISITOR_HEADERS.sessionId]: sessionId }),
  };
}

/**
 * The same ids as query parts, for a request a link makes: a link cannot set
 * headers. Each part starts with `&`, so it goes after an existing query.
 *
 * @returns `""`, or parts such as `&ph_did=...&ph_sid=...`.
 *
 * @example
 * link.href = `/api/contact-card?token=${token}${visitorQuery()}`;
 */
export function visitorQuery(): string {
  const { distinctId, sessionId } = visitorIds();
  return [
    distinctId && `&${VISITOR_PARAMS.distinctId}=${encodeURIComponent(distinctId)}`,
    sessionId && `&${VISITOR_PARAMS.sessionId}=${encodeURIComponent(sessionId)}`,
  ]
    .filter(Boolean)
    .join("");
}
