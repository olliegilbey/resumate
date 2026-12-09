import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";

import { POST } from "../route";
import { setMockEnv, restoreMockEnv, clearEnvVar } from "@/lib/__tests__/helpers/mock-env";
import {
  mockTurnstileSuccess,
  mockTurnstileFailure,
  mockTurnstileNetworkError,
  restoreFetch,
} from "@/lib/__tests__/helpers/mock-fetch";
import { setupRateLimitCleanup } from "@/lib/__tests__/helpers/rate-limit-helper";
import { captureEvent } from "@/lib/posthog-server";

vi.mock("@/lib/posthog-server", () => ({
  captureEvent: vi.fn().mockResolvedValue(undefined),
  flushEvents: vi.fn().mockResolvedValue(undefined),
}));

/**
 * Tests for POST /api/found.
 *
 * The endpoint trades a Turnstile token for the finder's deep links. The
 * phone number must never leave the server without a verified token.
 */
describe("POST /api/found", () => {
  setupRateLimitCleanup();

  beforeEach(() => {
    setMockEnv();
    vi.mocked(captureEvent).mockClear();
  });

  afterEach(() => {
    restoreMockEnv();
    restoreFetch();
  });

  function makeRequest(body: unknown, ip = "203.0.113.7"): NextRequest {
    return new NextRequest("http://localhost:3000/api/found", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip },
      body: JSON.stringify(body),
    });
  }

  it("returns prefilled WhatsApp, SMS and email links for a verified token", async () => {
    mockTurnstileSuccess();

    const response = await POST(makeRequest({ token: "good-token" }));
    const json = (await response.json()) as Record<string, string>;

    expect(response.status).toBe(200);
    // Phone comes from the mocked CONTACT_PHONE env var (+1234567890).
    expect(json.whatsapp).toMatch(/^https:\/\/wa\.me\/1234567890\?text=/);
    expect(json.sms).toMatch(/^sms:\+1234567890\?&body=/);
    expect(json.email).toMatch(/^mailto:found@/);
  });

  it("names the item in the prefilled message when one is sent", async () => {
    mockTurnstileSuccess();

    const response = await POST(makeRequest({ token: "good-token", item: "laptop-bag" }));
    const json = (await response.json()) as Record<string, string>;

    expect(decodeURIComponent(json.whatsapp!)).toContain("I found your laptop bag.");
  });

  it("never caches the response", async () => {
    mockTurnstileSuccess();

    const response = await POST(makeRequest({ token: "good-token" }));

    expect(response.headers.get("Cache-Control")).toBe("no-store, must-revalidate");
  });

  it("records a server event carrying the item, so a scan shows up in analytics", async () => {
    mockTurnstileSuccess();

    await POST(makeRequest({ token: "good-token", item: "jacket" }));

    expect(captureEvent).toHaveBeenCalledWith(
      "server:found",
      "found_contact_revealed",
      expect.objectContaining({ item: "jacket" }),
      "203.0.113.7",
    );
  });

  it("lands the event on the finder's own visitor and visit when the browser names them", async () => {
    mockTurnstileSuccess();
    const request = new NextRequest("http://localhost:3000/api/found", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-real-ip": "203.0.113.7",
        "x-ph-distinct-id": "visitor-1234",
        "x-ph-session-id": "session-5678",
      },
      body: JSON.stringify({ token: "good-token", item: "jacket" }),
    });

    await POST(request);

    expect(captureEvent).toHaveBeenCalledWith(
      "visitor-1234",
      "found_contact_revealed",
      expect.objectContaining({ item: "jacket", $session_id: "session-5678" }),
      "203.0.113.7",
    );
  });

  it("returns 400 when the token is missing", async () => {
    const response = await POST(makeRequest({}));

    expect(response.status).toBe(400);
  });

  it("returns 400 when the body is not JSON", async () => {
    const request = new NextRequest("http://localhost:3000/api/found", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "not json",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
  });

  it("returns 403 and no links when Turnstile rejects the token", async () => {
    mockTurnstileFailure();

    const response = await POST(makeRequest({ token: "bad-token" }));
    const text = await response.text();

    expect(response.status).toBe(403);
    expect(text).not.toContain("1234567890");
    expect(captureEvent).not.toHaveBeenCalled();
  });

  it("returns 403 when the Turnstile API is unreachable", async () => {
    mockTurnstileNetworkError();

    const response = await POST(makeRequest({ token: "good-token" }));

    expect(response.status).toBe(403);
  });

  it("returns 500 when the phone number is not configured", async () => {
    mockTurnstileSuccess();
    clearEnvVar("CONTACT_PHONE");

    const response = await POST(makeRequest({ token: "good-token" }));

    expect(response.status).toBe(500);
  });

  it("rate limits an IP after 10 requests in an hour", async () => {
    mockTurnstileSuccess();

    // Sequential on purpose: the eleventh call must be the one that is refused.
    const statuses = await Array.from({ length: 11 }, (_, i) => i).reduce<Promise<number[]>>(
      async (previous, i) => {
        const soFar = await previous;
        const response = await POST(makeRequest({ token: `token-${i}` }, "198.51.100.9"));
        return [...soFar, response.status];
      },
      Promise.resolve([]),
    );

    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
