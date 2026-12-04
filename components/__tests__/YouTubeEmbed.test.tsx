import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { YouTubeEmbed } from "../ui/YouTubeEmbed";

describe("YouTubeEmbed facade", () => {
  it("renders no iframe before play, only a poster and a play button", () => {
    const { container } = render(<YouTubeEmbed videoId="abc123" title="My talk" />);
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByRole("button", { name: "Play: My talk" })).toBeInTheDocument();
    const poster = container.querySelector("img");
    expect(poster).toHaveAttribute("alt", "");
    expect(poster?.getAttribute("src")).toBe("https://i.ytimg.com/vi/abc123/hqdefault.jpg");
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
