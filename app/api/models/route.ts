/**
 * GET /api/models
 *
 * Says which of the AI models named in `AI_MODELS` can be used right now.
 * The list itself is fixed in code: a provider's catalog only switches an
 * entry on or off, it never adds one. So a model a provider offers but the
 * code does not name (a Claude Fable model, say) is never listed.
 *
 * Cerebras is asked for its catalog; Anthropic is asked about each Claude
 * model by id. Requests are proxied so API keys stay server-side.
 * Response is cached for 5 minutes to avoid hammering upstream.
 */

import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { AI_MODELS, type AIProvider, type ModelAvailability } from "@/lib/ai/providers/types";

const CEREBRAS_MODELS_URL = "https://api.cerebras.ai/v1/models";

/**
 * In-memory cache: stores result + timestamp.
 * NOTE: In serverless (Vercel), each function instance has its own cache.
 * Cold starts trigger fresh fetches. This is acceptable for non-critical
 * availability data — staleness window is at most 5 minutes per instance.
 */
let cache: { data: ModelAvailability[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CerebrasModelEntry {
  id: string;
  object: string;
  created: number;
  owned_by: string;
}

interface CerebrasModelsResponse {
  object: string;
  data: CerebrasModelEntry[];
}

/**
 * What Anthropic says about one model id.
 *
 * - `ok`: it knows the model.
 * - `missing`: it has no such model (404), so a request would fail.
 * - `rejected`: it refused the key (401 or 403), so every request would fail.
 * - `unknown`: it could not say (network, timeout, rate limit, server error).
 */
type AnthropicStatus = "ok" | "missing" | "rejected" | "unknown";

/**
 * Ask Anthropic whether it knows `model`. The id may be an alias: the
 * endpoint resolves it. Never throws.
 *
 * @param client An Anthropic client holding the key.
 * @param model The vendor's model id, from `AI_MODELS`.
 * @returns What Anthropic said.
 * @example
 * const client = new Anthropic({ apiKey, timeout: 5000, maxRetries: 0 });
 * await anthropicStatus(client, "claude-haiku-5-5"); // "ok"
 * await anthropicStatus(client, "claude-no-such-model"); // "missing"
 */
async function anthropicStatus(client: Anthropic, model: string): Promise<AnthropicStatus> {
  try {
    await client.models.retrieve(model);
    return "ok";
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 404) return "missing";
    if (status === 401 || status === 403) return "rejected";
    return "unknown";
  }
}

/**
 * The list is the same for every reader and changes rarely: the CDN keeps it
 * for five minutes and serves a stale copy for an hour while it refetches, so
 * most loads of `/resume` never reach this function.
 */
const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600",
};

export async function GET(): Promise<NextResponse<{ models: ModelAvailability[] }>> {
  // Return cached response if fresh
  if (cache && Date.now() - cache.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({ models: cache.data }, { headers: CACHE_HEADERS });
  }

  // Fetch available Cerebras models
  let cerebrasModelIds: string[] = [];
  let cerebrasFetchFailed = false;

  const apiKey = process.env.CEREBRAS_API_KEY;
  if (apiKey) {
    try {
      const response = await fetch(CEREBRAS_MODELS_URL, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(5000),
      });

      if (response.ok) {
        const data = (await response.json()) as CerebrasModelsResponse;
        cerebrasModelIds = data.data.map((m) => m.id);
      } else {
        cerebrasFetchFailed = true;
      }
    } catch {
      cerebrasFetchFailed = true;
    }
  }

  const entries = Object.entries(AI_MODELS) as [AIProvider, (typeof AI_MODELS)[AIProvider]][];

  // Ask Anthropic about each Claude model, all at once. No key: nothing to ask.
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const claude = new Map<AIProvider, AnthropicStatus>();
  if (anthropicKey) {
    const client = new Anthropic({ apiKey: anthropicKey, timeout: 5000, maxRetries: 0 });
    await Promise.all(
      entries
        .filter(([, config]) => config.provider === "anthropic")
        .map(async ([id, config]) => claude.set(id, await anthropicStatus(client, config.model))),
    );
  }

  // Build availability for each configured model
  const models: ModelAvailability[] = entries.map(([id, config]) => {
    if (config.provider === "cerebras") {
      if (!apiKey) {
        return {
          id,
          label: config.label,
          cost: config.cost,
          available: false,
          reason: "API key not configured",
        };
      }
      if (cerebrasFetchFailed) {
        // Can't confirm — assume available so user can try
        return { id, label: config.label, cost: config.cost, available: true };
      }
      const available = cerebrasModelIds.includes(config.model);
      return {
        id,
        label: config.label,
        cost: config.cost,
        available,
        ...(!available && { reason: "Model not available on provider" }),
      };
    }

    // Anthropic: needs a key, and a model Anthropic knows. When Anthropic
    // cannot say, assume available so the reader can try (as for Cerebras).
    if (config.provider === "anthropic") {
      const status = claude.get(id);
      const reason =
        status === undefined
          ? "Coming soon"
          : status === "missing"
            ? "Model not available on provider"
            : status === "rejected"
              ? "API key rejected"
              : undefined;
      return {
        id,
        label: config.label,
        cost: config.cost,
        available: !reason,
        ...(reason && { reason }),
      };
    }

    return {
      id,
      label: config.label,
      cost: config.cost,
      available: false,
      reason: "Unknown provider",
    };
  });

  // Cache the result
  cache = { data: models, timestamp: Date.now() };

  return NextResponse.json({ models }, { headers: CACHE_HEADERS });
}
