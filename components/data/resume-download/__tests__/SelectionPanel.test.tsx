/**
 * Tests for the model select in the resume download form: which name each
 * model is shown under.
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import type { AIProvider, ModelAvailability } from "@/lib/ai/providers/types";
import { SelectionPanel, type SelectionPanelProps } from "../SelectionPanel";

/** Props for the job description mode, with the given answer from `/api/models`. */
const props = (models: ModelAvailability[]): SelectionPanelProps => ({
  mode: "job",
  onModeChange: () => {},
  roleProfiles: [],
  totalExperiences: 40,
  email: "",
  setEmail: () => {},
  linkedin: "",
  setLinkedin: () => {},
  jobDescription: "",
  setJobDescription: () => {},
  selectedRoleId: "",
  setSelectedRoleId: () => {},
  aiProvider: "cerebras-gpt-oss",
  setAiProvider: () => {},
  modelAvailability: new Map<AIProvider, ModelAvailability>(models.map((m) => [m.id, m])),
  isLoading: false,
  onErrorMessageClear: () => {},
});

/** The text of the option for one model. */
const optionText = (id: AIProvider) =>
  screen.getByLabelText<HTMLSelectElement>(/model/i).querySelector(`option[value="${id}"]`)
    ?.textContent;

describe("SelectionPanel model select", () => {
  it("names each model as the code does until the server answers", () => {
    render(<SelectionPanel {...props([])} />);

    expect(optionText("claude-sonnet")).toBe("Claude Sonnet 5.5");
    expect(optionText("claude-opus")).toBe("Claude Opus 5.5");
    expect(optionText("cerebras-gpt-oss")).toBe("GPT OSS 120B (Fast) · free");
  });

  it("names a Claude family as the server does: the newest model of it", () => {
    render(
      <SelectionPanel
        {...props([
          { id: "claude-sonnet", label: "Claude Sonnet 6", cost: "paid", available: true },
        ])}
      />,
    );

    expect(optionText("claude-sonnet")).toBe("Claude Sonnet 6");
  });

  it("never offers a Fable model", () => {
    render(<SelectionPanel {...props([])} />);
    const options = [...screen.getByLabelText<HTMLSelectElement>(/model/i).options];

    expect(options.some((o) => /fable/i.test(o.value + o.textContent))).toBe(false);
  });
});
