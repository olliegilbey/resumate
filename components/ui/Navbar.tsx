import resumeData from "@/data/resume-data.json";
import { initialsOf } from "@/lib/utils";
import { IntentLink } from "./IntentLink";
import { NavLinks } from "./NavLinks";
import { Seal } from "./Seal";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Site navigation: a plain 52px strip on `paper`, a hairline below, not sticky.
 *
 * Seal and name link home (under 640px the name is visually hidden but stays the link's accessible name), then the text links,
 * then the day/night toggle. A server component: only `NavLinks` (current path),
 * `ThemeToggle` (theme state) and the links themselves (`IntentLink`, which
 * prefetch on intent) are client components.
 *
 * @example
 * <Navbar />
 */
export function Navbar() {
  const fullName = resumeData.personal.name;

  return (
    <nav
      aria-label="Main"
      className="flex h-[52px] w-full items-center gap-3 border-b border-rule bg-paper px-4"
    >
      <IntentLink href="/" className="flex items-center gap-3 text-ink no-underline">
        <Seal initials={initialsOf(fullName)} />
        <span className="sr-only font-display text-base leading-none tracking-[-0.005em] sm:not-sr-only sm:block">
          {fullName}
        </span>
      </IntentLink>
      <NavLinks />
      <ThemeToggle />
    </nav>
  );
}
