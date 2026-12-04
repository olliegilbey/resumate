import type { Page } from "@playwright/test";

/**
 * Hosts whose frames and scripts are not the site's code. An error logged from
 * one of them (matched by the message's source URL, on the host or a subdomain)
 * is not ours to fix.
 */
const THIRD_PARTY_HOSTS = [
  "youtube.com",
  "youtube-nocookie.com",
  "ytimg.com",
  "googlevideo.com",
  "google.com",
  "gstatic.com",
  "doubleclick.net",
  "challenges.cloudflare.com",
];

/**
 * Whether a URL belongs to one of the third-party hosts.
 *
 * @param url - A resource URL, or "" when the browser gives none.
 * @returns True for a listed host or any subdomain of one.
 *
 * @example
 * isThirdParty("https://www.youtube-nocookie.com/embed/x"); // true
 * isThirdParty("http://localhost:3100/_next/app.js"); // false
 */
export function isThirdParty(url: string): boolean {
  const host = new URL(url || "about:blank", "http://x").hostname;
  return THIRD_PARTY_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/**
 * The pages every end-to-end check walks.
 *
 * @example
 * for (const route of ROUTES) await page.goto(route);
 */
export const ROUTES = ["/", "/resume", "/resume/view", "/videos", "/found/jacket"] as const;

/**
 * Collect console errors and uncaught page errors as they happen.
 *
 * Attach before navigation. The returned array is live: it keeps filling as
 * the page runs.
 *
 * Two kinds are skipped, both matched on the message's `location().url`, never
 * its text, so every other failed resource still counts:
 * - a failing resource under `/_vercel/` (Speed Insights and friends). Those
 *   paths exist only on Vercel's platform, so off-platform they 404.
 * - anything logged from a third-party host (YouTube, Google, Cloudflare
 *   Turnstile; see `isThirdParty`).
 *
 * @param page - The page to listen on.
 * @returns The live list of `console.error` texts and `pageerror` messages.
 *
 * @example
 * const errors = await collectConsoleErrors(page);
 * await page.goto("/");
 * expect(errors).toEqual([]);
 */
export async function collectConsoleErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  /* eslint-disable functional/immutable-data -- the returned array is live by design */
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const url = message.location().url;
    if (new URL(url || "about:blank", "http://x").pathname.startsWith("/_vercel/")) return;
    if (isThirdParty(url)) return;
    errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  /* eslint-enable functional/immutable-data */
  return errors;
}
