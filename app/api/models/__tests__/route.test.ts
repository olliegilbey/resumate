/**
 * API Route Tests: /api/models
 *
 * Tests the model availability endpoint. It asks Cerebras for its catalog and
 * asks Anthropic for its model list, to determine which AI models are live and
 * which Claude model each family stands for.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

/** What Anthropic answers when asked for its model list. */
const list = vi.fn<(params: unknown) => Promise<unknown>>();
/** The options each Anthropic client was built with. */
const clientOptions = vi.fn<(options: unknown) => void>();

vi.mock("@anthropic-ai/sdk", () => ({
  default: vi.fn().mockImplementation((options: unknown) => {
    clientOptions(options);
    return { models: { list } };
  }),
}));

/** An error as the Anthropic SDK throws it: an `Error` with the HTTP status. */
const apiError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

/** One active entry of Anthropic's list. */
const claude = (id: string, display_name: string, line: string) => ({
  id,
  display_name,
  line,
  lifecycle: "active",
  type: "model",
});

/** Anthropic's list, newest first: a Fable model, and a Sonnet newer than the code names. */
const mockClaudeModels = [
  claude("claude-fable-5-2", "Claude Fable 5.2", "fable"),
  claude("claude-sonnet-6", "Claude Sonnet 6", "sonnet"),
  claude("claude-opus-5-5", "Claude Opus 5.5", "opus"),
  claude("claude-sonnet-5-5", "Claude Sonnet 5.5", "sonnet"),
  claude("claude-haiku-5-5", "Claude Haiku 5.5", "haiku"),
];

// Mock Cerebras API response
const mockCerebrasModels = {
  object: "list",
  data: [
    { id: "gpt-oss-120b", object: "model", created: 1700000000, owned_by: "Cerebras" },
    { id: "zai-glm-4.7", object: "model", created: 1700000000, owned_by: "Cerebras" },
    {
      id: "qwen-3-235b-a22b-instruct-2507",
      object: "model",
      created: 1700000000,
      owned_by: "Alibaba",
    },
    { id: "llama3.1-8b", object: "model", created: 1721692800, owned_by: "Meta" },
  ],
};

let originalFetch: typeof global.fetch;
let originalCerebrasKey: string | undefined;
let originalAnthropicKey: string | undefined;

