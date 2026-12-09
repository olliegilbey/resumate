/**
 * Resume download pipeline helpers.
 *
 * Pure-ish async functions that wrap the server endpoints + WASM PDF
 * generation used by the resume download flow. Extracted from
 * `ResumeDownload.tsx` so the main component stays focused on state and
 * layout.
 *
 * @module components/data/resume-download/pipeline
 */

import type { AIProvider } from "@/lib/ai/providers/types";
import { visitorHeaders } from "@/lib/posthog-ready";
import type { SelectApiResponse } from "./types";

/**
 * Shape of the error payload both selection endpoints return. All four
 * fields are optional so callers can fall back when any are missing.
 */
interface SelectionErrorBody {
  retriesAttempted?: number;
  userMessage?: string;
  message?: string;
  error?: string;
}

/**
 * Maximum length (chars) of a non-JSON error body surfaced to the UI. Non-JSON
 * upstream errors (Vercel/Cloudflare 5xx pages) can be full HTML documents;
 * rendering those raw paints a wall of markup into the modal.
 */
const MAX_ERROR_MESSAGE_LEN = 300;

/**
 * Heuristic check for an HTML error page (Vercel/Cloudflare 5xx) so we can
 * replace it with a short generic message instead of dumping markup. Matches
 * a leading doctype, `<html>`, or `<!--` comment after trimming whitespace.
 */
function looksLikeHtml(text: string): boolean {
  const head = text.trimStart().slice(0, 20).toLowerCase();
  return head.startsWith("<!doctype") || head.startsWith("<html") || head.startsWith("<!--");
}

/**
 * Safely read a non-OK response body as JSON, falling back to a short text
 * snippet or `response.statusText`. Protects callers from the
 * `response.json()` throw when upstream (e.g. Vercel/Cloudflare 5xx edge
 * errors) returns HTML or empty.
 *
 * HTML bodies and oversize payloads are collapsed into a single-line
 * "Server error (HTTP 520)" style message so the error panel never renders a
 * full HTML document. JSON payloads from the app pass through unchanged.
 *
 * @param response - The non-OK `Response` to drain.
 * @returns A normalized {@link SelectionErrorBody} — `message` holds the
 *   sanitized text fallback when the body isn't JSON.
 */
async function readErrorBody(response: Response): Promise<SelectionErrorBody> {
  const contentType = response.headers?.get?.("content-type") ?? "";
  if (!contentType || contentType.includes("application/json")) {
    const parsed = await response.json?.().catch(() => null);
    if (parsed && typeof parsed === "object") return parsed as SelectionErrorBody;
  }
  const text = (await response.text?.().catch(() => "")) ?? "";
  if (!text) {
    return { message: response.statusText || `Server error (HTTP ${response.status})` };
  }
  // Collapse HTML error pages (Cloudflare 520, Vercel 500 etc.) into a short
  // generic message — the raw markup carries no useful info for the user and
  // would otherwise be rendered verbatim in the error panel.
  if (contentType.includes("text/html") || looksLikeHtml(text)) {
    return {
      message:
        `Server error (HTTP ${response.status}) — the request likely timed out. ` +
        `Please try a different model or try again shortly.`,
    };
  }
  // Plain text: cap length so a chatty upstream can't paint a wall of text.
  const trimmed =
    text.length > MAX_ERROR_MESSAGE_LEN ? `${text.slice(0, MAX_ERROR_MESSAGE_LEN)}…` : text;
  return { message: trimmed };
}

/**
 * Call the AI selection endpoint.
 *
 * Reads `retriesAttempted` from error bodies so the caller can show a
 * "retrying" state before throwing.
 *
 * @param params - Request parameters (job description, provider, Turnstile
 *   token, optional contact info, session id) plus an `onRetryAttempt`
 *   callback invoked when the server reports server-side retries, and an
 *   optional `onResponse` callback invoked once the response has started
 *   (status and headers in), before its body is read.
 * @returns The decoded `SelectApiResponse`.
 * @throws Error with the server's `userMessage`/`message` on non-2xx.
 */
export async function fetchAIBullets(params: {
  jobDescription: string;
  provider: AIProvider;
  turnstileToken: string;
  email?: string;
  linkedin?: string;
  sessionId: string;
  onRetryAttempt: (count: number) => void;
  onResponse?: () => void;
}): Promise<SelectApiResponse> {
  const response = await fetch("/api/resume/ai-select", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...visitorHeaders() },
    body: JSON.stringify({
      jobDescription: params.jobDescription,
      provider: params.provider,
      turnstileToken: params.turnstileToken,
      email: params.email || undefined,
      linkedin: params.linkedin || undefined,
      sessionId: params.sessionId,
    }),
  });
  params.onResponse?.();
  if (!response.ok) {
    const error = await readErrorBody(response);
    if (error.retriesAttempted && error.retriesAttempted > 0) {
      params.onRetryAttempt(error.retriesAttempted);
    }
    throw new Error(error.userMessage || error.message || error.error || "AI selection failed");
  }
  return (await response.json()) as SelectApiResponse;
}

/**
 * Call the heuristic selection endpoint.
 *
 * @param params - Role profile id, Turnstile token, optional contact info,
 *   session id.
 * @returns The decoded `SelectApiResponse`.
 * @throws Error with the server's `message` on non-2xx.
 */
