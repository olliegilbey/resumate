import { Card } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";
import { TextLink } from "@/components/ui/TextLink";
import { ResumeDownload } from "@/components/data/ResumeDownload";
import resumeData from "@/data/resume-data.json";

/**
 * `/resume`: pick a role profile or paste a job description, and download a
 * two-page PDF compiled in the browser (24 bullets by default).
 *
 * A server component. The download form is the client island; progress and
 * Turnstile open in a modal from it.
 *
 * @example
 * // Rendered by Next.js for the `/resume` route.
 * <ResumePage />
 */
export default function ResumePage() {
  return (
    <Page
      title="Resume"
      titleSize="h1"
      lede="Pick a role, or paste a job description, and get a two-page PDF built for it."
      sky={<TextLink href="/resume/view">See all experience</TextLink>}
    >
      <Card width={520} at={0.2}>
        <ResumeDownload resumeData={resumeData} />
      </Card>

      <Card width={430} at={0.85} over={5}>
        <h2 className="t-h2">What is Resumate?</h2>
        <div className="t-body mt-4 flex flex-col gap-3.5 text-ink-2">
          <p>
            <strong className="font-medium text-ink">Resumate</strong> is an intelligent resume
            curation system that uses AI to tailor resumes to specific job descriptions, or
            heuristic scoring against predefined role profiles.
          </p>
          <p>
            Explore all of my professional experience in an interactive format, search by tags or
            skills, then download a tailored PDF compiled client-side with Rust/WASM.
          </p>
          <h3 className="t-ui text-ink">Features</h3>
          <ul className="list-disc pl-5 marker:text-ink-3">
            <li>AI-powered bullet selection via job description</li>
            <li>Heuristic role-based scoring and selection</li>
            <li>Dynamic PDF generation with Rust/WASM (client-side)</li>
            <li>Interactive experience explorer with tag filtering</li>
          </ul>
        </div>
      </Card>
    </Page>
  );
}