describe("GET /api/models", () => {
  beforeEach(() => {
    originalFetch = global.fetch;
    originalCerebrasKey = process.env.CEREBRAS_API_KEY;
    originalAnthropicKey = process.env.ANTHROPIC_API_KEY;
    process.env.CEREBRAS_API_KEY = "test-key";
    delete process.env.ANTHROPIC_API_KEY;
    list.mockReset().mockResolvedValue({ data: mockClaudeModels });
    clientOptions.mockReset();
    // Clear module-level cache by re-importing (cache is module-scoped)
    vi.resetModules();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.CEREBRAS_API_KEY = originalCerebrasKey;
    process.env.ANTHROPIC_API_KEY = originalAnthropicKey;
  });

  it("returns available models from Cerebras", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCerebrasModels),
    }) as unknown as typeof fetch;

    // Re-import to get fresh cache
    const { GET: freshGET } = await import("../route");
    const response = await freshGET();
    const body = (await response.json()) as any;

    expect(body.models).toBeDefined();
    expect(Array.isArray(body.models)).toBe(true);

    // Cerebras models should be available
    const cerebrasGptOss = body.models.find((m: { id: string }) => m.id === "cerebras-gpt-oss");
    expect(cerebrasGptOss).toBeDefined();
    expect(cerebrasGptOss.available).toBe(true);

    const cerebrasZai = body.models.find((m: { id: string }) => m.id === "cerebras-zai");
    expect(cerebrasZai).toBeDefined();
    expect(cerebrasZai.available).toBe(true);

    const cerebrasQwen = body.models.find((m: { id: string }) => m.id === "cerebras-qwen");
    expect(cerebrasQwen).toBeDefined();
    expect(cerebrasQwen.available).toBe(true);

    const cerebrasLlama = body.models.find((m: { id: string }) => m.id === "cerebras-llama");
    expect(cerebrasLlama).toBeDefined();
    expect(cerebrasLlama.available).toBe(true);

    // Claude models should be unavailable (no ANTHROPIC_API_KEY set)
    const claudeSonnet = body.models.find((m: { id: string }) => m.id === "claude-sonnet");
    expect(claudeSonnet).toBeDefined();
    expect(claudeSonnet.available).toBe(false);
    expect(claudeSonnet.reason).toBe("Coming soon");

    const claudeHaiku = body.models.find((m: { id: string }) => m.id === "claude-haiku");
    expect(claudeHaiku).toBeDefined();
    expect(claudeHaiku.available).toBe(false);

    // With no key there is nothing to ask Anthropic.
    expect(list).not.toHaveBeenCalled();
  });

  it("marks Anthropic models available when API key is set", async () => {
    process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCerebrasModels),
    }) as unknown as typeof fetch;

    const { GET: freshGET } = await import("../route");
    const response = await freshGET();
    const body = (await response.json()) as any;

    const claudeSonnet = body.models.find((m: { id: string }) => m.id === "claude-sonnet");
    expect(claudeSonnet.available).toBe(true);
    expect(claudeSonnet.reason).toBeUndefined();

    const claudeHaiku = body.models.find((m: { id: string }) => m.id === "claude-haiku");
    expect(claudeHaiku.available).toBe(true);
  });

  /** Fetch the list with an Anthropic key set and Cerebras answering normally. */
  const withAnthropicKey = async () => {
    process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCerebrasModels),
    }) as unknown as typeof fetch;
    const { GET: freshGET } = await import("../route");
    const body = (await (await freshGET()).json()) as {
      models: { id: string; label: string; available: boolean; reason?: string; model?: string }[];
    };
    return (id: string) => body.models.find((m) => m.id === id)!;
  };

  it("asks Anthropic for its list once, with the key and a short timeout", async () => {
    await withAnthropicKey();

    expect(list).toHaveBeenCalledTimes(1);
    expect(clientOptions).toHaveBeenCalledWith({
      apiKey: "test-anthropic-key",
      timeout: 5000,
      maxRetries: 0,
    });
  });

  it("labels each Claude family with the newest model Anthropic lists", async () => {
    const model = await withAnthropicKey();

    expect(model("claude-sonnet")).toMatchObject({ label: "Claude Sonnet 6", available: true });
    expect(model("claude-opus")).toMatchObject({ label: "Claude Opus 5.5", available: true });
    expect(model("claude-haiku")).toMatchObject({ label: "Claude Haiku 5.5", available: true });
  });

  it("gives the id of the model Anthropic listed for each Claude family", async () => {
    const model = await withAnthropicKey();

    expect(model("claude-sonnet").model).toBe("claude-sonnet-6");
    expect(model("claude-haiku").model).toBe("claude-haiku-5-5");
  });

  it("marks a Claude family unavailable when Anthropic lists no model of it", async () => {
    list.mockResolvedValue({ data: mockClaudeModels.filter((m) => m.line !== "haiku") });
    const model = await withAnthropicKey();

    expect(model("claude-haiku")).toMatchObject({
      label: "Claude Haiku 5.5",
      available: false,
      reason: "Model not available on provider",
    });
    expect(model("claude-sonnet").available).toBe(true);
  });

  it.each([401, 403])(
    "marks Claude models unavailable when Anthropic rejects the key (%i)",
    async (status) => {
      list.mockRejectedValue(apiError(status));
      const model = await withAnthropicKey();

      expect(model("claude-sonnet")).toMatchObject({
        available: false,
        reason: "API key rejected",
      });
      expect(model("claude-haiku").available).toBe(false);
    },
  );

  it.each([429, 500])(
    "assumes Claude models available when Anthropic cannot say (%i)",
    async (status) => {
      list.mockRejectedValue(apiError(status));
      const model = await withAnthropicKey();

      expect(model("claude-sonnet").available).toBe(true);
      expect(model("claude-sonnet").reason).toBeUndefined();
      // No list to read the newest model from: the label named in the code.
      expect(model("claude-sonnet").label).toBe("Claude Sonnet 5.5");
      // And no model id: that is how a caller tells the fallback from a read list.
      expect(model("claude-sonnet").model).toBeUndefined();
    },
  );

  it("assumes Claude models available when Anthropic cannot be reached", async () => {
    list.mockRejectedValue(new Error("Network error"));
    const model = await withAnthropicKey();

    expect(model("claude-haiku").available).toBe(true);
  });

  it("lists only the entries named in the code, whatever the providers offer", async () => {
    process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          object: "list",
          data: [...mockCerebrasModels.data, { id: "a-new-model", object: "model" }],
        }),
    }) as unknown as typeof fetch;
    const { GET: freshGET } = await import("../route");
    const body = (await (await freshGET()).json()) as { models: { id: string; label: string }[] };

    expect(body.models.map((m) => m.id)).toEqual([
      "cerebras-gpt-oss",
      "cerebras-zai",
      "cerebras-qwen",
      "cerebras-llama",
      "claude-opus",
      "claude-sonnet",
      "claude-haiku",
    ]);
    // Anthropic lists a Fable model first. It must never be offered.
    expect(body.models.some((m) => /fable/i.test(m.id + m.label))).toBe(false);
  });

  it("marks Cerebras models unavailable when model not in API response", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          object: "list",
          data: [
            { id: "llama3.1-8b", object: "model", created: 1721692800, owned_by: "Meta" },
            // qwen model NOT in list
          ],
        }),
    }) as unknown as typeof fetch;

    const { GET: freshGET } = await import("../route");
    const response = await freshGET();
    const body = (await response.json()) as any;

    const cerebrasQwen = body.models.find((m: { id: string }) => m.id === "cerebras-qwen");
    expect(cerebrasQwen.available).toBe(false);
    expect(cerebrasQwen.reason).toBe("Model not available on provider");

    const cerebrasLlama = body.models.find((m: { id: string }) => m.id === "cerebras-llama");
    expect(cerebrasLlama.available).toBe(true);
  });

  it("marks all Cerebras models unavailable when API key missing", async () => {
    delete process.env.CEREBRAS_API_KEY;

    const { GET: freshGET } = await import("../route");
    const response = await freshGET();
    const body = (await response.json()) as any;

    const cerebrasQwen = body.models.find((m: { id: string }) => m.id === "cerebras-qwen");
    expect(cerebrasQwen.available).toBe(false);
    expect(cerebrasQwen.reason).toBe("API key not configured");
  });

  it("assumes Cerebras models available when API fetch fails", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("Network error")) as unknown as typeof fetch;

    const { GET: freshGET } = await import("../route");
    const response = await freshGET();
    const body = (await response.json()) as any;

    // Should assume available on fetch failure (optimistic)
    const cerebrasQwen = body.models.find((m: { id: string }) => m.id === "cerebras-qwen");
    expect(cerebrasQwen.available).toBe(true);
  });

  it("includes label and cost for all models", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockCerebrasModels),
    }) as unknown as typeof fetch;

    const { GET: freshGET } = await import("../route");
    const response = await freshGET();
    const body = (await response.json()) as any;

    for (const model of body.models) {
      expect(model.label).toBeDefined();
      expect(typeof model.label).toBe("string");
      expect(["free", "paid"]).toContain(model.cost);
    }
  });
});
