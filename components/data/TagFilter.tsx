"use client";

/**
 * TagFilter: the contents of the explorer's filter card.
 *
 * @module components/data/TagFilter
 */
import { useId, useRef, useState } from "react";
import type { BulletPoint, Tag as TagName } from "@/types/resume";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Tag } from "@/components/ui/Tag";
import { WRAP_TAG } from "./wrapTag";
import { cn } from "@/lib/utils";

/**
 * Props for {@link TagFilter}.
 *
 * @example
 * const props: TagFilterProps = {
 *   selectedTags: ["api"], onTagToggle: toggle, onClear: clear, bullets, allTags,
 * };
 */
export interface TagFilterProps {
  /** Active tag filters. */
  selectedTags: TagName[];
  /** Turn one tag's filter on or off. */
  onTagToggle: (tag: TagName) => void;
  /** Turn every filter off. */
  onClear: () => void;
  /** Every bullet, unfiltered: the counts come from these. */
  bullets: BulletPoint[];
  /** Every tag, in display order (see `getSortedTags`). */
  allTags: string[];
  /** Extra classes for the wrapper. */
  className?: string;
}

/**
 * One row per tag with a count above zero, in `allTags` order: a `<label>`
 * holding a {@link Checkbox}, the {@link Tag} (on while checked) and the
 * count in mono. A quiet "Clear" appears only while a filter is on; after
 * clearing, focus moves to the first checkbox (or to the "Filter" key while
 * the rows are collapsed), because the Clear button itself goes away.
 *
 * From 1024px the rows always show, under the heading "filter by tag". Below
 * that they hide behind a secondary "Filter" key ("Filter (n)" with n on),
 * (48px, as on phones) which expands them in place; the heading stays for screen readers.
 *
 * @example
 * <Card width={240} float="lg" over={5}>
 *   <TagFilter selectedTags={selected} onTagToggle={toggle} onClear={clear}
 *     bullets={allBullets} allTags={allTags} />
 * </Card>
 */
export function TagFilter({
  selectedTags,
  onTagToggle,
  onClear,
  bullets,
  allTags,
  className,
}: TagFilterProps) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const keyRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  /** Clear unmounts its own button: hand focus to the first row, or to the key when the rows are collapsed. */
  const clearAndRefocus = () => {
    onClear();
    const list = listRef.current;
    const collapsed = !list || getComputedStyle(list).display === "none";
    if (collapsed) keyRef.current?.focus();
    else list.querySelector<HTMLInputElement>("input[type=checkbox]")?.focus();
  };

  const tagCounts = bullets.reduce<Record<TagName, number>>((acc, bullet) => {
    bullet.tags.forEach((tag) => {
      acc[tag] = (acc[tag] ?? 0) + 1;
    });
    return acc;
  }, {});
  // Only tags that have bullets, in the sorted order given.
  const displayTags = allTags.filter((tag) => (tagCounts[tag] ?? 0) > 0);
  const active = selectedTags.length;

  return (
    <div className={className}>
      {/* min-h keeps the rows still when Clear comes and goes. */}
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h2 className="t-label text-ink-2 max-lg:sr-only">filter by tag</h2>
        <Button
          ref={keyRef}
          variant="secondary"
          size="lg"
          className="lg:hidden"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((was) => !was)}
        >
          {active > 0 ? `Filter (${active})` : "Filter"}
        </Button>
        {active > 0 && (
          <Button variant="quiet" onClick={clearAndRefocus}>
            Clear
          </Button>
        )}
      </div>
      <ul ref={listRef} id={listId} className={cn("mt-2 lg:block", !open && "hidden")}>
        {displayTags.map((tag) => {
          const checked = selectedTags.includes(tag);
          return (
            <li key={tag}>
              <label className="flex min-h-8 cursor-pointer items-center gap-2.5">
                <Checkbox checked={checked} onChange={() => onTagToggle(tag)} />
                <Tag tag={tag} active={checked} className={WRAP_TAG} />
                <span className="ml-auto font-mono text-[11.5px] text-ink-3 tabular-nums">
                  {tagCounts[tag]}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
