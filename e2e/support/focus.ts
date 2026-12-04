/**
 * The computed paint of one element that could show a focus indicator.
 *
 * @example
 * const style: IndicatorStyle = { outlineStyle: "solid", outlineWidth: "2px", outlineColor: "rgb(0, 0, 0)", boxShadow: "none" };
 */
export interface IndicatorStyle {
  outlineStyle: string;
  outlineWidth: string;
  outlineColor: string;
  boxShadow: string;
}

/**
 * Split a CSS list on the commas that sit outside parentheses.
 *
 * @example
 * splitTopLevel("rgba(0, 0, 0, 0) 0px 0px, red 1px 1px");
 * // ["rgba(0, 0, 0, 0) 0px 0px", " red 1px 1px"]
 */
/* eslint-disable functional/no-let, functional/immutable-data -- a small scanner, local state only */
export function splitTopLevel(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  [...list].forEach((char, i) => {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(list.slice(start, i));
      start = i + 1;
    }
  });
  parts.push(list.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
}
/* eslint-enable functional/no-let, functional/immutable-data */

const COLOR = /(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)|transparent|#[0-9a-f]{3,8}/i;

/**
 * Read the alpha of a CSS colour as Chrome prints computed values.
 *
 * Handles `rgba(r, g, b, a)`, the slash form `lab(L a b / 0.5)`, `transparent`,
 * and colours with no alpha (opaque).
 *
 * @example
 * alphaOf("rgba(0, 0, 0, 0)"); // 0
 * alphaOf("rgb(59, 130, 246)"); // 1
 * alphaOf("lab(46 -12 -43 / 0.16)"); // 0.16
 */
export function alphaOf(color: string): number {
  if (/^transparent$/i.test(color)) return 0;
  const slash = /\/\s*([\d.]+)(%?)/.exec(color);
  if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
  const legacy = /^(?:rgba|hsla)\(([^)]*)\)$/i.exec(color);
  if (legacy) {
    const alpha = (legacy[1] ?? "").split(",")[3];
    return alpha === undefined ? 1 : Number(alpha);
  }
  return 1;
}

/** The layers of a computed `box-shadow` that can be seen: some alpha and some size or offset. */
function visibleShadowLayers(boxShadow: string): string[] {
  return splitTopLevel(boxShadow === "none" ? "" : boxShadow).filter((layer) => {
    const color = COLOR.exec(layer)?.[0];
    if (!color || alphaOf(color) <= 0) return false;
    const lengths = layer.replace(color, "").match(/-?\d*\.?\d+px/g) ?? [];
    return lengths.some((length) => parseFloat(length) !== 0);
  });
}

/**
 * Summarise what a style paints as an indicator: its visible outline and its
 * visible shadow layers, as one comparable string. Empty means nothing shows.
 *
 * An outline counts when its style is not `none`, its width is above 0 and its
 * colour is not fully transparent. A shadow layer counts when its colour has
 * alpha above 0 and at least one of its lengths is not zero.
 *
 * @example
 * indicatorOf({ outlineStyle: "none", outlineWidth: "0px", outlineColor: "rgb(0, 0, 0)",
 *   boxShadow: "rgba(0, 0, 0, 0) 0px 0px 0px 0px, rgb(59, 130, 246) 0px 0px 0px 2px" });
 * // "|rgb(59, 130, 246) 0px 0px 0px 2px"
 * indicatorOf({ outlineStyle: "none", outlineWidth: "0px", outlineColor: "red", boxShadow: "none" }); // ""
 */
export function indicatorOf(style: IndicatorStyle): string {
  const outline =
    style.outlineStyle !== "none" &&
    parseFloat(style.outlineWidth) > 0 &&
    alphaOf(style.outlineColor) > 0
      ? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
      : "";
  const shadows = visibleShadowLayers(style.boxShadow);
  return outline || shadows.length ? `${outline}|${shadows.join(",")}` : "";
}

/**
 * Whether focusing an element made a visible indicator appear or change.
 * A permanent drop shadow, the same focused and not, does not count.
 *
 * @param focused - The element's style while focused.
 * @param unfocused - The same element's style when not focused.
 *
 * @example
 * focusShowsIndicator(ringed, plain); // true
 * focusShowsIndicator(shadowed, shadowed); // false
 */
export function focusShowsIndicator(focused: IndicatorStyle, unfocused: IndicatorStyle): boolean {
  const after = indicatorOf(focused);
  return after !== "" && after !== indicatorOf(unfocused);
}
