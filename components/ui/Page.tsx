/**
 * Page: the frame every page is built from.
 *
 * Top to bottom: the sky (mono label, the `<h1>`, an optional lede and any
 * extra sky content such as a search field), then the page's cards, then the
 * footer card, then an empty tail ply so the lines run on past the footer.
 * The `<main>` is the `.lines-root` the line runtime looks for.
 *
 * The sky is a ply too. Its bare header card (no fill, no border) tells the
 * runtime where the water starts: `data-rest="22"` puts the first line 22px
 * under the header's lowest ink, `data-over="34"` is the most the first
 * crests may cover of it, and `data-ink="-2"` reaches 2px past the content
 * box to take in the title's descenders.
 *
 * @module components/ui/Page
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card, PlyLines } from "./Card";
import { Footer } from "./Footer";

/**
 * Props for {@link Page}.
 *
 * @example
 * const props: PageProps = { title: "Videos", titleSize: "h1", children: null };
 * <Page {...props} />
 */
export interface PageProps {
  /** Mono label above the title, e.g. the current role and place. */
  label?: string;
  /** The page's one `<h1>`. */
  title: ReactNode;
  /** `display` (home, the name) or `h1` (every other page). Default `display`. */
  titleSize?: "display" | "h1";
  /** One sentence under the title. */
  lede?: ReactNode;
  /** Anything else that belongs in the sky, under the lede (a search field). */
  sky?: ReactNode;
  /** The page's cards. */
  children: ReactNode;
}

/**
 * Renders the page frame: sky, cards, footer card, tail.
 *
 * A server component. The lines are drawn later by the runtime; without it
 * the page is paper and bordered cards.
 *
 * @example
 * <Page label="builder · lisbon" title="Juno Halloran">
 *   <Card width={530} at={0.86}>…</Card>
 *   <Card width={380} at={0.3} over={5}>…</Card>
 * </Page>
 *
 * @example
 * <Page title="Resume" titleSize="h1" lede="Pick a role and download a PDF.">
 *   <Card width={560} at={0.2}>…</Card>
 * </Page>
 */
export function Page({ label, title, titleSize = "display", lede, sky, children }: PageProps) {
  return (
    <main className="lines-root">
      <div className="ply">
        <PlyLines />
        <header className="card card--bare card--sky" data-ink="-2" data-over="34" data-rest="22">
          {label && <p className="t-label text-ink-3">{label}</p>}
          <h1
            className={cn(
              titleSize === "display" ? "t-display" : "t-h1",
              label && "mt-3",
              "[overflow-wrap:anywhere]",
            )}
          >
            {title}
          </h1>
          {lede && <p className="t-lede mt-4 max-w-[680px]">{lede}</p>}
          {sky && <div className="mt-6">{sky}</div>}
        </header>
      </div>
      {children}
      <Card width={470} at={0.16} ink={3} over={4} as="div" className="mb-0">
        <Footer />
      </Card>
      <div className="ply">
        <PlyLines />
        <div className="card card--bare card--tail" />
      </div>
    </main>
  );
}