export async function fetchHeuristicBullets(params: {
  roleProfileId: string;
  turnstileToken: string;
  email?: string;
  linkedin?: string;
  sessionId: string;
}): Promise<SelectApiResponse> {
  const response = await fetch("/api/resume/select", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...visitorHeaders() },
    body: JSON.stringify({
      roleProfileId: params.roleProfileId,
      turnstileToken: params.turnstileToken,
      email: params.email || undefined,
      linkedin: params.linkedin || undefined,
      sessionId: params.sessionId,
    }),
  });
  if (!response.ok) {
    const error = await readErrorBody(response);
    throw new Error(error.error || error.message || "Failed to select bullets");
  }
  return (await response.json()) as SelectApiResponse;
}

/**
 * Shared promise so concurrent callers of {@link ensureWasmLoaded} observe
 * a single loader-script injection + readiness poll. Without this, two
 * simultaneous download attempts could each append a `<script>` tag and
 * race the `window.__wasmReady` flip.
 *
 * Cleared back to `null` when the promise resolves so post-error retries
 * can re-enter the loader.
 */
let wasmLoadPromise: Promise<void> | null = null;

/**
 * Inject the Typst WASM loader script (idempotent, concurrency-safe) and
 * wait up to 10s for `window.__wasmReady`.
 *
 * @returns Promise that resolves once WASM is ready on `window`.
 * @throws Error with a user-facing message on 10s timeout. Side-effects:
 *   appends a `<script type="module" data-wasm-loader>` tag to `document.head`
 *   if the module hasn't loaded yet.
 */
export async function ensureWasmLoaded(): Promise<void> {
  if (window.__wasmReady) {
    console.warn("✅ WASM already loaded from cache");
    return;
  }
  if (wasmLoadPromise) {
    await wasmLoadPromise;
    return;
  }
  wasmLoadPromise = new Promise<void>((resolve, reject) => {
    const alreadyInjected = document.querySelector('script[data-wasm-loader="true"]');
    if (!alreadyInjected) {
      console.warn("🔧 Loading WASM module...");
      const script = document.createElement("script");
      script.type = "module";
      script.setAttribute("data-wasm-loader", "true");
      script.textContent = `
      import init, { generate_pdf_typst, init_panic_hook, validate_payload_json } from '/wasm/resume_wasm.js';
      await init('/wasm/resume_wasm_bg.wasm');
      init_panic_hook();
      console.warn('✅ WASM loaded and cached');
      window.__wasmReady = true;
      window.__generatePdfTypst = generate_pdf_typst;
      window.__validatePayloadJson = validate_payload_json;
    `;
      document.head.appendChild(script);
    }
    const timeout = setTimeout(() => {
      clearInterval(checkReady);
      reject(new Error("WASM module failed to load — please refresh and try again"));
    }, 10000);
    const checkReady = setInterval(() => {
      if (window.__wasmReady) {
        clearInterval(checkReady);
        clearTimeout(timeout);
        resolve();
      }
    }, 100);
  }).finally(() => {
    // Allow re-entry on the next attempt if this one rejected before
    // __wasmReady flipped. On success the early-return at the top of the
    // function short-circuits without touching the promise.
    wasmLoadPromise = null;
  });
  await wasmLoadPromise;
}

/**
 * Validate + compile the resume payload to a PDF byte array via WASM.
 *
 * @param payload - `GenerationPayload` produced by the selection pipeline.
 * @param isDevMode - Passes through to the Typst compiler's debug flag.
 * @returns The compiled PDF bytes as a `Uint8Array`.
 * @throws If validation fails or the Typst compiler is not initialised.
 */
export function generatePdfBytes(payload: unknown, isDevMode: boolean): Uint8Array {
  if (!window.__generatePdfTypst) {
    throw new Error("Typst WASM module not initialized");
  }
  const payloadJson = JSON.stringify(payload);
  console.warn("🔍 Validating payload...");
  if (window.__validatePayloadJson) {
    try {
      window.__validatePayloadJson(payloadJson);
      console.warn("✅ Payload validation passed");
    } catch (validationError) {
      console.error("❌ Payload validation failed:", validationError);
      throw new Error(`Invalid payload: ${validationError}`);
    }
  }
  console.warn("🎨 Generating PDF with Typst...");
  return window.__generatePdfTypst(payloadJson, isDevMode);
}

/**
 * Trigger a browser download for a PDF byte array and return the generated
 * filename so callers can log it.
 *
 * @param pdfBytes - PDF byte array from `generatePdfBytes`.
 * @param fullName - User's full name (used in the filename, spaces → `-`).
 * @param roleName - Role profile name (sluggified to 30 chars).
 * @returns The generated `.pdf` filename triggered for download.
 */
export function triggerPdfDownload(
  pdfBytes: Uint8Array,
  fullName: string,
  roleName: string,
): string {
  const blob = new Blob([pdfBytes.slice()], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const safeFullName = fullName.replace(/\s+/g, "-");
  const safeRoleName = roleName.toLowerCase().replace(/\s+/g, "-").slice(0, 30);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  link.download = `${safeFullName}-${safeRoleName}-${timestamp}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Defer revocation to the next event-loop tick so the browser has a chance
  // to start reading the Blob before the URL is invalidated. Immediate revoke
  // races the async download and can fail (notably in Firefox with larger files).
  setTimeout(() => URL.revokeObjectURL(url), 0);
  return link.download;
}

/**
 * Fire-and-forget POST to `/api/resume/log` for generation/download/failure
 * events. Errors are logged to console; the promise is intentionally not
 * awaited so the UI stays responsive.
 *
 * @param body - JSON body; must include an `event` key naming the log entry.
 */
export function postLogEvent(body: Record<string, unknown>): void {
  fetch("/api/resume/log", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...visitorHeaders() },
    body: JSON.stringify(body),
  }).catch((err) => console.error(`Failed to log ${body.event as string}:`, err));
}
