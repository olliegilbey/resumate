/**
 * Tests for outbound link tracking: what is recorded when a reader follows a
 * link that leaves the site, and what is held back.
 */

import { describe, it, expect } from "vitest";

import { describeOutboundLink } from "../analytics/outbound-links";

/** An anchor as it stands in a page served from `https://ollie.gg`. */
const anchor = (href: string, text = "A link", label?: string) => {
  const a = document.createElement("a");
  a.setAttribute("href", href);
  a.textContent = text;
  if (label) a.setAttribute("aria-label", label);
  return a;
};

const SITE = "ollie.gg";

describe("describeOutboundLink", () => {
  it("records the host, the address without its query, and the words of a web link", () => {
    expect(
      describeOutboundLink(
        anchor("https://github.com/example/repo?tab=readme#top", "GitHub"),
        SITE,
      ),
    ).toEqual({
      link_type: "web",
      link_host: "github.com",
      link_url: "https://github.com/example/repo",
      link_text: "GitHub",
    });
  });

  it("records nothing for a link that stays on the site", () => {
    expect(describeOutboundLink(anchor("https://ollie.gg/resume"), SITE)).toBeNull();
    expect(describeOutboundLink(anchor("/resume/view"), window.location.host)).toBeNull();
    expect(describeOutboundLink(anchor("#top"), window.location.host)).toBeNull();
  });

  it("records nothing for an address it cannot read or a kind it does not know", () => {
    expect(describeOutboundLink(anchor("https://"), SITE)).toBeNull();
    expect(describeOutboundLink(anchor("javascript:void(0)"), SITE)).toBeNull();
  });

  it.each([
    ["mailto:someone@example.com?subject=Hi", "email"],
    ["tel:+15550100200", "phone"],
    ["sms:+15550100200?body=Hi", "sms"],
  ])("records only the kind of %s, never the address", (href, kind) => {
    expect(describeOutboundLink(anchor(href, "Email me"), SITE)).toEqual({
      link_type: kind,
      link_text: "Email me",
    });
  });

  it("holds back a web address that carries a phone number", () => {
    expect(
      describeOutboundLink(anchor("https://wa.me/15550100200?text=Hi", "Message me"), SITE),
    ).toEqual({ link_type: "web", link_host: "wa.me", link_text: "Message me" });
  });

  it("holds back a web address that carries an email address", () => {
    const described = describeOutboundLink(anchor("https://example.com/u/me@example.com"), SITE);

    expect(described?.link_url).toBeUndefined();
    expect(described?.link_host).toBe("example.com");
  });

  it("holds back link words that are a phone number or an email address", () => {
    expect(describeOutboundLink(anchor("mailto:me@example.com", "me@example.com"), SITE)).toEqual({
      link_type: "email",
    });
    expect(describeOutboundLink(anchor("tel:+15550100200", "+1 555 010 0200"), SITE)).toEqual({
      link_type: "phone",
    });
  });

  it("tidies the words: one space between them, 80 characters at most", () => {
    const described = describeOutboundLink(
      anchor("https://example.com/", `  Read\n   the ${"long ".repeat(40)}`),
      SITE,
    );

    expect(described?.link_text?.startsWith("Read the long long")).toBe(true);
    expect(described?.link_text).toHaveLength(80);
  });

  it("uses the label of a link that has no words, such as an icon", () => {
    expect(
      describeOutboundLink(anchor("https://linkedin.com/in/example", "", "LinkedIn"), SITE),
    ).toMatchObject({ link_text: "LinkedIn" });
  });
});
