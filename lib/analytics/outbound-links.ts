/**
 * Outbound link tracking: one `outbound_link_clicked` event when a reader
 * follows a link that leaves the site.
 *
 * Page views cover links inside the site. Autocapture is off, so without this
 * a click to GitHub, LinkedIn or a found-page contact button leaves no trace.
 * One listener on the document covers every link, present and future.
 *
 * Contact details are never recorded. An email, phone or text link gives only
 * its kind. A web address or link words that hold an `@` or a phone number
 * are left out.
 *
 * @module lib/analytics/outbound-links
 */

import { ANALYTICS_EVENTS, getClientEnvironmentContext } from "@/lib/analytics/events";
import { sendWhenPostHogReady } from "@/lib/posthog-ready";

/** What kind of link was followed. */
export type OutboundLinkType = "web" | "email" | "phone" | "sms";

/** Properties of `outbound_link_clicked`. */
export interface OutboundLinkClickedProperties {
  link_type: OutboundLinkType;
  /** The site the link goes to, such as `github.com`. Web links only. */
  link_host?: string;
  /** The address without its query or fragment. Web links only. */
  link_url?: string;
  /** The link's words, or its label when it has none. 80 characters at most. */
  link_text?: string;
}

/** The kinds of link that are not web addresses, by URL scheme. */
const KIND_BY_SCHEME: Record<string, OutboundLinkType> = {
  "mailto:": "email",
  "tel:": "phone",
  "sms:": "sms",
};

/** The longest link text recorded. */
const MAX_TEXT = 80;

/** Whether `text` may hold an email address or a phone number (7 digits or more). */
function holdsContact(text: string): boolean {
  return text.includes("@") || text.replace(/\D/g, "").length >= 7;
}

/** `href` as a URL, or `null` when it cannot be read. */
function parse(href: string): URL | null {
  try {
    return new URL(href);
  } catch {
    return null;
  }
}

/** The link's words on one line, or its label, cut to {@link MAX_TEXT}. */
function linkText(anchor: HTMLAnchorElement): string | undefined {
  const words = (anchor.textContent ?? "").replace(/\s+/g, " ").trim();
  const text = (words || anchor.getAttribute("aria-label") || "").slice(0, MAX_TEXT);
  return text && !holdsContact(text) ? text : undefined;
}

/**
 * Describe a link for `outbound_link_clicked`, or say it is not outbound.
 *
 * @param anchor The link that was followed.
 * @param siteHost This site's host, such as `ollie.gg`.
 * @returns The event properties, or `null` for a link that stays on the site
 *   or cannot be read.
 * @example
 * describeOutboundLink(githubLink, "ollie.gg");
 * // { link_type: "web", link_host: "github.com", link_url: "https://github.com/me", link_text: "GitHub" }
 * describeOutboundLink(emailLink, "ollie.gg"); // { link_type: "email", link_text: "Email me" }
 * describeOutboundLink(resumeLink, "ollie.gg"); // null
 */
export function describeOutboundLink(
  anchor: HTMLAnchorElement,
  siteHost: string,
): OutboundLinkClickedProperties | null {
  const url = parse(anchor.href);
  if (!url) return null;
  const text = linkText(anchor);
  const withText = text ? { link_text: text } : {};

  const kind = KIND_BY_SCHEME[url.protocol];
  if (kind) return { link_type: kind, ...withText };

  const isWeb = url.protocol === "https:" || url.protocol === "http:";
  if (!isWeb || url.host === siteHost) return null;

  const address = `${url.origin}${url.pathname}`;
  return {
    link_type: "web",
    link_host: url.host,
    ...(holdsContact(url.pathname) ? {} : { link_url: address }),
    ...withText,
  };
}

/**
 * Start recording outbound link clicks on this page. Listens on the document,
 * so it covers links added later. A middle click counts: it opens the link in
 * a new tab.
 *
 * @returns A function that stops the recording.
 * @example
 * useEffect(() => watchOutboundLinks(), []);
 */
export function watchOutboundLinks(): () => void {
  const onClick = (event: MouseEvent) => {
    // `click` is the main button; `auxclick` is any other, and only the middle one follows a link.
    if (event.type === "auxclick" && event.button !== 1) return;
    const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(anchor instanceof HTMLAnchorElement)) return;
    const properties = describeOutboundLink(anchor, window.location.host);
    if (!properties) return;
    sendWhenPostHogReady((client) =>
      client.capture(ANALYTICS_EVENTS.OUTBOUND_LINK_CLICKED, {
        ...getClientEnvironmentContext(),
        ...properties,
      }),
    );
  };

  document.addEventListener("click", onClick, true);
  document.addEventListener("auxclick", onClick, true);
  return () => {
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("auxclick", onClick, true);
  };
}
