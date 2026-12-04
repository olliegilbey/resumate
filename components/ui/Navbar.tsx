import Link from "next/link";
import resumeData from "@/data/resume-data.json";
import { initialsOf } from "@/lib/utils";
import { NavLinks } from "./NavLinks";
import { Seal } from "./Seal";
import { ThemeToggle } from "./ThemeToggle";

/**
 * Site navigation: a plain 52px strip on `paper`, a hairline below, not sticky.
 *
 * Seal and name link home (the name hides under 640px), then the text links,
 * then the day/night toggle. A server component: only `NavLinks` (current path)
 * and `ThemeToggle` (theme state) are client components.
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
      <Link href="/" className="flex items-center gap-3 text-ink no-underline">
        <Seal initials={initialsOf(fullName)} />
        <span className="hidden font-display text-base leading-none tracking-[-0.005em] sm:block">
          {fullName}
        </span>
      </Link>
      <NavLinks />
      <ThemeToggle />
    </nav>
  );
}
