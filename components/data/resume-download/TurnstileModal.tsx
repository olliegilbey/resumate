"use client";

/**
 * Resume download Turnstile verification + progress modal.
 *
 * Presentational: a {@link Modal} holding the Turnstile challenge, then the
 * download {@link Progress}, or the error with a retry. Extracted from
 * `ResumeDownload.tsx` so the main component stays focused on state and
 * orchestration.
 *
 * @module components/data/resume-download/TurnstileModal
 */

import type { RefObject } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Progress, type AIProgressStage, type ProgressProps } from "@/components/ui/Progress";
import type { DownloadStatus } from "./types";

/**
 * Props for {@link TurnstileModal}.
 *
 * @example
 * ```ts
 * const props: Pick<TurnstileModalProps, "status" | "aiStage"> = { status: "idle", aiStage: "idle" };
 * ```
 */
export interface TurnstileModalProps {
  siteKey: string;
  theme: "light" | "dark";
  status: DownloadStatus;
  errorMessage: string | null;
  verifiedToken: string | null;
  aiStage: AIProgressStage;
  aiRetryCount: number;
  isJobDescriptionMode: boolean;
  turnstileRef: RefObject<TurnstileInstance | null>;
  /**
   * Monotonically increasing counter forwarded to the inner `<Turnstile>` as
   * its React `key`. Bumping the value unmounts the current widget and mounts
   * a fresh one, which is the only reliable way to force Cloudflare to issue
   * a NEW challenge token. `reset()` on the widget ref can return the same
   * cached solved-challenge token, which the server's in-memory replay Set
   * rejects as "Token already used" on the next attempt.
   */
  turnstileKey: number;
  onClose: () => void;
  onSuccess: (token: string) => void;
  onError: () => void;
  onExpire: () => void;
  onRetry: () => void;
}

/** Server-side retries the AI route makes before it gives up. */
const MAX_AI_RETRIES = 3;

/** The five real stages of the job-description path. */
const AI_STAGES = [
  { id: "verify", label: "Verify identity" },
  { id: "analyze", label: "Analyze job description" },
  { id: "select", label: "Select relevant experience" },
  { id: "validate", label: "Validate selection" },
  { id: "compile", label: "Compile PDF" },
] as const;

/** The three stages of the role-profile (quick) path. */
const ROLE_STAGES = [AI_STAGES[0], AI_STAGES[2], AI_STAGES[4]];

/** Where each pipeline stage sits on the five-stage path. */
const AI_STAGE_TO_STEP: Record<AIProgressStage, (typeof AI_STAGES)[number]["id"]> = {
  idle: "verify",
  verifying: "verify",
  analyzing: "analyze",
  selecting: "select",
  validating: "validate",
  retrying: "validate",
  compiling: "compile",
  complete: "compile",
  error: "verify",
};

/**
 * Work out the {@link Progress} props for the current state of the flow.
 *
 * @example
 * ```ts
 * progressFor({ isJobDescriptionMode: true, aiStage: "retrying", aiRetryCount: 1, status: "loading_wasm" });
 * // { stages: AI_STAGES, current: "validate", state: "running", note: "Retry 1 of 3" }
 * ```
 */
function progressFor({
  isJobDescriptionMode,
  aiStage,
  aiRetryCount,
  status,
}: Pick<
  TurnstileModalProps,
  "isJobDescriptionMode" | "aiStage" | "aiRetryCount" | "status"
>): ProgressProps {
  if (isJobDescriptionMode) {
    return {
      stages: AI_STAGES,
      current: AI_STAGE_TO_STEP[aiStage],
      state: aiStage === "complete" ? "done" : "running",
      note:
        aiStage === "retrying" && aiRetryCount > 0
          ? `Retry ${aiRetryCount} of ${MAX_AI_RETRIES}`
          : undefined,
    };
  }
  // The role-profile path reports only a status: "loading_wasm" covers the
  // selection request, "generating" the WASM load and compile.
  const current =
    status === "generating" ? "compile" : status === "loading_wasm" ? "select" : "verify";
  return { stages: ROLE_STAGES, current };
}

/**
 * Modal shell + body selector for the resume download flow.
 *
 * Renders the Turnstile challenge, the error with "Try again", or the
 * download progress, depending on `status`, `aiStage` and `verifiedToken`.
 *
 * @example
 * ```tsx
 * <TurnstileModal {...state} turnstileRef={ref} onClose={close} onSuccess={verified} />
 * ```
 */
export function TurnstileModal(props: TurnstileModalProps) {
  const {
    siteKey,
    theme,
    status,
    errorMessage,
    verifiedToken,
    turnstileRef,
    turnstileKey,
    onClose,
    onSuccess,
    onError,
    onExpire,
    onRetry,
  } = props;

  const isCompiling = status === "loading_wasm" || status === "generating";
  const showProgressBody = Boolean(verifiedToken) || isCompiling;
  // When the pipeline has errored, show the error alone and do NOT render the
  // Turnstile widget. A fresh widget mount auto-executes the challenge, which
  // calls onSuccess → re-enters useDownloadExecution → loops on persistent
  // server failures (e.g. unavailable AI model) and burns through the per-IP
  // rate limit. The user clicks "Try again" to explicitly re-mount the widget
  // (handleRetry flips status back to "idle").
  const isErrored = status === "error";

  const title = isErrored
    ? "Something went wrong"
    : showProgressBody
      ? "Building your resume"
      : "Verify you're human";

  return (
    <Modal open onClose={onClose} title={title}>
      {isErrored ? (
        errorMessage && (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="font-sans text-sm leading-[1.5] text-red">
              {errorMessage}
            </p>
            <Button variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          </div>
        )
      ) : showProgressBody ? (
        <div className="py-2">
          <Progress {...progressFor(props)} />
        </div>
      ) : (
        <>
          <p className="t-small text-ink-2">Complete verification to download your resume.</p>
          {/* The widget is a fixed 300x65 iframe; reserve its box so the modal does not jump. */}
          <div className="mt-4 min-h-[65px]">
            <Turnstile
              key={turnstileKey}
              ref={turnstileRef}
              siteKey={siteKey}
              onSuccess={onSuccess}
              onError={onError}
              onExpire={onExpire}
              options={{ theme, size: "normal" }}
            />
          </div>
        </>
      )}

      <div className="mt-6 flex justify-end">
        <Button variant="quiet" onClick={onClose} disabled={status === "verifying"}>
          Cancel
        </Button>
      </div>
    </Modal>
  );
}
