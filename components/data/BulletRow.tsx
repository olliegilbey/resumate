/**
 * BulletRow: one achievement in a company card of the explorer.
 *
 * @module components/data/BulletRow
 */
import type { BulletPoint, Tag as TagName } from "@/types/resume";
import { Tag } from "@/components/ui/Tag";
import { TextLink } from "@/components/ui/TextLink";
import { cn, parseMarkdownLinks } from "@/lib/utils";
import { WRAP_TAG } from "./wrapTag";

/**
 * Props for {@link BulletRow}.
 *
 * @example
 * const props: BulletRowProps = { bullet, onTagClick: toggle, selected: ["api"] };
 */
export interface BulletRowProps {
  /** The bullet to show. */
  bullet: BulletPoint;
  /** When set, each tag is a click target that toggles that tag's filter. */
  onTagClick?: (tag: TagName) => void;
  /** Active tag filters: these tags show as on. Default none. */
  selected?: readonly TagName[];
}

/** The description, with `[text](url)` links as wrapping text links. Unsafe URLs stay text. */
function Description({ text }: { text: string }) {
  return (
    <p className="t-body">
      {parseMarkdownLinks(text).map((part) =>
        part.type === "link" && part.url ? (
          <TextLink key={part.key} href={part.url} external={/^https?:/i.test(part.url)} wrap>
            {part.content}
          </TextLink>
        ) : (
          <span key={part.key}>{part.content}</span>
        ),
      )}
    </p>
  );
}

/**
 * A list item: text, then tags. From 640px two columns, tags (132px) on the
 * left and text on the right; below that the two stack, text first. The
 * parent list draws the hairlines between rows.
 *
 * Tag click targets are mouse and touch shortcuts only (`tabIndex={-1}`).
 * The filter card's checkboxes are the keyboard path to the same filters, so
 * the Tab order does not run through every tag of every bullet.
 *
 * @example
 * <ul className="divide-y divide-rule">
 *   <BulletRow bullet={bullet} onTagClick={toggle} selected={selected} />
 * </ul>
 */
export function BulletRow({ bullet, onTagClick, selected = [] }: BulletRowProps) {
  return (
    <li
      data-testid="bullet"
      className="grid gap-3 py-3.5 last:pb-0 sm:grid-cols-[132px_minmax(0,1fr)] sm:gap-5"
    >
      <div className="sm:col-start-2 sm:row-start-1">
        <Description text={bullet.description} />
        {bullet.summary && <p className="t-small mt-1.5 text-ink-2">{bullet.summary}</p>}
      </div>
      <div className="flex flex-wrap items-start gap-1.5 sm:col-start-1 sm:row-start-1 sm:flex-col">
        {bullet.tags.map((tag) => {
          const active = selected.includes(tag);
          return onTagClick ? (
            <button
              key={tag}
              type="button"
              tabIndex={-1}
              aria-pressed={active}
              onClick={() => onTagClick(tag)}
              className="group cursor-pointer rounded-key text-left"
            >
              <Tag
                tag={tag}
                active={active}
                className={cn(
                  WRAP_TAG,
                  !active && "group-hover:border-rule-2 group-hover:text-ink",
                )}
              />
            </button>
          ) : (
            <Tag key={tag} tag={tag} active={active} className={WRAP_TAG} />
          );
        })}
      </div>
    </li>
  );
}
