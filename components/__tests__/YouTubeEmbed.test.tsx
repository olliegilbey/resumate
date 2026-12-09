import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PostHog } from "posthog-js";

import { markPostHogReady } from "@/lib/posthog-ready";
import { YouTubeEmbed } from "../ui/YouTubeEmbed";

// A started PostHog client: the play event goes straight to it.
const capture = vi.fn();
markPostHogReady({ capture } as unknown as PostHog);

describe("YouTubeEmbed facade", () => {
  it("renders no iframe before play, only a poster and a play button", () => {
    const { container } = render(<YouTubeEmbed videoId="abc123" title="My talk" />);
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("button", { name: "Play: My talk" })).toBeInTheDocument();
    const poster = container.querySelector("img");
    expect(poster).toHaveAttribute("alt", "");
    // Served through Next's image optimiser, so from our own origin.
    const src = new URL(poster?.getAttribute("src") ?? "", "http://localhost");
    expect(src.pathname).toBe("/_next/image");
    expect(src.searchParams.get("url")).toBe("https://i.ytimg.com/vi/abc123/maxresdefault.jpg");
  });

  it("falls back to the always-present 480px thumbnail when the large one is missing", () => {
    const { container } = render(<YouTubeEmbed videoId="abc123" title="My talk" />);
    const poster = container.querySelector("img")!;
    fireEvent.error(poster);
    const src = new URL(
      container.querySelector("img")?.getAttribute("src") ?? "",
      "http://localhost",
    );
    expect(src.searchParams.get("url")).toBe("https://i.ytimg.com/vi/abc123/hqdefault.jpg");
  });

  it("lazy-loads the poster by default", () => {
    const { container } = render(<YouTubeEmbed videoId="abc123" title="My talk" />);
    const poster = container.querySelector("img");
    expect(poster).toHaveAttribute("loading", "lazy");
    expect(poster).not.toHaveAttribute("fetchpriority");
  });

  it("loads the poster eagerly at high priority when it is the page's largest paint", () => {
    const { container } = render(<YouTubeEmbed videoId="abc123" title="My talk" preload />);
    const poster = container.querySelector("img");
    expect(poster).not.toHaveAttribute("loading", "lazy");
    expect(poster).toHaveAttribute("fetchpriority", "high");
  });

  it("loads the nocookie iframe with autoplay and moves focus to it on click", async () => {
    render(<YouTubeEmbed videoId="abc123" title="My talk" />);
    await userEvent.click(screen.getByRole("button", { name: "Play: My talk" }));
    const frame = screen.getByTitle("My talk");
    expect(frame.tagName).toBe("IFRAME");
    expect(frame).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/abc123?autoplay=1",
    );
    expect(frame).toHaveFocus();
    expect(frame).toHaveAttribute("allowfullscreen");
    expect(screen.queryByRole("button", { name: /play/i })).toBeNull();
  });

  it("records which video was played", async () => {
    capture.mockClear();
    render(<YouTubeEmbed videoId="abc123" title="My talk" />);
    expect(capture).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Play: My talk" }));

    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith(
      "video_played",
      expect.objectContaining({ video_id: "abc123", video_title: "My talk" }),
    );
  });

  it("keeps the sandbox that lets the player work", async () => {
    render(<YouTubeEmbed videoId="abc123" title="My talk" />);
    await userEvent.click(screen.getByRole("button"));
    const sandbox = (screen.getByTitle("My talk").getAttribute("sandbox") ?? "").split(/\s+/);
    for (const token of [
      "allow-scripts",
      "allow-same-origin",
      "allow-presentation",
      "allow-popups",
      "allow-popups-to-escape-sandbox",
    ]) {
      expect(sandbox).toContain(token);
    }
    expect(sandbox).not.toContain("allow-top-navigation");
  });

  it("holds a 16:9 box and merges a caller className onto the wrapper", () => {
    const { container } = render(
      <YouTubeEmbed videoId="abc123" title="My talk" className="mt-10" />,
    );
    expect(container.firstChild).toHaveClass("mt-10");
    expect(container.querySelector(".aspect-video")).not.toBeNull();
  });
});
