/**
 * Link builders for the lost-and-found page (`/found`).
 *
 * A finder should be able to reach the owner in two taps: one on a button,
 * one on "send". These helpers build the deep links that open WhatsApp, SMS
 * or email with the message already written.
 *
 * Pure functions, no I/O. The phone number only ever reaches these helpers
 * on the server (see `app/api/found/route.ts`), after Turnstile verification.
 *
 * @module lib/found-links
 */

/** Longest item name accepted from the `?item=` query parameter. */
const MAX_ITEM_LENGTH = 30;

/** Deep links that open a messaging app with the "I found it" message prefilled. */
export interface FoundLinks {
  /** `https://wa.me/...` link. Opens WhatsApp on iOS and Android, WhatsApp Web on desktop. */
  whatsapp: string;
  /** `sms:` link with a prefilled body. */
  sms: string;
  /** `mailto:` link with a prefilled subject and body. */
  email: string;
}

/** Inputs for {@link buildFoundLinks}. */
export interface FoundLinkInput {
  /** Owner's first name or nickname, used in the greeting. */
  name: string;
  /** Owner's phone number in international format. Any punctuation is stripped. */
  phone: string;
  /** Address the email link writes to, e.g. the `found@` alias. */
  email: string;
  /** Sanitised item name, or `null` when the tag did not say what it is on. */
  item: string | null;
}

/**
 * Clean an item name taken from the URL (`/found?item=laptop-bag`).
 *
 * Tags and QR codes can name the thing they are attached to, so the prefilled
 * message can say "I found your jacket" and the finder types nothing. The
 * value is untrusted, so only letters, digits and spaces survive.
 *
 * @param raw - Raw query-parameter value. Anything but a string is rejected.
 * @returns The cleaned item name, or `null` when nothing usable is left.
 *
 * @example
 * sanitizeItem("laptop-bag"); // "laptop bag"
 * sanitizeItem("<b>");        // "b"
 * sanitizeItem("!!!");        // null
 */
export function sanitizeItem(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[-_]+/g, " ")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_ITEM_LENGTH)
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Build the public `found@` alias for the site's domain.
 *
 * The alias is meant to be public (it is printed on physical tags), unlike
 * the personal addresses, which stay in server-only env vars.
 *
 * @param website - Site domain or URL from the resume data.
 * @returns `found@<domain>`.
 *
 * @example
 * foundEmailAddress("https://www.example.com/about"); // "found@example.com"
 */
export function foundEmailAddress(website: string): string {
  const domain = website
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "");
  return `found@${domain}`;
}

/**
 * Write the message a finder sends.
 *
 * Ends with a trailing space so the finder's cursor is ready for the one
 * thing only they know: where the item is.
 *
 * @param params - Owner's `name` and the sanitised `item` (or `null`).
 * @returns The prefilled message text.
 *
 * @example
 * foundMessage({ name: "Sam", item: "jacket" }); // "Hey Sam, I found your jacket. "
 * foundMessage({ name: "Sam", item: null });     // "Hey Sam, I found something of yours: "
 */
export function foundMessage({ name, item }: Pick<FoundLinkInput, "name" | "item">): string {
  return item ? `Hey ${name}, I found your ${item}. ` : `Hey ${name}, I found something of yours: `;
}

/**
 * Build the WhatsApp, SMS and email deep links for a finder.
 *
 * @param input - Owner name, phone, email alias and optional item.
 * @returns One prefilled link per channel.
 *
 * @example
 * const links = buildFoundLinks({
 *   name: "Sam",
 *   phone: "+1 234 567 890",
 *   email: "found@example.com",
 *   item: "jacket",
 * });
 * links.whatsapp; // "https://wa.me/1234567890?text=Hey%20Sam%2C%20I%20found%20your%20jacket.%20"
 */
export function buildFoundLinks({ name, phone, email, item }: FoundLinkInput): FoundLinks {
  const message = encodeURIComponent(foundMessage({ name, item }));
  const subject = encodeURIComponent(item ? `Found: your ${item}` : "Found: something of yours");
  // wa.me wants the full international number as bare digits, without "+".
  const digits = phone.replace(/\D/g, "");

  return {
    whatsapp: `https://wa.me/${digits}?text=${message}`,
    // "?&body=" is the form that prefills the body on both iOS and Android.
    sms: `sms:+${digits}?&body=${message}`,
    email: `mailto:${email}?subject=${subject}&body=${message}`,
  };
}

/** First path segments that all mean "the lost-and-found page". */
const FOUND_ALIASES = new Set(["found", "lost", "if-found", "iffound"]);

/**
 * Work out whether a request path should be redirected to the canonical
 * `/found` page.
 *
 * Two cases matter. A finder may type a near-miss such as `/lost`. And a QR
 * code is smallest when its text is all uppercase, so tags may encode
 * `/FOUND/JACKET`; Next.js routes are case-sensitive, so that needs lowering.
 *
 * @param pathname - Request path, e.g. `request.nextUrl.pathname`.
 * @returns The canonical path to redirect to, or `null` to leave the request alone.
 *
 * @example
 * canonicalFoundPath("/FOUND/JACKET"); // "/found/jacket"
 * canonicalFoundPath("/lost");         // "/found"
 * canonicalFoundPath("/found");        // null
 */
export function canonicalFoundPath(pathname: string): string | null {
  const [, first = "", ...rest] = pathname.split("/");
  if (!FOUND_ALIASES.has(first.toLowerCase())) return null;
  const canonical = ["", "found", ...rest.map((segment) => segment.toLowerCase())].join("/");
  return canonical === pathname ? null : canonical;
}
