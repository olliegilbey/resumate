import { NextRequest, NextResponse } from "next/server";

import resumeData from "@/data/resume-data.json";
import { ANALYTICS_EVENTS } from "@/lib/analytics/events";
import { visitorFrom } from "@/lib/analytics/visitor";
import { buildFoundLinks, foundEmailAddress, sanitizeItem } from "@/lib/found-links";
import { captureEvent, flushEvents } from "@/lib/posthog-server";
import { checkRateLimit, getClientIP } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";

/**
 * POST /api/found — contact deep links for someone who found a tagged item.
 *
 * Trades a Turnstile token for WhatsApp, SMS and email links with the
 * "I found it" message already written. The phone number lives in a
 * server-only env var and is only embedded in a link after verification.
 *
 * Request body: `{ token: string, item?: string }`
 * Response body: `{ whatsapp: string, sms: string, email: string }`
 *
 * @module app/api/found/route
 */

/** A finder may retry a few times; a scraper gets stopped early. */
const RATE_LIMIT = { limit: 10, window: 60 * 60 * 1000 };

/** Shape of the JSON body this route accepts. */
interface FoundRequestBody {
  token?: unknown;
  item?: unknown;
}

/**
 * Parse the request body, tolerating anything that is not a JSON object.
 */
async function readBody(request: NextRequest): Promise<FoundRequestBody> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null ? (body as FoundRequestBody) : {};
  } catch {
    return {};
  }
}

/**
 * Pick the address the email link writes to: the public `found@` alias on the
 * site's own domain, falling back to the configured contact addresses.
 */
function resolveEmail(): string | undefined {
  const website = resumeData.personal.website;
  if (website) return foundEmailAddress(website);
  return process.env.CONTACT_EMAIL_PERSONAL ?? process.env.CONTACT_EMAIL_PROFESSIONAL;
}

/**
 * Verify the finder is human, then return the prefilled contact links.
 *
 * @param request - JSON body with a Turnstile `token` and an optional `item`.
 * @returns 200 with the links, 400 without a token, 403 when verification
 *   fails, 429 when rate limited, 500 when contact details are not configured.
 *
 * @example
 * const response = await fetch("/api/found", {
 *   method: "POST",
 *   headers: { "Content-Type": "application/json" },
 *   body: JSON.stringify({ token, item: "jacket" }),
 * });
 * const { whatsapp, sms, email } = await response.json();
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const clientIP = getClientIP(request);
  const rateLimit = checkRateLimit(`found:${clientIP}`, RATE_LIMIT);
  if (!rateLimit.success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const body = await readBody(request);
  if (typeof body.token !== "string" || body.token.length === 0) {
    return NextResponse.json({ error: "Missing verification token" }, { status: 400 });
  }

  if (!(await verifyTurnstileToken(body.token))) {
    return NextResponse.json({ error: "Verification failed" }, { status: 403 });
  }

  const phone = process.env.CONTACT_PHONE;
  const email = resolveEmail();
  if (!phone || !email) {
    console.error("Contact information not configured for /api/found");
    return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
  }

  const item = sanitizeItem(body.item);
  const fullName = resumeData.personal.name ?? "";
  const name = resumeData.personal.nickname ?? fullName.trim().split(/\s+/)[0] ?? "";
  const links = buildFoundLinks({ name, phone, email, item });

  // A reveal means someone is holding a tagged item — worth knowing even if
  // they never press send. It lands on the finder's own PostHog visitor and
  // visit when the browser named them, so their next click shows beside it.
  const who = visitorFrom(request);
  await captureEvent(
    who.distinctId ?? "server:found",
    ANALYTICS_EVENTS.FOUND_CONTACT_REVEALED,
    { ...who.props, item, client_ip: clientIP },
    clientIP,
  );
  await flushEvents();

  return NextResponse.json(links, {
    headers: {
      "Cache-Control": "no-store, must-revalidate",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

/** Never prerender: every response depends on a one-time token. */
export const dynamic = "force-dynamic";
