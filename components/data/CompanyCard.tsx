/**
 * CompanyCard: one company in the experience explorer.
 *
 * @module components/data/CompanyCard
 */
import type { BulletPoint, Company, Tag } from "@/types/resume";
import { Card } from "@/components/ui/Card";
import { BulletRow } from "./BulletRow";

/**
 * Props for {@link CompanyCard}.
 *
 * @example
 * const props: CompanyCardProps = { company, onTagClick: toggle, at: 0.25 };
 */
export interface CompanyCardProps {
  /** The company, already pruned to the positions and bullets to show. */
  company: Company;
  /** Passed to each {@link BulletRow}: tag clicks toggle that filter. */
  onTagClick?: (tag: Tag) => void;
  /** Placement across the main column, 0 to 1. Default 0. */
  at?: number;
  /** Active tag filters, shown as on in the rows. */
  selected?: readonly Tag[];
}

/**
 * A date range as the explorer prints it.
 *
 * @example
 * dateRange("2023-03"); // "2023-03 — now"
 * dateRange("2020-06", "2021-12"); // "2020-06 — 2021-12"
 */
function dateRange(start: string, end?: string | null): string {
  return `${start} — ${end || "now"}`;
}

/**
 * Every bullet of every position, highest priority first. The sort is stable,
 * so equal priorities keep their position order. Copies; never sorts in place.
 *
 * @example
 * byPriority(company)[0]; // the company's top bullet
 */
function byPriority(company: Company): BulletPoint[] {
  return company.children.flatMap((p) => p.children).toSorted((a, b) => b.priority - a.priority);
}

/**
 * The company as a 680px article card: serif name, a dot leader to the mono
 * dates and place, a 1px ink rule, one mono line per position, the
 * description, then its bullet rows. No priority stars: the order carries
 * priority.
 *
 * @example
 * {companies.map((c, i) => (
 *   <CompanyCard key={c.id} company={c} at={[0.1, 0.5, 0.25, 0.4][i % 4]} onTagClick={toggle} />
 * ))}
 */
export function CompanyCard({ company, onTagClick, at = 0, selected }: CompanyCardProps) {
  const span = dateRange(company.dateStart, company.dateEnd);
  return (
    <Card as="article" width={680} at={at} over={5}>
      <header className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 border-b border-ink pb-2.5">
        <h2 className="t-h2 [overflow-wrap:anywhere]">{company.name}</h2>
        <span
          aria-hidden="true"
          className="hidden min-w-4 flex-1 -translate-y-[3px] border-b border-dotted border-rule-2 sm:block"
        />
        <span className="t-label text-ink-3 tabular-nums">
          {company.location ? `${span} · ${company.location}` : span}
        </span>
      </header>
      <ul className="mt-3 space-y-1">
        {company.children.map((position) => (
          <li key={position.id} className="t-label text-ink-3 tabular-nums">
            <span className="text-ink">{position.name}</span>
            {` · ${dateRange(position.dateStart, position.dateEnd)}`}
          </li>
        ))}
      </ul>
      {company.description && <p className="t-body mt-3 text-ink-2">{company.description}</p>}
      <ul className="mt-4 divide-y divide-rule border-t border-rule">
        {byPriority(company).map((bullet) => (
          <BulletRow key={bullet.id} bullet={bullet} onTagClick={onTagClick} selected={selected} />
        ))}
      </ul>
    </Card>
  );
}
