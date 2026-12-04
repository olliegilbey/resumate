/**
 * Environment shared by every harness that serves the site with fixture data.
 *
 * Test values only; nothing here is secret. `scripts/e2e/serve.mjs` spreads
 * this into the server's environment for every build, Lighthouse's included,
 * so it holds nothing that changes the shipped bytes. See {@link PROBE_ENV}
 * for what Playwright and the visual check add.
 *
 * @example
 * spawn("bunx", ["next", "start"], { env: { ...process.env, ...FIXTURE_ENV } });
 */
export const FIXTURE_ENV = {
  // https://developers.cloudflare.com/turnstile/troubleshooting/testing/
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  CONTACT_PHONE: "+15550100123",
  CONTACT_EMAIL_PERSONAL: "visual-check@example.com",
  NEXT_TELEMETRY_DISABLED: "1",
  // Empty, so a developer's .env.local cannot send test traffic to live analytics or webhooks.
  NEXT_PUBLIC_POSTHOG_KEY: "",
  POSTHOG_API_KEY: "",
  N8N_WEBHOOK_URL: "",
  N8N_WEBHOOK_SECRET: "",
};

/**
 * Builds the e2e probe into the line runtime (`window.__lines`) and opens the
 * `/dev` pages in a production build. Playwright's build and the visual check
 * add it; Lighthouse's build does not, so it measures the bytes that ship.
 *
 * @example
 * spawn("bunx", ["next", "build"], { env: { ...process.env, ...FIXTURE_ENV, ...PROBE_ENV } });
 */
export const PROBE_ENV = { NEXT_PUBLIC_E2E: "1" };
