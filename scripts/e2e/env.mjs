/**
 * Environment shared by every harness that serves the site with fixture data.
 *
 * Test values only; nothing here is secret. Both `scripts/visual/server.mjs`
 * and `scripts/e2e/serve.mjs` spread this into the server's environment.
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
  // Builds the e2e probe into the line runtime (window.__lines) and opens the /dev pages.
  NEXT_PUBLIC_E2E: "1",
  // Empty, so a developer's .env.local cannot send test traffic to live analytics or webhooks.
  NEXT_PUBLIC_POSTHOG_KEY: "",
  POSTHOG_API_KEY: "",
  N8N_WEBHOOK_URL: "",
  N8N_WEBHOOK_SECRET: "",
};
