/**
 * Claude catalog: which Claude model each family slug stands for right now.
 *
 * The code names Claude families (`claude-opus`, `claude-sonnet`,
 * `claude-haiku`), not versions. Anthropic's model list says which model is
 * the newest of each family, so a new version is picked up with no code
 * change and no deploy. A family the code does not name (Fable, Mythos, or
 * one that does not exist yet) is never used.
 *
 * Server only: it reads `ANTHROPIC_API_KEY`.
 */

import Anthropic from "@anthropic-ai/sdk";
import { AI_MODELS, type AIProvider } from "./types";

/** A Claude family slug, such as `claude-sonnet`. */
export type ClaudeKey = Extract<AIProvider, `claude-${string}`>;

/** The model a family stands for: Anthropic's id and its display name. */
export interface ClaudeModel {
  model: string;
  label: string;
}

/**
 * What Anthropic said when asked for its list.
 *
 * - `ok`: it answered. `models` holds the newest model of each family.
 * - `rejected`: it refused the key (401 or 403), so every request would fail.
 * - `unknown`: it could not say (no key, network, timeout, rate limit, server error).
 */
export type ClaudeCatalog =
  | { status: "ok"; models: Map<ClaudeKey, ClaudeModel> }
  | { status: "rejected" }
  | { status: "unknown" };

/**
 * The fields read from one entry of Anthropic's list. `line` and `lifecycle`
 * are newer than the installed SDK's types, so they are optional here.
 */
export interface ListedModel {
  id: string;
  display_name: string;
  /** The family, such as `opus`. `null`: in no family. Absent: not sent. */
  line?: string | null;
  /** `active`, `deprecated` or `retired`. Absent: not sent, taken as active. */
  lifecycle?: string;
}

/** A good answer changes rarely: ask Anthropic at most once an hour. */
const OK_TTL_MS = 60 * 60 * 1000;
/** A failed answer may be a blip: ask again after a minute. */
const FAILED_TTL_MS = 60 * 1000;

/** Per server instance. A cold start asks once. */
let cached: { catalog: ClaudeCatalog; until: number } | null = null;

/** Whether `key` is a Claude family the code names. */
function isClaudeKey(key: string): key is ClaudeKey {
  return (AI_MODELS as Record<string, { provider: string }>)[key]?.provider === "anthropic";
}

/**
 * The family of a listed model. Anthropic's `line` field wins. Only when the
 * field is not sent at all is the family read from the id: its first part
 * made of letters only (`claude-3-5-haiku-20241022` gives `haiku`).
 */
function lineOf(listed: ListedModel): string | null {
  if (listed.line !== undefined) return listed.line;
  const [brand, ...parts] = listed.id.split("-");
  if (brand !== "claude") return null;
  return parts.find((part) => /^[a-z]+$/.test(part)) ?? null;
}

/**
 * Pick the newest model of each Claude family the code names.
 *
 * @param listed Anthropic's list, in its own order: newest first.
 * @returns One model per family found. Families the code does not name, and
 *   models that are deprecated or retired, are left out.
 * @example
 * newestPerLine([
 *   { id: "claude-fable-5-2", display_name: "Claude Fable 5.2", line: "fable" },
 *   { id: "claude-sonnet-6", display_name: "Claude Sonnet 6", line: "sonnet" },
 *   { id: "claude-sonnet-5-5", display_name: "Claude Sonnet 5.5", line: "sonnet" },
 * ]);
 * // Map { "claude-sonnet" => { model: "claude-sonnet-6", label: "Claude Sonnet 6" } }
 */
export function newestPerLine(listed: readonly ListedModel[]): Map<ClaudeKey, ClaudeModel> {
  const newest = new Map<ClaudeKey, ClaudeModel>();
  for (const entry of listed) {
    if (entry.lifecycle !== undefined && entry.lifecycle !== "active") continue;
    const key = `claude-${lineOf(entry)}`;
    if (!isClaudeKey(key) || newest.has(key)) continue;
    newest.set(key, { model: entry.id, label: entry.display_name });
  }
  return newest;
}

/** Ask Anthropic for its list now. Never throws. */
async function askAnthropic(apiKey: string): Promise<ClaudeCatalog> {
  try {
    const client = new Anthropic({ apiKey, timeout: 5000, maxRetries: 0 });
    // One page holds every model: the list is far shorter than the 1000 limit.
    const page = await client.models.list({ limit: 1000 });
    return { status: "ok", models: newestPerLine(page.data) };
  } catch (error) {
    const status = (error as { status?: number }).status;
    return { status: status === 401 || status === 403 ? "rejected" : "unknown" };
  }
}

/**
 * The newest model of each Claude family, as Anthropic lists them. A good
 * answer is kept for an hour and a failed one for a minute. Never throws.
 *
 * @returns What Anthropic said. `unknown` when no key is set.
 * @example
 * const catalog = await claudeCatalog();
 * if (catalog.status === "ok") catalog.models.get("claude-haiku")?.model; // "claude-haiku-5-5"
 */
export async function claudeCatalog(): Promise<ClaudeCatalog> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { status: "unknown" };
  if (cached && Date.now() < cached.until) return cached.catalog;

  const catalog = await askAnthropic(apiKey);
  cached = {
    catalog,
    until: Date.now() + (catalog.status === "ok" ? OK_TTL_MS : FAILED_TTL_MS),
  };
  return catalog;
}

/**
 * The model to send a request to for one Claude family. When Anthropic cannot
 * say, or lists no model of the family, this is the model named in
 * `AI_MODELS`. Never throws.
 *
 * @param key The family slug.
 * @returns The model id and its display name.
 * @example
 * (await claudeModel("claude-sonnet")).model; // "claude-sonnet-5-5", or a newer one
 */
export async function claudeModel(key: ClaudeKey): Promise<ClaudeModel> {
  const catalog = await claudeCatalog();
  const listed = catalog.status === "ok" ? catalog.models.get(key) : undefined;
  return listed ?? { model: AI_MODELS[key].model, label: AI_MODELS[key].label };
}
