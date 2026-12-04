/**
 * Server-side Cloudflare Turnstile verification.
 *
 * @module lib/turnstile
 */

/** Cloudflare endpoint that validates a Turnstile token. */
const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** The part of Cloudflare's siteverify response this app reads. */
interface TurnstileVerifyResponse {
  success: boolean;
  "error-codes"?: string[];
}

/**
 * Check a Turnstile token with Cloudflare.
 *
 * Fails closed: a missing secret key, a network error or a malformed reply
 * all count as "not verified". Cloudflare itself rejects a token that was
 * already redeemed, so a token works once.
 *
 * @param token - Token produced by the Turnstile widget in the browser.
 * @returns `true` only when Cloudflare confirms the token.
 *
 * @example
 * if (!(await verifyTurnstileToken(token))) {
 *   return new NextResponse("Verification failed", { status: 403 });
 * }
 */
export async function verifyTurnstileToken(token: string): Promise<boolean> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (!secretKey) {
    console.error("TURNSTILE_SECRET_KEY not configured");
    return false;
  }

  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: secretKey, response: token }),
    });
    const data = (await response.json()) as TurnstileVerifyResponse;
    return data.success === true;
  } catch (error) {
    console.error("Turnstile verification error:", error);
    return false;
  }
}
