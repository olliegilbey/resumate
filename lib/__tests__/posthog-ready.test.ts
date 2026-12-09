/**
 * Tests for the visitor ids the browser sends with its own API calls.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { PostHog } from "posthog-js";

/** A started client that knows its ids. */
const started = (ids: { distinct?: string; session?: string }) =>
  ({
    get_distinct_id: () => ids.distinct,
    get_session_id: () => ids.session,
  }) as unknown as PostHog;

/** A fresh copy of the module, with a key set so a start is pending. */
const load = async () => {
  vi.resetModules();
  return import("../posthog-ready");
};

describe("visitor ids for API calls", () => {
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test"));
  afterEach(() => vi.unstubAllEnvs());

  it("sends nothing before PostHog has started", async () => {
    const { visitorHeaders, visitorQuery } = await load();

    expect(visitorHeaders()).toEqual({});
    expect(visitorQuery()).toBe("");
  });

  it("sends both ids as headers once PostHog has started", async () => {
    const { markPostHogReady, visitorHeaders } = await load();
    markPostHogReady(started({ distinct: "visitor-1234", session: "session-5678" }));

    expect(visitorHeaders()).toEqual({
      "x-ph-distinct-id": "visitor-1234",
      "x-ph-session-id": "session-5678",
    });
  });

  it("gives the ids as query parts, for a request made by a link", async () => {
    const { markPostHogReady, visitorQuery } = await load();
    markPostHogReady(started({ distinct: "visitor 1234", session: "session-5678" }));

    expect(visitorQuery()).toBe("&ph_did=visitor%201234&ph_sid=session-5678");
  });

  it("leaves out an id PostHog does not have", async () => {
    const { markPostHogReady, visitorHeaders } = await load();
    markPostHogReady(started({ distinct: "visitor-1234" }));

    expect(visitorHeaders()).toEqual({ "x-ph-distinct-id": "visitor-1234" });
  });

  it("sends nothing, and does not throw, when the client cannot give its ids", async () => {
    const { markPostHogReady, visitorHeaders, visitorQuery } = await load();
    markPostHogReady({} as unknown as PostHog);

    expect(visitorHeaders()).toEqual({});
    expect(visitorQuery()).toBe("");
  });
});
