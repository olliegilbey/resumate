/**
 * RouteRow: one line of the home page's route card.
 *
 * A serif title, one line of sans description, and an arrow at the far end.
 * Rows stack inside one card and share hairlines: each row draws a top rule
 * except the first, and the card's own border closes the ends. The arrow turns
 * `blue` on hover.
 *
 * @module components/ui/RouteRow
 */
import { IntentLink } from "./IntentLink";

/**
 * Props for {@link RouteRow}.
 *
 * @example
 * const props: RouteRowProps = { href: "/resume", title: "Resume", description: "A PDF built for the role" };
 * <RouteRow {...props} />
 */
export interface RouteRowProps {
  href: string;
  title: string;
  description: string;
  /** Open in a new tab and show `↗` instead of `→`. */
  external?: boolean;
}

const ROW =
  "group flex items-baseline gap-2.5 border-t border-rule py-[13px] text-ink no-underline first:border-t-0 first:pt-0 last:pb-0";

/**
 * Renders a link row: title, description, arrow.
 *
 * @example
 * <RouteRow href="/resume/view" title="Experience" description="Everything I've done" />
 * <RouteRow href="https://nalu.ollie.gg" title="Nalu" description="Duolingo for anything" external />
 */
export function RouteRow({ href, title, description, external }: RouteRowProps) {
  const inner = (
    <>
      <span className="font-display text-[18px] leading-[1.3]">{title}</span>
      <span className="font-sans text-[13.5px] leading-[1.4] text-ink-2">{description}</span>
      <span
        aria-hidden="true"
        className="ml-auto font-mono text-[13px] leading-none text-ink-3 group-hover:text-blue"
      >
        {external ? "↗" : "→"}
      </span>
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={ROW}>
      {inner}
    </a>
  ) : (
    <IntentLink href={href} className={ROW}>
      {inner}
    </IntentLink>
  );
}
