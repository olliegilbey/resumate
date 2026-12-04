import type { Metadata } from "next";

import resumeData from "@/data/resume-data.json";
import { foundEmailAddress, sanitizeItem } from "@/lib/found-links";
import { Card } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";
import { FoundPanel } from "../FoundPanel";
import { SaveContactCard } from "../SaveContactCard";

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
 * @returns The page: headline, then one tag card with verified contact buttons and three steps.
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
    <Page
      label="lost & found"
      titleSize="h1"
      title={item ? `You found my ${item}.` : "You found something of mine."}
      lede="Thank you. Tap a button, press send, and I will come and get it."
    >
      {/* The luggage tag: the one card with a 3px corner, and an eyelet for the string. */}
      <Card width={420} at={0.5} over={5} className="card--tag">
        <span aria-hidden="true" className="tag-eyelet" />

        <FoundPanel item={item} siteKey={siteKey} emailDomain={emailDomain} />

        <ol className="mt-6 border-t border-rule">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex items-baseline gap-4 border-b border-rule py-3.5">
              <span className="t-h2 w-5 shrink-0 text-ink-2">{index + 1}</span>
              <div>
                <p className="t-ui">{step.title}</p>
                <p className="t-small mt-0.5 text-ink-2">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5 flex flex-wrap items-baseline justify-between gap-3">
          <SaveContactCard siteKey={siteKey} />
          <span className="font-display text-[17px] text-ink">{ownerName}</span>
        </div>
      </Card>
    </Page>
  );
}
