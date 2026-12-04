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
};
