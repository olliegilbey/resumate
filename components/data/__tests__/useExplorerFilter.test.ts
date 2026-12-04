import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useExplorerFilter } from "../useExplorerFilter";
import { ResumeData } from "@/types/resume";
import { mockResumeData } from "@/lib/__tests__/fixtures/resume-data.fixture";

const mockTrackEvent = vi.fn();
vi.mock("@/lib/posthog-client", () => ({
  useTrackEvent: () => mockTrackEvent,
}));

/** Bullet descriptions of the filtered companies, in order. */
const shownText = (companies: ResumeData["experience"]) =>
  companies.flatMap((c) => c.children.flatMap((p) => p.children.map((b) => b.description)));

const setup = (data: ResumeData = mockResumeData) => renderHook(() => useExplorerFilter(data));

describe("useExplorerFilter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("counts every bullet and company with no filter", () => {
    const { result } = setup();
    expect(result.current.total).toBe(4);
    expect(result.current.shown).toBe(4);
    expect(result.current.companies).toHaveLength(2);
    expect(result.current.allBullets).toHaveLength(4);
  });

  it("shows all bullets initially", () => {
    const { result } = setup();
    expect(shownText(result.current.companies)).toEqual(
      expect.arrayContaining([
        "Reduced deployment time by 50%",
        "Mentored 5 junior engineers",
        "Launched MVP in 3 months",
        "Scaled to 10k users",
      ]),
    );
  });

  it("filters bullets by search query", () => {
    const { result } = setup();
    act(() => result.current.setQuery("deployment"));
    expect(shownText(result.current.companies)).toEqual(["Reduced deployment time by 50%"]);
  });

  it("filters by company name", () => {
    const { result } = setup();
    act(() => result.current.setQuery("Startup"));
    expect(shownText(result.current.companies)).toEqual([
      "Launched MVP in 3 months",
      "Scaled to 10k users",
    ]);
  });

  it("filters by role", () => {
    const { result } = setup();
    act(() => result.current.setQuery("Senior Engineer"));
    expect(shownText(result.current.companies)).toEqual([
      "Reduced deployment time by 50%",
      "Mentored 5 junior engineers",
    ]);
  });

  it("filters by tag text in the search", () => {
    const { result } = setup();
    act(() => result.current.setQuery("mentor"));
    expect(shownText(result.current.companies)).toEqual(["Mentored 5 junior engineers"]);
  });

  it("matches nothing for an unknown term", () => {
    const { result } = setup();
    act(() => result.current.setQuery("nonexistent search term xyz"));
    expect(result.current.companies).toEqual([]);
    expect(result.current.shown).toBe(0);
    expect(result.current.total).toBe(4);
  });

  it("restores every bullet when the query is cleared", () => {
    const { result } = setup();
    act(() => result.current.setQuery("deployment"));
    act(() => result.current.setQuery(""));
    expect(result.current.shown).toBe(4);
  });

  it("updates the shown count when filtering", () => {
    const { result } = setup();
    act(() => result.current.setQuery("deployment"));
    expect(result.current.shown).toBe(1);
    expect(result.current.companies).toHaveLength(1);
  });

  it("keeps bullets with any selected tag (OR)", () => {
    const { result } = setup();
    act(() => result.current.toggle("devops"));
    act(() => result.current.toggle("backend"));
    expect(result.current.selected).toEqual(["devops", "backend"]);
    expect(shownText(result.current.companies)).toEqual([
      "Reduced deployment time by 50%",
      "Scaled to 10k users",
    ]);
  });

  it("toggling a selected tag removes it", () => {
    const { result } = setup();
    act(() => result.current.toggle("devops"));
    act(() => result.current.toggle("devops"));
    expect(result.current.selected).toEqual([]);
    expect(result.current.shown).toBe(4);
  });

  it("clear() empties the selection", () => {
    const { result } = setup();
    act(() => result.current.toggle("devops"));
    act(() => result.current.toggle("backend"));
    act(() => result.current.clear());
    expect(result.current.selected).toEqual([]);
    expect(result.current.shown).toBe(4);
  });

  it("sorts companies by date (newest first)", () => {
    const reversed: ResumeData = {
      ...mockResumeData,
      experience: [...mockResumeData.experience].reverse(),
    };
    const { result } = setup(reversed);
    // Tech Corp (2022-Present) before Startup Inc (2020-2021)
    expect(result.current.companies.map((c) => c.name)).toEqual(["Tech Corp", "Startup Inc"]);
  });

  it("handles an empty experience array", () => {
    const { result } = setup({ ...mockResumeData, experience: [] });
    expect(result.current.companies).toEqual([]);
    expect(result.current.total).toBe(0);
  });
});

describe("useExplorerFilter analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("tag filter tracking", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("tracks tag_filter_changed after debounce when a tag is selected", () => {
      const { result } = setup();
      act(() => result.current.toggle("devops"));

      expect(mockTrackEvent).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1100);
      });

      expect(mockTrackEvent).toHaveBeenCalledWith("tag_filter_changed", {
        tags: ["devops"],
        tag_count: 1,
        result_count: 1,
      });
    });

    it("debounces rapid tag changes", () => {
      const { result } = setup();
      act(() => result.current.toggle("devops"));
      act(() => {
        vi.advanceTimersByTime(500);
      });
      act(() => result.current.toggle("backend"));

      expect(mockTrackEvent).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1100);
      });

      expect(mockTrackEvent).toHaveBeenCalledTimes(1);
      expect(mockTrackEvent).toHaveBeenCalledWith("tag_filter_changed", {
        tags: expect.any(Array),
        tag_count: 2,
        result_count: expect.any(Number),
      });
    });

    it("does not track when tags are cleared to empty", () => {
      const { result } = setup();
      act(() => result.current.toggle("devops"));
      act(() => {
        vi.advanceTimersByTime(1100);
      });
      mockTrackEvent.mockClear();

      act(() => result.current.toggle("devops"));
      act(() => {
        vi.advanceTimersByTime(1100);
      });

      expect(mockTrackEvent).not.toHaveBeenCalled();
    });
  });

  describe("search tracking", () => {
    it("tracks search_performed on blur with a non-empty query", () => {
      const { result } = setup();
      act(() => result.current.setQuery("deployment"));
      act(() => result.current.onSearchBlur());

      expect(mockTrackEvent).toHaveBeenCalledWith("search_performed", {
        query: "deployment",
        result_count: 1,
      });
    });

    it("does not track search_performed on blur with an empty query", () => {
      const { result } = setup();
      act(() => result.current.onSearchBlur());
      expect(mockTrackEvent).not.toHaveBeenCalledWith("search_performed", expect.anything());
    });
  });
});
