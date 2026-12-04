"use client";

/**
 * DataExplorer: the experience explorer at `/resume/view`.
 *
 * @module components/data/DataExplorer
 */
import { useMemo } from "react";
import type { ResumeData } from "@/types/resume";
import { Page } from "@/components/ui/Page";
import { Card } from "@/components/ui/Card";
import { getSortedTags } from "@/lib/tags";
import { SearchBar } from "./SearchBar";
import { TagFilter } from "./TagFilter";
import { CompanyCard } from "./CompanyCard";
import { useExplorerFilter } from "./useExplorerFilter";

/**
 * Props for {@link DataExplorer}.
 *
 * @example
 * const props: DataExplorerProps = { data: resumeData };
 */
export interface DataExplorerProps {
  /** The full resume data. */
  data: ResumeData;
}

/** Company card placements within the main column, cycled down the list. */
const PLACEMENTS = [0.1, 0.5, 0.25, 0.4] as const;

/*
 * The two columns from 1024px. A card measures its `--pad` (44px from 768px)
 * and `--at` against its ply, so inside a column each card keeps 44px of
 * padding on both sides. For the filter card (240px) to land on the page grid,
 * its column is 240 + 2 * 44 = 328px wide and the grid is inset by the page
 * grid's centring margin, max(0, (100% - 1200px) / 2). The wrappers stay
 * unpositioned: the line runtime needs `.lines-root` as each ply's offsetParent.
 */
const COLUMNS = "lg:grid lg:grid-cols-[328px_minmax(0,1fr)] lg:px-[max(0px,calc((100%-1200px)/2))]";

/**
 * The explorer page: the `Page` frame with the search in the sky, the tag
 * filter card (floating beside the list from 1024px), an "n of m shown" card
 * while a search or filter is on (with an always-mounted live region that
 * announces the same count), then one {@link CompanyCard} per matching
 * company, or a "No results found" card.
 *
 * @example
 * // app/resume/view/page.tsx
 * <DataExplorer data={resumeData} />
 */
export function DataExplorer({ data }: DataExplorerProps) {
  const view = useExplorerFilter(data);
  const allTags = useMemo(() => getSortedTags(data), [data]);
  const filtering = view.query !== "" || view.selected.length > 0;
  const count = `${view.shown} of ${view.total} shown`;

  return (
    <Page
      title="Experience"
      titleSize="h1"
      sky={
        <SearchBar
          value={view.query}
          onChange={view.setQuery}
          onBlur={view.onSearchBlur}
          placeholder="Search experience, companies, roles, or tags..."
        />
      }
    >
      <div className={COLUMNS}>
        <div>
          {/* On a short screen the card scrolls inside itself rather than run off the bottom. */}
          <Card
            width={240}
            float="lg"
            over={5}
            className="lg:max-h-[calc(100dvh-48px)] lg:overflow-y-auto"
          >
            <TagFilter
              selectedTags={view.selected}
              onTagToggle={view.toggle}
              onClear={view.clear}
              bullets={view.allBullets}
              allTags={allTags}
            />
          </Card>
        </div>
        <div>
          {/* Mounted from the start, so screen readers announce each change, clearing included. */}
          <p role="status" className="sr-only">
            {filtering ? count : ""}
          </p>
          {filtering && (
            <Card width={200} at={0} over={5} as="div">
              <p className="font-mono text-[11.5px] leading-[1.4] text-ink-2">{count}</p>
            </Card>
          )}
          {view.companies.length === 0 ? (
            <Card width={440} at={0.1} over={5}>
              <h2 className="t-h2">No results found</h2>
              <p className="t-body mt-2 text-ink-2">
                Try adjusting your search terms or selected tags.
              </p>
            </Card>
          ) : (
            view.companies.map((company, i) => (
              <CompanyCard
                key={company.id}
                company={company}
                at={PLACEMENTS[i % PLACEMENTS.length]}
                onTagClick={view.toggle}
                selected={view.selected}
              />
            ))
          )}
        </div>
      </div>
    </Page>
  );
}
