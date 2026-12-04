import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";

/** Parse a JSON object body, or `null` when it is not JSON. */
function parseJsonObject(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Give every Turnstile token this page sends to the site its own value.
 *
 * Cloudflare's always-pass test keys hand out the same dummy token every time,
 * and each API route remembers used tokens to block replays. So the second
 * visitor in a run (the other project, or a second test) is refused with "Token
 * already used". Cloudflare's test secret accepts any token, so rewriting it
 * in flight keeps real server-side verification working without changing the
 * site. It uses `fallback`, so `support/test.ts` still adds its `x-real-ip`.
 *
 * @param page - The page whose requests to `/api/contact-card`, `/api/resume/select`
 *   and `/api/found` get a fresh token.
 *
 * @example
 * await freshTurnstileTokens(page);
 * await page.goto("/");
 */
export async function freshTurnstileTokens(page: Page): Promise<void> {
  await page.route(/\/api\/(contact-card|resume\/select|found)(\?|$)/, async (route) => {
    const request = route.request();
    const fresh = `e2e-${randomUUID()}`;
    const url = new URL(request.url());
    if (url.searchParams.has("token")) {
      url.searchParams.set("token", fresh);
      return route.fallback({ url: url.toString() });
    }
    const raw = request.postData();
    if (raw) {
      const body = parseJsonObject(raw);
      if (!body) return route.fallback();
      const swapped = Object.fromEntries(
        Object.entries(body).map(([key, value]) => [
          key,
          key === "token" || key === "turnstileToken" ? fresh : value,
        ]),
      );
      return route.fallback({ postData: JSON.stringify(swapped) });
    }
    return route.fallback();
  });
}
