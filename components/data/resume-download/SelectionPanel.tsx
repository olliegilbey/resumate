"use client";

/**
 * Resume download form: the mode switch, the fields for the chosen mode, and
 * the optional contact fields.
 *
 * Pure presentational — all state comes from the parent `ResumeDownload`
 * component via props. Extracted to keep the orchestrator small.
 *
 * @module components/data/resume-download/SelectionPanel
 */

import type { RoleProfile } from "@/types/resume";
import { Field, fieldClass, selectClass } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { cn } from "@/lib/utils";
import {
  AI_MODELS,
  FALLBACK_ORDER,
  type AIProvider,
  type ModelAvailability,
} from "@/lib/ai/providers/types";
import { MIN_JOB_DESCRIPTION_LENGTH, type DownloadMode } from "./types";

/**
 * Props for {@link SelectionPanel}.
 *
 * @example
 * ```ts
 * const props: Pick<SelectionPanelProps, "mode" | "onModeChange"> = { mode: "role", onModeChange: () => {} };
 * ```
 */
export interface SelectionPanelProps {
  /** The chosen path: role profile (default) or job description. */
  mode: DownloadMode;
  onModeChange: (mode: DownloadMode) => void;
  roleProfiles: readonly RoleProfile[];
  totalExperiences: number;
  email: string;
  setEmail: (value: string) => void;
  linkedin: string;
  setLinkedin: (value: string) => void;
  jobDescription: string;
  setJobDescription: (value: string) => void;
  selectedRoleId: string;
  setSelectedRoleId: (value: string) => void;
  aiProvider: AIProvider;
  setAiProvider: (value: AIProvider) => void;
  modelAvailability: Map<AIProvider, ModelAvailability>;
  isLoading: boolean;
  onErrorMessageClear: () => void;
}

const MODES = [
  { value: "role", label: "Role profile" },
  { value: "job", label: "Job description" },
] as const;

/** Id of the hint the two contact fields share. */
const CONTACT_HINT_ID = "contact-hint";

/**
 * A model's name in the select. The server's label wins: for a Claude family
 * it names the newest model. Until the server answers, the label in the code.
 */
function labelOf(provider: AIProvider, availability: Map<AIProvider, ModelAvailability>): string {
  return availability.get(provider)?.label ?? AI_MODELS[provider].label;
}

/**
 * Models in the select: available first, then by label. With no availability
 * data yet, every model counts as available.
 */
function sortedProviders(availability: Map<AIProvider, ModelAvailability>): AIProvider[] {
  const isAvailable = (p: AIProvider) =>
    availability.size === 0 || availability.get(p)?.available !== false;
  return [...FALLBACK_ORDER].sort((a, b) => {
    if (isAvailable(a) !== isAvailable(b)) return isAvailable(a) ? -1 : 1;
    return labelOf(a, availability).localeCompare(labelOf(b, availability));
  });
}

/**
 * Renders the segmented mode switch, then either the role select or the job
 * description and model select, then the optional email and LinkedIn fields.
 * Switching mode keeps what was entered in the other mode.
 *
 * @example
 * ```tsx
 * <SelectionPanel mode={mode} onModeChange={setMode} {...formState} />
 * ```
 */
export function SelectionPanel(props: SelectionPanelProps) {
  const {
    mode,
    onModeChange,
    roleProfiles,
    totalExperiences,
    email,
    setEmail,
    linkedin,
    setLinkedin,
    jobDescription,
    setJobDescription,
    selectedRoleId,
    setSelectedRoleId,
    aiProvider,
    setAiProvider,
    modelAvailability,
    isLoading,
    onErrorMessageClear,
  } = props;

  return (
    <div className="flex flex-col gap-4">
      <Segmented
        label="Resume type"
        options={MODES}
        value={mode}
        onChange={(next) => {
          onModeChange(next);
          onErrorMessageClear();
        }}
      />

      {mode === "role" ? (
        <Field
          label="role profile"
          htmlFor="role-select"
          hint={`Fixed rules, no AI model: picks the most relevant of my ${totalExperiences}+ achievements for the role.`}
        >
          <select
            id="role-select"
            name="role-profile"
            autoComplete="off"
            value={selectedRoleId}
            onChange={(e) => {
              setSelectedRoleId(e.target.value);
              onErrorMessageClear();
            }}
            disabled={isLoading}
            className={selectClass}
          >
            <option value="">Choose a role…</option>
            {roleProfiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.name}
              </option>
            ))}
          </select>
        </Field>
      ) : (
        <>
          <Field
            label="job description"
            htmlFor="job-description"
            hint={`AI picks the most relevant of my ${totalExperiences}+ achievements. At least ${MIN_JOB_DESCRIPTION_LENGTH} characters.`}
          >
            <textarea
              id="job-description"
              name="job-description"
              autoComplete="off"
              rows={5}
              value={jobDescription}
              onChange={(e) => {
                setJobDescription(e.target.value);
                onErrorMessageClear();
              }}
              placeholder="Paste job description here…"
              disabled={isLoading}
              className={cn(fieldClass, "h-auto resize-none py-2.5 leading-[1.5]")}
            />
          </Field>
          <Field label="model" htmlFor="ai-model">
            <select
              id="ai-model"
              name="ai-model"
              value={aiProvider}
              onChange={(e) => setAiProvider(e.target.value as AIProvider)}
              disabled={isLoading}
              className={selectClass}
            >
              {sortedProviders(modelAvailability).map((provider) => {
                const availability = modelAvailability.get(provider);
                const unavailable = availability && !availability.available;
                return (
                  <option key={provider} value={provider} disabled={!!unavailable}>
                    {labelOf(provider, modelAvailability)}
                    {AI_MODELS[provider].cost === "free" ? " · free" : ""}
                    {unavailable && availability.reason ? ` (${availability.reason})` : ""}
                  </option>
                );
              })}
            </select>
          </Field>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="email" htmlFor="email">
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Optional"
              disabled={isLoading}
              aria-describedby={CONTACT_HINT_ID}
              className={fieldClass}
            />
          </Field>
          <Field label="linkedin" htmlFor="linkedin">
            <input
              type="url"
              id="linkedin"
              name="linkedin"
              autoComplete="url"
              value={linkedin}
              onChange={(e) => setLinkedin(e.target.value)}
              placeholder="Optional"
              disabled={isLoading}
              aria-describedby={CONTACT_HINT_ID}
              className={fieldClass}
            />
          </Field>
        </div>
        <p id={CONTACT_HINT_ID} className="font-sans text-xs leading-[1.4] text-ink-3">
          I&apos;d love to know who&apos;s interested — contact info is optional
        </p>
      </div>
    </div>
  );
}
