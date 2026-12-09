/**
 * Tests for what the PostHog provider turns on, and for the outbound link
 * clicks it records.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";

describe("PostHogProvider coverage", () => {
  const init = vi.fn();
  const capture = vi.fn();
  const requestIdle = vi.fn((_callback: () => void, _options?: IdleRequestOptions) => 1);

  beforeEach(() => {
    vi.resetModules();
    init.mockClear();
    capture.mockClear();
    requestIdle.mockClear();
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
    vi.stubGlobal("requestIdleCallback", requestIdle);
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    vi.doMock("posthog-js", () => ({ default: { init, capture } }));
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  /** Mounts the provider and returns a function that unmounts it. */
  const mount = async () => {
    const { PostHogProvider } = await import("../posthog-client");
    return renderHook(() => null, { wrapper: PostHogProvider }).unmount;
  };

  /** Lets the provider start PostHog, and waits for the start. */
  const start = async () => {
    act(() => requestIdle.mock.calls.forEach(([callback]) => callback()));
    await vi.waitFor(() => expect(init).toHaveBeenCalledTimes(1));
  };

  /** Puts a link with a nested icon on the page and returns the icon. */
  const linkWithIcon = (href: string, text: string) => {
    const a = document.createElement("a");
    a.setAttribute("href", href);
    const icon = document.createElement("span");
    a.append(icon, text);
    document.body.append(a);
    // Keep the test page where it is: jsdom does not follow links.
    a.addEventListener("click", (event) => event.preventDefault());
    return icon;
  };

  it("counts a page view on every in-site navigation, not only on load", async () => {
    await mount();
    await start();

    expect(init).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({ capture_pageview: "history_change", capture_pageleave: true }),
    );
  });

  it("captures unhandled errors, and keeps autocapture and the unused extras off", async () => {
    await mount();
    await start();

    expect(init).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({
        capture_exceptions: true,
        autocapture: false,
        disable_surveys: true,
        capture_dead_clicks: false,
      }),
    );
  });

  it("drops the harmless ResizeObserver notice, and no other error or event", async () => {
    const { dropBrowserNoise } = await import("../posthog-client");
    const error = (value: string) => ({
      event: "$exception",
      properties: { $exception_list: [{ type: "Error", value }] },
    });
    const real = error("Cannot read properties of undefined");
    const pageview = { event: "$pageview", properties: { title: "ResizeObserver loop" } };

    expect(
      dropBrowserNoise(error("ResizeObserver loop completed with undelivered notifications.")),
    ).toBeNull();
    expect(dropBrowserNoise(real)).toBe(real);
    expect(dropBrowserNoise(pageview)).toBe(pageview);
    expect(dropBrowserNoise(null)).toBeNull();

    await mount();
    await start();
    expect(init).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({ before_send: dropBrowserNoise }),
    );
  });

  it("records a click on a link that leaves the site, from inside the link", async () => {
    await mount();
    await start();

    linkWithIcon("https://github.com/example/repo", "GitHub").click();

    expect(capture).toHaveBeenCalledWith(
      "outbound_link_clicked",
      expect.objectContaining({
        link_type: "web",
        link_host: "github.com",
        link_url: "https://github.com/example/repo",
        link_text: "GitHub",
        is_server: false,
      }),
    );
  });

  it("records nothing for a link that stays on the site, or a click on no link", async () => {
    await mount();
    await start();

    linkWithIcon("/resume", "Resume").click();
    document.body.click();

    expect(capture).not.toHaveBeenCalled();
  });

  it("holds a click made before PostHog starts, and sends it after", async () => {
    await mount();

    linkWithIcon("mailto:someone@example.com", "Email me").click();
    expect(capture).not.toHaveBeenCalled();

    await start();
    expect(capture).toHaveBeenCalledWith(
      "outbound_link_clicked",
      expect.objectContaining({ link_type: "email", link_text: "Email me" }),
    );
    // The address itself is never sent.
    expect(JSON.stringify(capture.mock.calls)).not.toContain("someone@example.com");
  });

  it("counts a middle click, which opens the link in a new tab, and no other extra button", async () => {
    await mount();
    await start();
    const icon = linkWithIcon("https://linkedin.com/in/example", "LinkedIn");

    icon.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 2 }));
    expect(capture).not.toHaveBeenCalled();

    icon.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, button: 1 }));
    expect(capture).toHaveBeenCalledTimes(1);
  });

  it("stops recording when the provider unmounts", async () => {
    const unmount = await mount();
    await start();
    unmount();

    linkWithIcon("https://github.com/example", "GitHub").click();

    expect(capture).not.toHaveBeenCalled();
  });
});
