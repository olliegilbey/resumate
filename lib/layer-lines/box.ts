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
