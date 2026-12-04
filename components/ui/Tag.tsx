/**
 * Tag — a small mono label with a coloured tick, optionally a filter toggle.
 *
 * @module components/ui/Tag
 */
import { cn } from "@/lib/utils";
import { tagHue, type TagHue } from "@/lib/tag-hue";

/** Per-hue custom properties, written out so Tailwind sees every class. */
const hueVars: Record<TagHue, string> = {
  blue: "[--c:var(--tag-blue)] [--w:var(--tag-blue-wash)]",
  aqua: "[--c:var(--tag-aqua)] [--w:var(--tag-aqua-wash)]",
  green: "[--c:var(--tag-green)] [--w:var(--tag-green-wash)]",
  carp: "[--c:var(--tag-carp)] [--w:var(--tag-carp-wash)]",
  sakura: "[--c:var(--tag-sakura)] [--w:var(--tag-sakura-wash)]",
  violet: "[--c:var(--tag-violet)] [--w:var(--tag-violet-wash)]",
};

/**
 * Props for {@link Tag}.
 *
 * @example
 * ```ts
 * const props: TagProps = { tag: "api", active: true, onClick: () => {} };
 * ```
 */
export interface TagProps {
  /** The tag, such as `"data-modeling"`. Shown with dashes as spaces. */
  tag: string;
  /** Filter is on: wash fill and tone border. Only meaningful with `onClick`. */
  active?: boolean;
  /** When set, the tag is a `<button aria-pressed>`; otherwise a `<span>`. */
  onClick?: () => void;
  /** Extra classes. */
  className?: string;
}

/**
 * 24px tall, mono 11.5px, 6px tick in the tag's hue ({@link tagHue}), `rule`
 * border, no fill. Text is always `ink-2` or `ink`, never the hue, so contrast
 * does not depend on the hue.
 *
 * @example
 * ```tsx
 * <Tag tag="data-modeling" />
 * <Tag tag="api" active={filters.has("api")} onClick={() => toggle("api")} />
 * ```
 */
export function Tag({ tag, active = false, onClick, className }: TagProps) {
  const classes = cn(
    "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-key border px-2",
    "font-mono text-[11.5px] leading-none tracking-[0.01em]",
    "before:size-1.5 before:bg-(--c) before:content-['']",
    hueVars[tagHue(tag)],
    active ? "border-(--c) bg-(--w) text-ink" : "border-rule bg-transparent text-ink-2",
    onClick && "cursor-pointer",
    onClick && !active && "hover:border-rule-2 hover:text-ink",
    className,
  );
  const text = tag.replaceAll("-", " ");

  return onClick ? (
    <button type="button" aria-pressed={active} onClick={onClick} className={classes}>
      {text}
    </button>
  ) : (
    <span className={classes}>{text}</span>
  );
}
