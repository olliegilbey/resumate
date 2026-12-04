import type { Page } from "@playwright/test";

/**
 * The pages every end-to-end check walks.
 *
 * @example
 * for (const route of ROUTES) await page.goto(route);
 */
export const ROUTES = ["/", "/resume", "/resume/view", "/videos", "/found/jacket"] as const;

/**
 * Collect console errors and uncaught page errors as they happen.
 *
 * Attach before navigation. The returned array is live: it keeps filling as
 * the page runs.
 *
 * One environmental case is skipped: a console error whose failing resource
 * lives under `/_vercel/` (Speed Insights and friends). Those paths exist only
 * on Vercel's platform, so off-platform they 404. The match uses the message's
 * `location().url`, never its text, so every other failed resource still counts.
 *
 * @param page - The page to listen on.
 * @returns The live list of `console.error` texts and `pageerror` messages.
 *
 * @example
 * const errors = await collectConsoleErrors(page);
 * await page.goto("/");
 * expect(errors).toEqual([]);
 */
export async function collectConsoleErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  /* eslint-disable functional/immutable-data -- the returned array is live by design */
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (
      new URL(message.location().url || "about:blank", "http://x").pathname.startsWith("/_vercel/")
    )
      return;
    errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  /* eslint-enable functional/immutable-data */
  return errors;
}
