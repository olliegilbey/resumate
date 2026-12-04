"use client";

/**
 * useExplorerFilter: the experience explorer's state and logic, apart from
 * its markup. Search, tag filter, company order and analytics, as they were
 * inside `DataExplorer` before the Proof rebuild.
 *
 * @module components/data/useExplorerFilter
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BulletPoint, Company, ResumeData, Tag } from "@/types/resume";
import { useTrackEvent } from "@/lib/posthog-client";

/**
 * What {@link useExplorerFilter} returns.
 *
 * @example
 * const view: ExplorerFilter = useExplorerFilter(data);
 * view.toggle("api");
 * view.companies; // only companies with an `api` bullet, newest first
 */
export interface ExplorerFilter {
  /** The search text, as typed. */
  query: string;
  /** Set the search text. */
  setQuery: (query: string) => void;
  /** Active tag filters, in the order they were turned on. */
  selected: Tag[];
  /** Turn a tag filter on, or off if it is on. */
  toggle: (tag: Tag) => void;
  /** Turn every tag filter off. */
  clear: () => void;
  /** Companies with at least one matching bullet, newest first, pruned to matching positions and bullets. */
  companies: Company[];
  /** Number of matching bullets. */
  shown: number;
  /** Number of bullets in the data. */
  total: number;
  /** Every bullet in the data, unfiltered (for the tag counts). */
  allBullets: BulletPoint[];
  /** Call when the search field loses focus: records a non-empty search. */
  onSearchBlur: () => void;
}

/**
 * Sort key for a company: 9999 while current, else the year it ended.
 *
 * @example
 * endYear(undefined); // 9999
 * endYear("2021-12"); // 2021
 */
function endYear(dateEnd?: string | null): number {
  // No end date: the role is current, so it sorts to the top.
  if (!dateEnd) return 9999;
  // Format YYYY-MM or YYYY.
  const match = dateEnd.match(/(\d{4})/);
  return match?.[1] ? parseInt(match[1]) : 2000;
}

/**
 * Whether a bullet matches the search (description, company, role or a tag,
 * case-insensitive) and the tag filter (any selected tag; none selected
 * passes everything).
 */
function matches(
  bullet: BulletPoint,
  companyName: string,
  role: string,
  needle: string,
  selected: Tag[],
): boolean {
  const matchesSearch =
    needle === "" ||
    bullet.description.toLowerCase().includes(needle) ||
    companyName.toLowerCase().includes(needle) ||
    role.toLowerCase().includes(needle) ||
    bullet.tags.some((tag) => tag.toLowerCase().includes(needle));
  const matchesTags = selected.length === 0 || selected.some((tag) => bullet.tags.includes(tag));
  return matchesSearch && matchesTags;
}

/**
 * Filter and order the explorer's companies, and record what readers search
 * for and filter by.
 *
 * Analytics: `tag_filter_changed` fires 1s after the last tag change (never
 * on mount, never for an empty selection); `search_performed` fires from
 * `onSearchBlur` when the query is not blank.
 *
 * @param data The full resume data.
 * @returns The explorer state; see {@link ExplorerFilter}.
 *
 * @example
 * const { query, setQuery, companies, shown, total } = useExplorerFilter(data);
 * <input value={query} onChange={(e) => setQuery(e.target.value)} />
 * <p>{shown} of {total} shown</p>
 */
export function useExplorerFilter(data: ResumeData): ExplorerFilter {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Tag[]>([]);
  const trackEvent = useTrackEvent();
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);

  const toggle = useCallback((tag: Tag) => {
    setSelected((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }, []);
  const clear = useCallback(() => setSelected([]), []);

  const companies = useMemo(() => {
    const needle = query.toLowerCase();
    return data.experience
      .map((company) => ({
        ...company,
        children: company.children
          .map((position) => ({
            ...position,
            children: position.children.filter((bullet) =>
              matches(bullet, company.name || "", position.name, needle, selected),
            ),
          }))
          .filter((position) => position.children.length > 0),
      }))
      .filter((company) => company.children.length > 0)
      .sort((a, b) => endYear(b.dateEnd) - endYear(a.dateEnd));
  }, [data.experience, query, selected]);

  const allBullets = useMemo(
    () => data.experience.flatMap((company) => company.children.flatMap((p) => p.children)),
    [data.experience],
  );

  const shown = useMemo(
    () => companies.reduce((n, c) => n + c.children.reduce((m, p) => m + p.children.length, 0), 0),
    [companies],
  );

  // Track tag filter changes with a 1s debounce.
  useEffect(() => {
    if (isInitialMount.current) {
      // eslint-disable-next-line functional/immutable-data -- a React ref is mutable by design
      isInitialMount.current = false;
      return;
    }
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    // An empty selection is the reader resetting: not tracked.
    if (selected.length === 0) return;

    // eslint-disable-next-line functional/immutable-data -- a React ref is mutable by design
    debounceTimerRef.current = setTimeout(() => {
      trackEvent("tag_filter_changed", {
        tags: [...selected],
        tag_count: selected.length,
        result_count: shown,
      });
    }, 1000);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [selected, shown, trackEvent]);

  const onSearchBlur = useCallback(() => {
    if (query.trim()) {
      trackEvent("search_performed", { query, result_count: shown });
    }
  }, [query, shown, trackEvent]);

  return {
    query,
    setQuery,
    selected,
    toggle,
    clear,
    companies,
    shown,
    total: allBullets.length,
    allBullets,
    onSearchBlur,
  };
}
