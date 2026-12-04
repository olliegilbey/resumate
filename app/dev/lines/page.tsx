/**
 * Dev-only proof of the layer lines: a page of 40 cards, about 20 screens
 * long, for the e2e line tests and for judging the lines by eye. `?short=1`
 * renders one card, so the page is shorter than the screen. `?tall=1` makes
 * card 3 about four screens tall, so its canvas must move its window as the
 * page scrolls. Not linked from anywhere.
 *
 * Served by `next dev` and by builds with `NEXT_PUBLIC_E2E` set; any other
 * production build answers 404.
 *
 * @module app/dev/lines/page
 */
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";
import { PressButton } from "./PressButton";

const WIDTHS = [520, 430, 600, 380, 680, 470, 560];
/** Extra height under the text, so cards differ in height. */
const EXTRA = [0, 120, 40, 200, 80, 0, 160, 60];
/** Card 3's extra height with `?tall=1`. */
const TALL = 3200;

/** Card `i`'s width, placement and extra height. Fixed, so every load is the same page. */
const cardAt = (i: number) => ({
  width: WIDTHS[i % WIDTHS.length] as number,
  // Steps of 0.37 round the grid: neighbours never share a placement. The first card sits left.
  at: Math.round(((0.08 + i * 0.37) % 1) * 100) / 100,
  extra: EXTRA[i % EXTRA.length] as number,
});

/**
 * Renders the lines proof page.
 *
 * @example
 * // just visual /dev/lines
 */
export default async function LinesPage({
  searchParams,
}: {
  searchParams: Promise<{ short?: string; tall?: string }>;
}) {
  if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_E2E) notFound();
  const params = await searchParams;
  const count = params.short ? 1 : 40;

  return (
    <Page label="dev · lines" title="Lines" lede="Forty cards in the water, for the line tests.">
      {Array.from({ length: count }, (_, i) => {
        const { width, at } = cardAt(i);
        const extra = params.tall && i == 2 ? TALL : cardAt(i).extra;
        return (
          <Card key={i} width={width} at={at}>
            <p className="t-label text-ink-3">card {i + 1}</p>
            <p className="t-body mt-2">
              A card of width {width} placed at {at}. The lines behind it run under its foot, and
              the lines below it pass in front.
            </p>
            <p className="t-body mt-3">
              Its button is its lowest thing, so a crest may cover up to 10px of it, and a click
              there still reaches it.
            </p>
            {extra > 0 && <div style={{ height: extra }} aria-hidden="true" />}
            <div className="mt-5">
              <PressButton>Press {i + 1}</PressButton>
            </div>
          </Card>
        );
      })}
    </Page>
  );
}
