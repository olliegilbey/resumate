/**
 * Classes that let a `Tag` wrap onto a second line inside a narrow column
 * (the 132px bullet-row column, the filter card's rows) instead of running
 * past it. `Tag` is one line, 24px tall, by default; these override its
 * height, nowrap and line height through `cn()`. It breaks only between
 * words: the box is never narrower than its longest word, so the colour tick
 * keeps its size and a single long word stays whole.
 *
 * @module components/data/wrapTag
 */

/**
 * Pass as `Tag`'s `className` where the tag sits in a narrow column.
 *
 * @example
 * <Tag tag="developer-relations" className={WRAP_TAG} />
 */
export const WRAP_TAG = "h-auto min-h-6 whitespace-normal py-1 leading-[1.25] before:shrink-0";
