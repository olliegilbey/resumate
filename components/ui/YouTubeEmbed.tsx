"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { useTrackEvent } from "@/lib/posthog-client";
import { cn } from "@/lib/utils";

/** Props for {@link YouTubeEmbed}. */
export interface YouTubeEmbedProps {
  /** The YouTube video id (the `v=` value), e.g. `"fbFWHhN9E30"`. */
  videoId: string;
  /** Accessible title: names the play key and, once loaded, the iframe. */
  title: string;
  /** Extra classes merged onto the outer wrapper. */
  className?: string;
  /**
   * Load the poster at once, at high priority, with a preload hint in the
   * head. Set it on the first video: its poster is the page's largest paint,
   * and a lazy poster starts late.
   */
  preload?: boolean;
}

/**
 * Click-to-load YouTube player (a facade).
 *
 * Before play, the page holds only a poster image under a `secondary` key
 * named `Play: <title>`. The poster is YouTube's `i.ytimg.com` thumbnail,
 * resized and served from our origin by Next's image optimiser, so the page
 * opens no third-party connection for it. No iframe exists and nothing
 * is requested from `youtube.com` or `youtube-nocookie.com`. Pressing the key
 * swaps the poster for the `youtube-nocookie.com` iframe with `autoplay=1`,
 * and moves focus to the iframe so keyboard users land in the player.
 *
 * The 16:9 box is held by `aspect-video`, so the swap causes no layout shift.
 *
 * Note: the embed requires `frame-src https://www.youtube-nocookie.com` in
 * the site CSP (see `proxy.ts`) or the iframe is blocked at runtime.
 *
 * Security: the iframe is sandboxed. The granted tokens are the minimum the
 * player needs: `allow-scripts`/`allow-same-origin` (cross-origin, so it
 * cannot reach *our* origin), `allow-presentation` for fullscreen/PiP, and
 * `allow-popups` + `allow-popups-to-escape-sandbox` so "Watch on YouTube"
 * still opens. Absent: top-navigation, forms, pointer-lock, plugins.
 *
 * @example
 * <YouTubeEmbed videoId="fbFWHhN9E30" title="The Interchain Developer Experience" preload />
 */
export function YouTubeEmbed({ videoId, title, className, preload = false }: YouTubeEmbedProps) {
  const [playing, setPlaying] = useState(false);
  const track = useTrackEvent();
  // `maxresdefault` (1280x720) is sharp at desktop widths but YouTube does not
  // make one for every video; `hqdefault` (480x360, letterboxed) always exists.
  const [smallPoster, setSmallPoster] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // Hand focus to the player once it mounts, so the pressed key does not vanish under the user.
  useEffect(() => {
    if (playing) frameRef.current?.focus();
  }, [playing]);

  return (
    <div className={cn("w-full", className)}>
      <div className="relative aspect-video w-full overflow-hidden bg-well">
        {playing ? (
          <iframe
            ref={frameRef}
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <>
            <Image
              src={`https://i.ytimg.com/vi/${videoId}/${smallPoster ? "hqdefault" : "maxresdefault"}.jpg`}
              alt=""
              width={1280}
              height={720}
              // The card is at most 680px wide, less its padding; on phones it is inset 37px a side.
              sizes="(min-width: 720px) 640px, calc(100vw - 74px)"
              onError={() => setSmallPoster(true)}
              preload={preload}
              fetchPriority={preload ? "high" : undefined}
              decoding={preload ? "sync" : "async"}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <Button
              variant="secondary"
              size="lg"
              aria-label={`Play: ${title}`}
              onClick={() => {
                setPlaying(true);
                track("video_played", { video_id: videoId, video_title: title });
              }}
              // Centred with `translate`, so the press travel (and its stop under
              // reduced motion) restates the centring instead of replacing it.
              className="absolute left-1/2 top-1/2 [translate:-50%_-50%] active:[translate:-50%_calc(-50%+2px)] motion-reduce:active:[translate:-50%_-50%]"
            >
              <Play aria-hidden="true" />
              Play
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
