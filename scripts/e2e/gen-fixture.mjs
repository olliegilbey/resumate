/**
 * Generate the synthetic resume the end-to-end tests run on.
 *
 * Everything here is invented. The person, companies and bullets are fictional.
 * The output is deterministic: a seeded PRNG (mulberry32) and fixed phrase lists
 * mean two runs give a byte-identical file.
 *
 * Run with: bun run fixture:gen   (or: just fixture-gen)
 * Writes:   e2e/fixtures/resume-data.json
 */

import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const SEED = 20261204;
const OUT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "e2e",
  "fixtures",
  "resume-data.json",
);

/** Small seeded PRNG. Returns a function giving floats in [0, 1). */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const pick = (list) => list[Math.floor(rand() * list.length)];

/** The 20 tags. Every one is used, so the tag list has a known length. */
// prettier-ignore
const TAGS = ["automation", "crm", "outbound", "enablement", "analytics", "api", "integrations", "data-modeling", "docs", "community", "workshops", "roadmap", "discovery", "experimentation", "pricing", "onboarding", "reporting", "leadership", "security", "payments"];

// prettier-ignore
const VERBS = ["Built", "Shipped", "Rebuilt", "Designed", "Automated", "Launched", "Streamlined", "Introduced", "Rolled out", "Standardised", "Prototyped", "Tuned"];
// prettier-ignore
const OBJECTS = ["the lead routing rules", "a usage dashboard", "the partner onboarding flow", "a billing sync", "the renewal reminders", "a self-serve sandbox", "the weekly forecast report", "an invoice matching job", "the quote approval flow", "a customer health score", "the sample data loader", "a webhook relay", "the release notes process", "a territory planning sheet", "the trial signup form"];
// prettier-ignore
const OUTCOMES = ["which cut manual work by a third", "so the team stopped chasing spreadsheets", "and gave managers a single weekly view", "which lifted trial conversion by 8%", "so new hires were productive in days", "and removed a recurring support queue", "which saved about six hours a week", "and made handoffs between teams clear", "so errors fell to near zero", "which shortened the quote cycle by two days", "and kept the numbers honest", "so partners could start without a call"];
/** The five bullets that mention the word the specs search for. */
const PIPELINE_AT = new Set([7, 31, 55, 79, 103]);
// prettier-ignore
const PIPELINE_TEXT = ["Rebuilt the deal pipeline stages so every handoff had one clear owner", "Cleaned up the pipeline report and cut review meetings from an hour to twenty minutes", "Added pipeline alerts that flagged stalled deals within a day", "Wrote the pipeline forecast model finance used for quarterly planning", "Merged two pipeline views into one so the team trusted a single number"];

/**
 * Companies, newest first. Each row is [id, name, location, start, end, priority, positions].
 * Each position is [id, name, start, end, bulletCount]. A null end means "Present".
 */
// prettier-ignore
const COMPANIES = [
  ["northwind-labs", "Northwind Labs", "Lisbon, Portugal", "2023-03", null, 10, [["northwind-lead", "GTM Engineering Lead", "2024-06", null, 14], ["northwind-eng", "GTM Engineer", "2023-03", "2024-05", 13]]],
  ["halcyon-freight", "Halcyon Freight", "Remote", "2020-09", "2023-02", 9, [["halcyon-pm", "Senior Product Manager", "2022-04", "2023-02", 14], ["halcyon-analyst", "Revenue Operations Analyst", "2020-09", "2022-03", 13]]],
  ["paper-kite", "Paper Kite", "Porto, Portugal", "2018-05", "2020-08", 8, [["paper-kite-dev", "Developer Advocate", "2019-02", "2020-08", 13], ["paper-kite-se", "Solutions Engineer", "2018-05", "2019-01", 13]]],
  ["tidewater-bank", "Tidewater Bank", "London, United Kingdom", "2016-07", "2018-04", 7, [["tidewater-analyst", "Business Analyst", "2016-07", "2018-04", 14]]],
  ["quillon", "Quillon", "Dublin, Ireland", "2014-09", "2016-06", 6, [["quillon-cs", "Customer Success Associate", "2014-09", "2016-06", 13]]],
  ["ember-and-oak", "Ember & Oak", "Bristol, United Kingdom", "2013-06", "2014-08", 5, [["ember-oak-ops", "Operations Assistant", "2013-06", "2014-08", 13]]],
];

/** Two distinct tags for a company or position. */
const pickTags = () => {
  const first = pick(TAGS);
  return [first, pick(TAGS.filter((t) => t !== first))];
};

