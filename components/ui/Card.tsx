/**
 * Card: one block of content standing in the layer lines.
 *
 * Every block below a page's sky is a card. Each card renders inside its own
 * "ply": a wrapper holding an empty canvas, then the card. The line runtime
 * finds the plies under `.lines-root`, measures each card, and draws in each
 * canvas the lines that run behind its own card and so in front of the cards
 * above it. Styles live in `app/styles/frame.css`.
 *
 * The DOM contract the runtime reads:
 *
 * - `.ply` wraps one canvas and one card, in that order.
 * - `canvas.ply-lines` is decorative (`aria-hidden`), absolutely placed, and
 *   takes no pointer events. The runtime sets its `top` and `height`.
 * - `.card` carries `--w` (width, px) and `--at` (placement, 0 left to 1
 *   right) as inline custom properties, plus `data-ink` (px of padding below
 *   the lowest ink to ignore) and `data-over` (the most a crest may cover of
 *   the lowest thing on the card, px).
 *
 * @module components/ui/Card
 */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Props for {@link Card}.
 *
 * @example
 * const props: CardProps = { width: 430, at: 0.86, over: 5, children: "Text" };
 * <Card {...props} />
 */
export interface CardProps {
  /** Width in px from 768px wide; capped by the page grid. Default 520. */
  width?: number;
  /** Placement across the page grid, 0 (left) to 1 (right). Ignored below 768px. Default 0. */
  at?: number;
  /** Px to subtract from the card's content bottom to find its lowest ink. Default 0. */
  ink?: number;
  /** The most a crest may cover of the card's lowest thing, in px. Default 10 (a button or field); 5 for text. */
  over?: number;
  /**
   * `"lg"`: from 1024px the ply is sticky at 24px from the top, above the lines.
   * A sticky ply is bounded by its parent, so put the card in its own column
   * wrapper beside the cards it floats next to, never straight in the page.
   */
  float?: "lg";
  /** Element for the card itself. Default `section`. */
  as?: "section" | "div" | "article";
  /** Extra classes for the card element (not the ply). */
  className?: string;
  children: ReactNode;
}

/**
 * The empty canvas the line runtime draws into. Comes first in every ply.
 *
 * @example
 * <div className="ply">
 *   <PlyLines />
 *   <div className="card">…</div>
 * </div>
 */
export function PlyLines() {
  return <canvas className="ply-lines" aria-hidden="true" />;
}

/**
 * Renders a bordered card in its own ply.
 *
 * Output: `<div class="ply"><canvas class="ply-lines" aria-hidden="true">`
 * then `<section class="card" style="--w:520px;--at:0" data-ink="0" data-over="10">`.
 * A server component: no state, no effects.
 *
 * @example
 * <Card width={430} at={0.86} over={5}>
 *   <p className="t-body">A card of text, placed near the right.</p>
 * </Card>
 *
 * @example
 * // A filter that stays put beside the explorer from 1024px. The column
 * // wrapper bounds the sticky ply, so it travels the length of the list.
 * <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)]">
 *   <div>
 *     <Card float="lg" width={260}>…</Card>
 *   </div>
 *   <div>{companies}</div>
 * </div>
 */
export function Card({
  width = 520,
  at = 0,
  ink = 0,
  over = 10,
  float,
  as: Tag = "section",
  className,
  children,
}: CardProps) {
  const style = { "--w": `${width}px`, "--at": String(at) } as CSSProperties;
  return (
    <div className={cn("ply", float === "lg" && "ply--float-lg")}>
      <PlyLines />
      <Tag className={cn("card", className)} style={style} data-ink={ink} data-over={over}>
        {children}
      </Tag>
    </div>
  );
}
