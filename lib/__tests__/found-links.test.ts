import { describe, it, expect } from "vitest";

import {
  buildFoundLinks,
  canonicalFoundPath,
  foundEmailAddress,
  foundMessage,
  sanitizeItem,
} from "../found-links";

describe("sanitizeItem", () => {
  it("keeps a plain item name", () => {
    expect(sanitizeItem("jacket")).toBe("jacket");
  });

  it("turns hyphens and underscores into spaces so slugs read as words", () => {
    expect(sanitizeItem("laptop-bag")).toBe("laptop bag");
    expect(sanitizeItem("ski_helmet")).toBe("ski helmet");
  });

  it("strips characters that are not letters, digits or spaces", () => {
    expect(sanitizeItem("<script>keys</script>")).toBe("scriptkeysscript");
  });

  it("caps the length at 30 characters", () => {
    expect(sanitizeItem("a".repeat(80))).toHaveLength(30);
  });

  it("returns null for empty, blank or non-string input", () => {
    expect(sanitizeItem("")).toBeNull();
    expect(sanitizeItem("   ")).toBeNull();
    expect(sanitizeItem("!!!")).toBeNull();
    expect(sanitizeItem(undefined)).toBeNull();
    expect(sanitizeItem(["jacket"])).toBeNull();
  });
});

describe("foundEmailAddress", () => {
  it("builds the found@ alias from a bare domain", () => {
    expect(foundEmailAddress("example.com")).toBe("found@example.com");
  });

  it("drops the protocol, www prefix and any path", () => {
    expect(foundEmailAddress("https://www.example.com/about")).toBe("found@example.com");
  });
});

describe("foundMessage", () => {
  it("names the item when one is known", () => {
    expect(foundMessage({ name: "Sam", item: "jacket" })).toBe("Hey Sam, I found your jacket. ");
  });

  it("leaves room for the finder to say what they found otherwise", () => {
    expect(foundMessage({ name: "Sam", item: null })).toBe("Hey Sam, I found something of yours: ");
  });
});

describe("buildFoundLinks", () => {
  const links = buildFoundLinks({
    name: "Sam",
    phone: "+1 (234) 567-890",
    email: "found@example.com",
    item: "jacket",
  });

  it("builds a WhatsApp deep link with digits only and the prefilled message", () => {
    expect(links.whatsapp).toBe(
      "https://wa.me/1234567890?text=Hey%20Sam%2C%20I%20found%20your%20jacket.%20",
    );
  });

  it("builds an SMS link that prefills the body on both iOS and Android", () => {
    expect(links.sms).toBe("sms:+1234567890?&body=Hey%20Sam%2C%20I%20found%20your%20jacket.%20");
  });

  it("builds a mailto link with a subject and the prefilled body", () => {
    expect(links.email).toBe(
      "mailto:found@example.com?subject=Found%3A%20your%20jacket&body=Hey%20Sam%2C%20I%20found%20your%20jacket.%20",
    );
  });

  it("uses a generic subject when the item is unknown", () => {
    const generic = buildFoundLinks({
      name: "Sam",
      phone: "+1234567890",
      email: "found@example.com",
      item: null,
    });
    expect(generic.email).toContain("subject=Found%3A%20something%20of%20yours");
    expect(generic.whatsapp).toContain("something%20of%20yours");
  });
});

describe("canonicalFoundPath", () => {
  it("leaves the canonical path alone", () => {
    expect(canonicalFoundPath("/found")).toBeNull();
    expect(canonicalFoundPath("/found/jacket")).toBeNull();
  });

  it("lowercases an uppercase path, as produced by compact QR codes", () => {
    expect(canonicalFoundPath("/FOUND")).toBe("/found");
    expect(canonicalFoundPath("/FOUND/JACKET")).toBe("/found/jacket");
  });

  it("maps the spellings a finder might guess onto /found", () => {
    expect(canonicalFoundPath("/lost")).toBe("/found");
    expect(canonicalFoundPath("/if-found")).toBe("/found");
    expect(canonicalFoundPath("/iffound")).toBe("/found");
    expect(canonicalFoundPath("/Lost/keys")).toBe("/found/keys");
  });

  it("ignores unrelated paths, including ones that merely start with 'found'", () => {
    expect(canonicalFoundPath("/")).toBeNull();
    expect(canonicalFoundPath("/resume")).toBeNull();
    expect(canonicalFoundPath("/foundation")).toBeNull();
    expect(canonicalFoundPath("/api/found")).toBeNull();
  });
});
