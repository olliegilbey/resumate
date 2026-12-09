/**
 * Tests for the Claude catalog: which model each Claude family stands for now.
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

/** One entry of Anthropic's list, newest API shape. */
const entry = (id: string, display_name: string, line: string | null, lifecycle = "active") => ({
  id,
  display_name,
  line,
  lifecycle,
  type: "model",
});

/** A list as Anthropic sends it: newest first. */
const LISTED = [
  entry("claude-fable-5-2", "Claude Fable 5.2", "fable"),
  entry("claude-mythos-5-2", "Claude Mythos 5.2", "mythos"),
  entry("claude-sonnet-6", "Claude Sonnet 6", "sonnet"),
  entry("claude-opus-5-5", "Claude Opus 5.5", "opus"),
  entry("claude-sonnet-5-5", "Claude Sonnet 5.5", "sonnet"),
  entry("claude-haiku-5-5", "Claude Haiku 5.5", "haiku"),
  entry("claude-opus-5", "Claude Opus 5", "opus"),
];

let originalKey: string | undefined;

/** A fresh copy of the module, so each test starts with nothing remembered. */
const load = () => import("../../providers/claude-catalog");

describe("claude catalog", () => {
  beforeEach(() => {
    originalKey = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
    list.mockReset().mockResolvedValue({ data: LISTED });
    clientOptions.mockReset();
    vi.resetModules();
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalKey;
  });

  describe("newestPerLine", () => {
    it("keeps the first listed model of each family the code names", async () => {
      const { newestPerLine } = await load();

      expect([...newestPerLine(LISTED)]).toEqual([
        ["claude-sonnet", { model: "claude-sonnet-6", label: "Claude Sonnet 6" }],
        ["claude-opus", { model: "claude-opus-5-5", label: "Claude Opus 5.5" }],
        ["claude-haiku", { model: "claude-haiku-5-5", label: "Claude Haiku 5.5" }],
      ]);
    });

    it("never keeps a Fable or Mythos model, or a family the code does not name", async () => {
      const { newestPerLine } = await load();
      const kept = newestPerLine([...LISTED, entry("claude-lyric-1", "Claude Lyric 1", "lyric")]);

      expect([...kept.keys()].sort()).toEqual(["claude-haiku", "claude-opus", "claude-sonnet"]);
      expect([...kept.values()].some((m) => /fable|mythos|lyric/i.test(m.model + m.label))).toBe(
        false,
      );
    });

    it("skips a model that is deprecated or retired", async () => {
      const { newestPerLine } = await load();
      const kept = newestPerLine([
        entry("claude-haiku-6", "Claude Haiku 6", "haiku", "retired"),
        entry("claude-haiku-5-5", "Claude Haiku 5.5", "haiku", "deprecated"),
        entry("claude-haiku-5", "Claude Haiku 5", "haiku"),
      ]);

      expect(kept.get("claude-haiku")?.model).toBe("claude-haiku-5");
    });

    it("skips a model Anthropic puts in no family", async () => {
      const { newestPerLine } = await load();

      expect(newestPerLine([entry("claude-sonnet-lab", "Lab", null)]).size).toBe(0);
    });

    it("reads the family from the id when Anthropic sends no family field", async () => {
      const { newestPerLine } = await load();
      const kept = newestPerLine([
        { id: "claude-fable-5-2", display_name: "Claude Fable 5.2" },
        { id: "claude-opus-4-1-20250805", display_name: "Claude Opus 4.1" },
        { id: "claude-3-5-haiku-20241022", display_name: "Claude Haiku 3.5" },
        { id: "not-a-claude-sonnet", display_name: "Other" },
      ]);

      expect([...kept]).toEqual([
        ["claude-opus", { model: "claude-opus-4-1-20250805", label: "Claude Opus 4.1" }],
        ["claude-haiku", { model: "claude-3-5-haiku-20241022", label: "Claude Haiku 3.5" }],
      ]);
    });
  });

  describe("claudeCatalog", () => {
    it("asks Anthropic for its whole list, with the key and a short timeout", async () => {
      const { claudeCatalog } = await load();
      const catalog = await claudeCatalog();

      expect(catalog.status).toBe("ok");
      expect(list).toHaveBeenCalledWith({ limit: 1000 });
      expect(clientOptions).toHaveBeenCalledWith({
        apiKey: "test-anthropic-key",
        timeout: 5000,
        maxRetries: 0,
      });
    });

    it("does not ask when no key is set", async () => {
      delete process.env.ANTHROPIC_API_KEY;
      const { claudeCatalog } = await load();

      expect(await claudeCatalog()).toEqual({ status: "unknown" });
      expect(list).not.toHaveBeenCalled();
    });

    it.each([401, 403])("says the key was rejected on %i", async (status) => {
      list.mockRejectedValue(apiError(status));
      const { claudeCatalog } = await load();

      expect(await claudeCatalog()).toEqual({ status: "rejected" });
    });

    it.each([apiError(429), apiError(500), new Error("Network error")])(
      "says it does not know when Anthropic cannot answer (%s)",
      async (error) => {
        list.mockRejectedValue(error);
        const { claudeCatalog } = await load();

        expect(await claudeCatalog()).toEqual({ status: "unknown" });
      },
    );

    it("remembers a good answer for an hour, then asks again", async () => {
      vi.useFakeTimers();
      const { claudeCatalog } = await load();

      await claudeCatalog();
      vi.advanceTimersByTime(59 * 60 * 1000);
      await claudeCatalog();
      expect(list).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(2 * 60 * 1000);
      await claudeCatalog();
      expect(list).toHaveBeenCalledTimes(2);
    });

    it("remembers a failed answer for only a minute", async () => {
      vi.useFakeTimers();
      list.mockRejectedValue(new Error("Network error"));
      const { claudeCatalog } = await load();

      await claudeCatalog();
      vi.advanceTimersByTime(30 * 1000);
      await claudeCatalog();
      expect(list).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(31 * 1000);
      list.mockResolvedValue({ data: LISTED });
      expect((await claudeCatalog()).status).toBe("ok");
      expect(list).toHaveBeenCalledTimes(2);
    });
  });

  describe("claudeModel", () => {
    it("gives the newest model of the family", async () => {
      const { claudeModel } = await load();

      expect(await claudeModel("claude-sonnet")).toEqual({
        model: "claude-sonnet-6",
        label: "Claude Sonnet 6",
      });
    });

    it("falls back to the model named in the code when Anthropic cannot answer", async () => {
      list.mockRejectedValue(new Error("Network error"));
      const { claudeModel } = await load();

      expect(await claudeModel("claude-haiku")).toEqual({
        model: "claude-haiku-5-5",
        label: "Claude Haiku 5.5",
      });
    });

    it("falls back to the model named in the code when the list has no such family", async () => {
      list.mockResolvedValue({ data: [entry("claude-opus-5-5", "Claude Opus 5.5", "opus")] });
      const { claudeModel } = await load();

      expect((await claudeModel("claude-sonnet")).model).toBe("claude-sonnet-5-5");
    });
  });
});
