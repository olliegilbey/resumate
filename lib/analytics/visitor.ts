/**
 * PostHog's visitor ids, carried from the browser to the server.
 *
 * The browser knows two ids: one for the visitor and one for the visit. It
 * sends both with its own API calls. A server event that uses them lands on
 * the same visitor and the same visit as that reader's page views and replay.
 * Without them a server event stands alone.
 *
 * The names live here so the browser and the server share them.
 *
 * @module lib/analytics/visitor
 */

/** Request headers the browser sets on its `fetch` calls. */
export const VISITOR_HEADERS = {
  distinctId: "x-ph-distinct-id",
  sessionId: "x-ph-session-id",
} as const;

/** Query names, for a request a link makes: a link cannot set headers. */
export const VISITOR_PARAMS = {
  distinctId: "ph_did",
  sessionId: "ph_sid",
} as const;

/** Who made a request, as far as the browser said. */
export interface Visitor {
  /** PostHog's id for the visitor. Use it as the event's distinct id. */
  distinctId: string | undefined;
  /** Properties to spread into the event: `$session_id` when the visit is known. */
  props: { $session_id?: string };
}

/** An id is letters, digits, `_` and `-`, 8 to 64 long. Anything else is dropped. */
const ID_SHAPE = /^[\w-]{8,64}$/;

/** `value` if it is shaped like an id, else nothing. */
function asId(value: string | null): string | undefined {
  return value && ID_SHAPE.test(value) ? value : undefined;
}

/**
 * Read the visitor ids a browser sent with a request: from the headers, or
 * from the query when a link made the request. The ids come from the reader's
 * browser, so they are checked for shape and never trusted for more than
 * grouping events.
 *
 * @param request The incoming request.
 * @returns The visitor id, and the event properties that tie in the visit.
 * @example
 * const who = visitorFrom(request);
 * await captureEvent(who.distinctId ?? clientIP, "resume_prepared", { ...props, ...who.props });
 */
export function visitorFrom(request: Request): Visitor {
  const query = new URL(request.url).searchParams;
  const read = (key: keyof typeof VISITOR_HEADERS) =>
    asId(request.headers.get(VISITOR_HEADERS[key])) ?? asId(query.get(VISITOR_PARAMS[key]));

  const sessionId = read("sessionId");
  return { distinctId: read("distinctId"), props: sessionId ? { $session_id: sessionId } : {} };
}
