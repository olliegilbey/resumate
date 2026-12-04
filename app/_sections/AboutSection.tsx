/**
 * About copy for the landing page.
 *
 * The summary paragraph and the optional interests sentence. Pure
 * presentational: the page wraps it in a `Card` and omits the card when
 * {@link hasAbout} is false.
 *
 * @module app/_sections/AboutSection
 */

interface AboutSectionProps {
  summary?: string | null;
  interests?: readonly string[] | null;
}

/**
 * Whether there is anything to show in the about card.
 *
 * @example
 * hasAbout({ summary: "", interests: [] }); // false
 */
export function hasAbout({ summary, interests }: AboutSectionProps): boolean {
  return Boolean(summary) || Boolean(interests && interests.length > 0);
}

/**
 * The summary and interests paragraphs. Renders only the parts that exist.
 *
 * @param summary - The summary paragraph.
 * @param interests - Optional list of personal interests.
 *
 * @example
 * <Card width={560} at={0.12} over={5}>
 *   <AboutSection summary="Builds the tools a sales team runs on." interests={["sailing"]} />
 * </Card>
 */
export function AboutSection({ summary, interests }: AboutSectionProps) {
  return (
    <>
      {summary && <p className="t-body">{summary}</p>}
      {interests && interests.length > 0 && (
        <p className={summary ? "t-body mt-3.5" : "t-body"}>
          When not working, you&apos;ll find me exploring: {interests.join(", ")}.
        </p>
      )}
    </>
  );
}