let bulletIndex = 0;
const seen = new Set();

/** Draw a phrase combination not used by an earlier bullet. */
function freshText() {
  const text = `${pick(VERBS)} ${pick(OBJECTS)}, ${pick(OUTCOMES)}.`;
  if (seen.has(text)) return freshText();
  seen.add(text);
  return text;
}

/** Build one bullet. Index drives the guaranteed tags so coverage never depends on luck. */
function makeBullet(posId) {
  const i = bulletIndex++;
  const description = PIPELINE_AT.has(i)
    ? `${PIPELINE_TEXT[[...PIPELINE_AT].indexOf(i)]}.`
    : freshText();
  // Cycling the first tag uses all 20 six times; every eighth bullet also gets automation.
  const tags = new Set([TAGS[i % TAGS.length]]);
  if (i % 8 === 0) tags.add("automation");
  const extra = Math.floor(rand() * 3); // 0 to 2 more
  for (let k = 0; k < extra && tags.size < 3; k++) tags.add(pick(TAGS));
  const bullet = {
    id: `${posId}-b${String(i + 1).padStart(3, "0")}`,
    description,
    tags: [...tags],
    priority: 1 + Math.floor(rand() * 10),
  };
  if (i % 5 === 4) {
    bullet.summary = "Invented context for the end-to-end fixture. It describes no real work.";
  }
  return bullet;
}

const experience = COMPANIES.map(
  ([id, name, location, dateStart, dateEnd, priority, positions]) => ({
    id,
    name,
    location,
    priority,
    tags: pickTags(),
    children: positions.map(([posId, posName, posStart, posEnd, count]) => ({
      id: posId,
      name: posName,
      description: `${posName} at ${name}. Invented for tests.`,
      priority: 8,
      tags: pickTags(),
      children: Array.from({ length: count }, () => makeBullet(posId)),
      dateStart: posStart,
      ...(posEnd ? { dateEnd: posEnd } : {}),
    })),
    dateStart,
    ...(dateEnd ? { dateEnd } : {}),
  }),
);

const profile = (id, name, description, tagWeights) => ({
  id,
  name,
  description,
  tagWeights,
  scoringWeights: { tagRelevance: 0.6, priority: 0.4 },
});

const data = {
  personal: {
    name: "Juno Halloran",
    fullName: "Juno Halloran",
    nickname: "Juno",
    email: "juno@example.com",
    phone: "+15550100123",
    location: "Lisbon, Portugal",
    linkedin: "juno-halloran-example",
    github: "juno-example",
    website: "https://example.com",
    calendar: "https://cal.example.com/juno",
    tagline: "Builds the tools a sales team runs on.",
  },
  summary:
    "Fictional operator who turns messy sales processes into small, reliable tools. Invented for tests.",
  interests: ["Trail running", "Letterpress printing", "Sourdough"],
  experience,
  skills: {
    technical: ["TypeScript", "SQL", "Python", "Webhooks"],
    soft: ["Facilitation", "Writing", "Prioritisation"],
  },
  education: [
    {
      degree: "Business Information Systems",
      degreeType: "BSc",
      institution: "University of Examplia",
      location: "Bristol, United Kingdom",
      year: "2013",
      coursework: ["Databases", "Operations Research"],
      societies: ["Chess Society"],
    },
  ],
  roleProfiles: [
    profile("gtm-engineer", "GTM Engineer", "Tooling and automation for sales and revenue teams", {
      automation: 1.0,
      crm: 0.9,
      integrations: 0.9,
      api: 0.8,
      outbound: 0.8,
      analytics: 0.7,
      "data-modeling": 0.6,
      reporting: 0.5,
    }),
    profile(
      "developer-relations",
      "Developer Relations",
      "Community, docs and developer education",
      {
        community: 1.0,
        docs: 0.9,
        workshops: 0.9,
        enablement: 0.8,
        api: 0.8,
        onboarding: 0.7,
        integrations: 0.6,
        leadership: 0.5,
      },
    ),
    profile(
      "product-manager",
      "Product Manager",
      "Product leadership driven by discovery and data",
      {
        roadmap: 1.0,
        discovery: 0.9,
        experimentation: 0.9,
        pricing: 0.8,
        analytics: 0.8,
        leadership: 0.7,
        onboarding: 0.6,
        payments: 0.5,
      },
    ),
  ],
};

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
console.warn(`wrote ${path.relative(process.cwd(), OUT)} (${bulletIndex} bullets)`);
