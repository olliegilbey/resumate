/**
 * GET /api/models
 *
 * Says which of the AI models named in `AI_MODELS` can be used right now.
 * The entries are fixed in code: a provider's catalog only switches an entry
 * on or off, it never adds one. So a model family the code does not name
 * (Claude Fable, say) is never listed.
 *
 * Cerebras is asked for its catalog. A Claude entry is a family: Anthropic's
 * list says which model is the newest of it, and that model's name is the
 * label (see `claude-catalog.ts`). Requests are proxied so API keys stay
 * server-side. Response is cached for 5 minutes to avoid hammering upstream.
 */

import { NextResponse } from "next/server";
import { claudeCatalog, type ClaudeKey } from "@/lib/ai/providers/claude-catalog";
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

  // Ask Anthropic for the newest model of each Claude family. No key: nothing to ask.
  const catalog = process.env.ANTHROPIC_API_KEY ? await claudeCatalog() : null;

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

    // Anthropic: needs a key, and a model of the family in Anthropic's list.
    // When Anthropic cannot say, assume available so the reader can try (as
    // for Cerebras); the label is then the one named in the code.
    if (config.provider === "anthropic") {
      const listed = catalog?.status === "ok" ? catalog.models.get(id as ClaudeKey) : undefined;
      const reason = !catalog
        ? "Coming soon"
        : catalog.status === "rejected"
          ? "API key rejected"
          : catalog.status === "ok" && !listed
            ? "Model not available on provider"
            : undefined;
      return {
        id,
        label: listed?.label ?? config.label,
        cost: config.cost,
        available: !reason,
        ...(reason && { reason }),
        // Present only when Anthropic's list named the model: it tells a read
        // list from the fallback, which can carry the same label.
        ...(listed && { model: listed.model }),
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
