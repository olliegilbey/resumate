import type { Metadata } from "next";
import { Newsreader } from "next/font/google";

import resumeData from "@/data/resume-data.json";
import { foundEmailAddress, sanitizeItem } from "@/lib/found-links";
import { cn } from "@/lib/utils";
import { FoundPanel } from "../FoundPanel";
import { SaveContactCard } from "../SaveContactCard";

/**
 * Editorial serif for the headline and step numerals. Self-hosted by
 * `next/font`, so the page's `font-src 'self'` policy still holds.
 */
const serif = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  display: "swap",
});

/**
 * Metadata for the lost-and-found page. Not indexed: it is reached from a
 * physical tag, never from a search result.
 */
export const metadata: Metadata = {
  title: `Lost & Found · ${resumeData.personal.name}`,
  description: "Found something of mine? Thank you. Here is the quickest way to reach me.",
  robots: { index: false, follow: false },
};

/** The three things a finder does, shown as a numbered row. */
const STEPS: ReadonlyArray<{ title: string; detail: string }> = [
  { title: "Tap a button", detail: "It opens a message to me." },
  { title: "Press send", detail: "It is already written. Add where you are." },
  { title: "I come to you", detail: "I will reply fast and collect it." },
];

/** Route params: an optional item slug, as in `/found/jacket`. */
interface FoundPageProps {
  params: Promise<{ item?: string[] }>;
}

/**
 * Lost-and-found page, reached from the tags on my things.
 *
 * `/found` is the generic page. `/found/<item>` names the item, so the
 * headline and the prefilled message both say what was found and the finder
 * has nothing to type. One message, one action: no career content here.
 *
 * @param params - Optional catch-all `item` segment, e.g. `["jacket"]`.
 * @returns The page: headline, verified contact buttons, and three steps.
 *
 * @example
 * // https://example.com/found          → "You found something of mine."
 * // https://example.com/found/jacket   → "You found my jacket."
 */
export default async function FoundPage({ params }: FoundPageProps) {
  const { item: segments } = await params;
  const item = sanitizeItem(segments?.[0]);

  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const website = resumeData.personal.website;
  const emailDomain = website ? (foundEmailAddress(website).split("@")[1] ?? null) : null;
  const ownerName = resumeData.personal.nickname ?? resumeData.personal.name.split(" ")[0];

  return (
    <main className="min-h-[calc(100vh-4rem)] px-4 py-8 md:py-16">
      <article className="found-sheet relative mx-auto max-w-2xl rounded-[28px] px-7 py-12 md:px-14 md:py-16">
        {/* Eyelet — the sheet is a luggage tag; this is the hole for the string. */}
        <span
          aria-hidden="true"
          className={cn(
            "absolute right-7 top-7 h-4 w-4 rounded-full md:right-10 md:top-10",
            "bg-[var(--found-backdrop)] shadow-[inset_0_1px_2px_rgb(0_0_0/0.25)]",
            "ring-1 ring-[var(--found-rule-strong)]",
          )}
        />

        <p className="flex items-center gap-2.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--found-aqua)]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--found-pink)]" />
          Lost &amp; found
        </p>

        <h1
          className={cn(
            serif.className,
            "mt-6 text-[44px] font-normal leading-[1.02] tracking-[-0.025em] [text-wrap:balance]",
            "md:text-[68px]",
          )}
        >
          {item ? `You found my ${item}.` : "You found something of mine."}
        </h1>

        <p className="mt-6 max-w-[34rem] text-[18px] leading-[1.55] text-[var(--found-ink-soft)] [text-wrap:pretty] md:text-[19px]">
          Thank you. Tap a button, press send, and I will come and get it.
        </p>

        <div className="mt-9">
          <FoundPanel item={item} siteKey={siteKey} emailDomain={emailDomain} />
        </div>

        <ol className="mt-12 grid gap-6 border-t border-[var(--found-rule)] pt-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <span className={cn(serif.className, "text-[22px] text-[var(--found-aqua)]")}>
                {index + 1}
              </span>
              <p className="mt-1 text-[15px] font-medium">{step.title}</p>
              <p className="mt-0.5 text-sm leading-[1.5] text-[var(--found-ink-soft)]">
                {step.detail}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-wrap items-baseline justify-between gap-3 border-t border-[var(--found-rule)] pt-6 text-sm text-[var(--found-ink-soft)]">
          <SaveContactCard siteKey={siteKey} />
          <span className={cn(serif.className, "text-[17px] italic text-[var(--found-ink)]")}>
            {ownerName}
          </span>
        </div>
      </article>
    </main>
  );
}
