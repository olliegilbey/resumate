/**
 * Tests for reading PostHog's visitor ids from a request, so a server event
 * lands on the same visitor and visit as that reader's browser events.
 */

import { describe, it, expect } from "vitest";

import { visitorFrom } from "../analytics/visitor";

const DISTINCT = "0196f1c2-7a3b-7c4d-8e5f-0123456789ab";
const SESSION = "0196f1c3-1111-7222-8333-444455556666";

/** A request to the site with the given headers and query. */
const request = (headers: Record<string, string> = {}, query = "") =>
  new Request(`https://ollie.gg/api/resume/select${query}`, { headers });

describe("visitorFrom", () => {
  it("reads both ids from the headers", () => {
    expect(
      visitorFrom(request({ "x-ph-distinct-id": DISTINCT, "x-ph-session-id": SESSION })),
    ).toEqual({ distinctId: DISTINCT, props: { $session_id: SESSION } });
  });

  it("reads both ids from the query when a link, not a fetch, makes the request", () => {
    expect(visitorFrom(request({}, `?token=abc&ph_did=${DISTINCT}&ph_sid=${SESSION}`))).toEqual({
      distinctId: DISTINCT,
      props: { $session_id: SESSION },
    });
  });

  it("gives nothing when the browser sent no ids", () => {
    expect(visitorFrom(request())).toEqual({ distinctId: undefined, props: {} });
  });

  it("gives the one id that was sent", () => {
    expect(visitorFrom(request({ "x-ph-distinct-id": DISTINCT }))).toEqual({
      distinctId: DISTINCT,
      props: {},
    });
  });

  it.each(["", "short", "a".repeat(65), "has spaces in it", "<script>alert(1)</script>"])(
    "drops an id that is not shaped like one (%s)",
    (bad) => {
      expect(visitorFrom(request({ "x-ph-distinct-id": bad, "x-ph-session-id": bad }))).toEqual({
        distinctId: undefined,
        props: {},
      });
    },
  );
});
