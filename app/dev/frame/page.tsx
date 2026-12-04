/**
 * Dev-only proof of the page frame: a sky title, cards at different widths
 * and placements, a floating card in its own column, and a modal. Not linked
 * from anywhere.
 *
 * Served by `next dev` and by builds with `NEXT_PUBLIC_E2E` set; any other
 * production build answers 404.
 *
 * @module app/dev/frame/page
 */
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";
import { ModalDemo } from "./ModalDemo";

/**
 * Renders the frame proof page.
 *
 * @example
 * // just visual /dev/frame
 */
export default function FramePage() {
  if (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_E2E) notFound();

  return (
    <Page
      label="builder · lisbon"
      title="Juno Halloran"
      lede="Builds the tools a sales team runs on."
    >
      <Card width={530} at={0.86}>
        <p className="t-lede">
          A card placed to the right, so the swell shows beside it on the left.
        </p>
        <div className="mt-5">
          <ModalDemo />
        </div>
      </Card>
      <Card width={430} at={0.2} over={5}>
        <p className="t-body">
          A card of text, set near the left. The lines below it pass in front of its foot, so it
          stands in the water.
        </p>
        <p className="t-body mt-3">Its limit is 5px of a line of text.</p>
      </Card>
      {/* A floating card needs its own column: a sticky ply is bounded by its parent. */}
      <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)]">
        <div>
          <Card width={300} at={0} float="lg">
            <p className="t-label text-ink-3">float lg</p>
            <p className="t-body mt-2">From 1024px this card stays put 24px from the top.</p>
          </Card>
        </div>
        <div>
          <Card width={680} at={0.4} over={5} as="article">
            <p className="t-body">
              The widest card, the reading column. Below 768px every card takes the full width and
              the placement is ignored.
            </p>
          </Card>
          {[0.1, 0.7, 0.3].map((at) => (
            <Card key={at} width={420} at={at} over={5}>
              <p className="t-body">
                A card in the main column, placed at {at}. The floating card stays beside these
                while they scroll.
              </p>
            </Card>
          ))}
        </div>
      </div>
    </Page>
  );
}
