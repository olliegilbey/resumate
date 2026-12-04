import { ResumeData, Company } from "@/types/resume";

/**
 * Calculate total number of bullet points across all companies and positions
 */
export function getTotalBullets(companies: Company[]): number {
  return companies.reduce(
    (sum, company) =>
      sum + company.children.reduce((posSum, pos) => posSum + pos.children.length, 0),
    0,
  );
}

/**
 * Calculate total number of positions across all companies
 */
export function getTotalPositions(companies: Company[]): number {
  return companies.reduce((sum, company) => sum + company.children.length, 0);
}

/**
 * Calculate all resume metrics at once
 */
export function getResumeMetrics(data: ResumeData) {
  return {
    totalCompanies: data.experience.length,
    totalPositions: getTotalPositions(data.experience),
    totalBullets: getTotalBullets(data.experience),
  };
}

/** Year a company ended, for ordering. No end date means current, which sorts first. */
function endYear(company: Company): number {
  if (!company.dateEnd) return 9999;
  const match = company.dateEnd.match(/(\d{4})/);
  return match?.[1] ? parseInt(match[1], 10) : 2000;
}

/**
 * The name of the current role: the first position of the company the
 * experience explorer lists first (most recent end year, no end date first;
 * ties keep their order in the data).
 *
 * @param data - The resume data.
 * @returns The position name, or `null` when there is no experience or the
 *   first company has no positions.
 *
 * @example
 * currentRole(data); // "GTM Engineering Lead"
 */
export function currentRole(data: ResumeData): string | null {
  const first = [...data.experience].sort((a, b) => endYear(b) - endYear(a))[0];
  return first?.children[0]?.name || null;
}
