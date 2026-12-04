import { DataExplorer } from "@/components/data/DataExplorer";
import resumeData from "@/data/resume-data.json";

/**
 * `/resume/view`: the experience explorer. `DataExplorer` renders the whole
 * page, `<main>` included, through the `Page` frame.
 *
 * @example
 * // Served at /resume/view
 */
export default function ResumeViewPage() {
  return <DataExplorer data={resumeData} />;
}
