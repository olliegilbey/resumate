/**
 * Maps a tag to one of the six Proof tag hues.
 *
 * @module lib/tag-hue
 */

/**
 * The six tag hues; each has `--tag-<hue>` and `--tag-<hue>-wash` tokens.
 *
 * @example
 * ```ts
 * const hue: TagHue = "carp"; // style with var(--tag-carp)
 * ```
 */
export type TagHue = "blue" | "aqua" | "green" | "carp" | "sakura" | "violet";

/**
 * Hues in the order the hash indexes them. Do not reorder: it changes every tag's colour.
 *
 * @example
 * ```ts
 * TAG_HUES.length; // 6
 * ```
 */
export const TAG_HUES: readonly TagHue[] = ["blue", "aqua", "green", "carp", "sakura", "violet"];

/**
 * Pure, stable string hash (FNV-1a variant) modulo 6. It depends only on the
 * tag text, never on list order, so a tag keeps its hue everywhere.
 *
 * @example
 * ```ts
 * tagHue("analytics"); // always the same hue for this string
 * tagHue("analytics") === tagHue("analytics"); // true
 * ```
 */
export function tagHue(tag: string): TagHue {
  let h = 2166136261;
  for (let i = 0; i < tag.length; i++) {
    h ^= tag.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return TAG_HUES[(h >>> 0) % TAG_HUES.length]!;
}
