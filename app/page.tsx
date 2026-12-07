/**
 * Landing page: the name in the sky, then three cards in the lines.
 *
 * A server component. The contact-card button is the only client piece.
 *
 * @module app/page
 */

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";
import { RouteRow } from "@/components/ui/RouteRow";
import { TextLink } from "@/components/ui/TextLink";
import resumeData from "@/data/resume-data.json";
import { currentRole } from "@/lib/resume-metrics";
import type { ResumeData } from "@/types/resume";
import { AboutSection, hasAbout } from "./_sections/AboutSection";
import { ContactCardButton } from "./_sections/ContactCardButton";

/**
 * The name for the `<h1>`. Two words or more break after the first word;
 * one word stays on one line.
 *
 * @example
 * nameLines("Juno Halloran"); // ["Juno", "Halloran"]
 */
function nameLines(name: string): [string] | [string, string] {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  return rest.length > 0 ? [first, rest.join(" ")] : [first];
}

/** The landing page. */
export default function HomePage() {
  const data = resumeData as unknown as ResumeData;
  const { personal } = data;

  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  if (!siteKey) console.error("NEXT_PUBLIC_TURNSTILE_SITE_KEY is not configured");

  const label =
    [currentRole(data), personal?.location].filter(Boolean).join(" · ").toLowerCase() || undefined;
  const [first, second] = nameLines(personal?.name || "Name Not Available");

  return (
    <Page
      label={label}
      title={
        second ? (
          <>
            {/* The space keeps the two words apart in the heading's accessible name. */}
            {first} <br />
            {second}
          </>
        ) : (
          first
        )
      }
    >
      <Card width={530} at={0.86}>
        {personal?.tagline && <p className="t-lede mb-5">{personal.tagline}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <ContactCardButton siteKey={siteKey} />
          {personal?.calendar && (
            <Button
              as="a"
              href={personal.calendar}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="lg"
            >
              Book a call
            </Button>
          )}
          {(personal?.linkedin || personal?.github) && (
            <span className="inline-flex gap-[22px] text-[14.5px] sm:ml-2.5">
              {personal.linkedin && (
                <TextLink href={`https://linkedin.com/in/${personal.linkedin}`} external>
                  LinkedIn
                </TextLink>
              )}
              {personal.github && (
                <TextLink href={`https://github.com/${personal.github}`} external>
                  GitHub
                </TextLink>
              )}
            </span>
          )}
        </div>
      </Card>
      {hasAbout(data) && (
        <Card width={560} at={0.12} over={5}>
          <AboutSection summary={data.summary} interests={data.interests} />
        </Card>
      )}
      {/* ink: the last row has no padding under it, so its words end 2px above the card's
          padding. The lines are held back from there; a larger number lets them rest on the words. */}
      <Card width={420} at={0.7} ink={2} over={5}>
        <RouteRow href="/resume/view" title="Experience" description="Everything I’ve done" />
        <RouteRow href="/resume" title="Resume" description="A PDF built for the role" />
        <RouteRow
          href="https://nalu.ollie.gg"
          title="Nalu"
          description="Duolingo for anything"
          external
        />
      </Card>
    </Page>
  );
}
