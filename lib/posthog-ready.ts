/**
 * Holds analytics sends until PostHog has started.
 *
 * `PostHogProvider` starts PostHog once the page is idle, so the SDK is not
 * on the first paint. The PostHog SDK drops a `capture` made before `init`,
 * so the tracking hooks route each send through {@link sendWhenPostHogReady}:
 * while a start is pending it waits in a queue, and {@link markPostHogReady}
 * sends the queue in order. With no key there is nothing to wait for, and a
 * send goes straight through (to a client that ignores it).
 *
 * The queue is decided at module load, before any component mounts, because
 * a child's mount effect runs before the provider's.
 *
 * @module lib/posthog-ready
 */

/** Sends waiting for PostHog to start; `null` once it has, or with no key. */
// eslint-disable-next-line functional/no-let -- module state, reset once on start
let pending: Array<() => void> | null = process.env.NEXT_PUBLIC_POSTHOG_KEY ? [] : null;

/**
 * Runs `send` now if PostHog has started (or will never start), else queues it
 * until {@link markPostHogReady}.
 *
 * @param send - The capture call to make.
 *
 * @example
 * sendWhenPostHogReady(() => client?.capture("search_performed", props));
 */
export function sendWhenPostHogReady(send: () => void): void {
  if (pending) pending.push(send);
  else send();
}

/**
 * Marks PostHog as started and sends everything queued, in order. Later
 * sends go straight through. Calling it again does nothing more.
 *
 * @example
 * posthog.init(key, options);
 * markPostHogReady();
 */
export function markPostHogReady(): void {
  const queued = pending ?? [];
  pending = null;
  queued.forEach((send) => send());
}
