import type { Metadata } from "next";

import { Card } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";
import { YouTubeEmbed } from "@/components/ui/YouTubeEmbed";
import resumeData from "@/data/resume-data.json";

/**
 * Per-page metadata for the video portfolio route.
 *
 * A child `title` string fully overrides the root layout's branded title, so
 * we self-brand here with the owner's name (sourced from `resumeData`, same as
 * `layout.tsx`) to keep tab/social titles consistent across pages. The
 * description summarises the page (a growing portfolio), not the single current
 * video, so it stays accurate as more videos are added.
 */
export const metadata: Metadata = {
  title: `Video Portfolio · ${resumeData.personal.name}`,
  description: `Conference talks and video highlights from ${resumeData.personal.name}.`,
};

/** The videos shown, one card each. Add an entry to add a card. */
const VIDEOS = [
  {
    videoId: "fbFWHhN9E30",
    title: "The Interchain Developer Experience — talk at Cosmoverse",
    caption: "The Interchain Developer Experience — talk at Cosmoverse · Interchain Foundation",
  },
] as const;

/**
 * Video portfolio page: the page frame with one bordered card per video, the
 * player (a click-to-load facade) and then its caption.
 *
 * @example
 * // Rendered by Next at /videos
 */
export default function VideosPage() {
  return (
    <Page title="Videos" titleSize="h1">
      {VIDEOS.map((video, index) => (
        <Card key={video.videoId} width={680} at={0.5} over={5}>
          {/* The first poster is the page's largest paint, so it loads first. */}
          <YouTubeEmbed videoId={video.videoId} title={video.title} preload={index === 0} />
          <p className="mt-3 text-sm text-ink-2">{video.caption}</p>
        </Card>
      ))}
    </Page>
  );
}
