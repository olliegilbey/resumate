/**
 * Read one ply's box from the page, for the layer-line worker.
 *
 * Part of the main-thread runtime (`runtime.ts`), so it counts towards that
 * script's size budget.
 */
import type { PlyBox } from "./protocol";

/**
 * Measure a ply and its card, in page px from `.lines-root`. Positions are
 * `offsetTop` chains: the contract is that `.lines-root` is the ply's
 * offsetParent and the ply is the card's, as in the reference `layout()`.
 *
 * `inkBottom` is the card's bottom less its bottom padding, its bottom border
 * and `data-ink`. `over` is `data-over`, or 0 when unset: the worker fills in
 * the default (`OVER`), so the main bundle needs no line maths.
 *
 * @param el The `.ply` wrapper.
 * @param card Its `.card`.
 * @param id The id the ply's canvas was handed to the worker under.
 * @returns The ply's box.
 * @example
 * const box = plyBox(ply, ply.querySelector(".card")!, 3);
 * // { left: 140, inkBottom: 612, over: 10, rest: NaN, top: 300, bottom: 620, id: 3 }
 */
export function plyBox(el: HTMLElement, card: HTMLElement, id: number): PlyBox {
  const c = getComputedStyle(card),
    top = el.offsetTop,
    ds = card.dataset;
  return {
    left: el.offsetLeft + card.offsetLeft,
    inkBottom:
      top +
      card.offsetTop +
      card.offsetHeight -
      parseFloat(c.paddingBottom) -
      parseFloat(c.borderBottomWidth) -
      (Number(ds.ink) || 0),
    over: Number(ds.over) || 0,
    rest: Number(ds.rest),
    top,
    bottom: top + el.offsetHeight,
    id,
  };
}

/**
 * A card's box in page px: left, top, right, bottom.
 *
 * @example
 * const r: Rect = [140, 300, 660, 612];
 */
export type Rect = [l: number, t: number, r: number, b: number];

/**
 * The page box of a ply's card, from its {@link plyBox}.
 *
 * @param card The `.card`.
 * @param box Its ply's box.
 * @returns The card's box.
 * @example
 * const r = cardRect(card, plyBox(ply, card, 3)); // [140, 300, 660, 612]
 */
export function cardRect(card: HTMLElement, box: PlyBox): Rect {
  const t = box.top + card.offsetTop;
  return [box.left, t, box.left + card.offsetWidth, t + card.offsetHeight];
}

/**
 * A `clip-path` for a full-width canvas whose top is at page y `y`, with a
 * hole where the card `r` is: the canvas shows everywhere but over that card.
 *
 * @param r The card's page box.
 * @param y The canvas's page y.
 * @returns The `clip-path` value.
 * @example
 * hole([140, 300, 660, 612], 250);
 * // "polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,140px 50px,660px 50px,660px 362px,140px 362px,140px 50px)"
 */
export function hole([l, t, r, b]: Rect, y: number): string {
  const [a, z] = [t - y, b - y];
  return `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${l}px ${a}px,${r}px ${a}px,${r}px ${z}px,${l}px ${z}px,${l}px ${a}px)`;
}

/**
 * The inline style that sits a canvas in its ply. Only one edge is set: the
 * canvas's height follows the bitmap the worker commits. With `foot` the
 * canvas hangs from its bottom edge, `foot` px above the ply's own, so a
 * taller bitmap grows upwards; without it the top is set, and it grows down.
 *
 * @param top The canvas's top, px below the ply's.
 * @param left The canvas's left, px from the ply's.
 * @param width The page's width in px.
 * @param foot The canvas's bottom, px above the ply's, to hang it from there.
 * @param clip A `clip-path` value, from {@link hole}.
 * @returns The style text.
 * @example
 * sit(-50, -140, 1280); // "top:-50px;height:auto;left:-140px;width:1280px"
 * sit(-50, -140, 1280, 12); // "top:auto;bottom:12px;height:auto;left:-140px;width:1280px"
 */
export function sit(
  top: number,
  left: number,
  width: number,
  foot?: number,
  clip?: string,
): string {
  return (
    (foot == null ? `top:${top}px` : `top:auto;bottom:${foot}px`) +
    `;height:auto;left:${left}px;width:${width}px` +
    (clip ? `;clip-path:${clip}` : "")
  );
}
