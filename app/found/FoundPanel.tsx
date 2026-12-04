"use client";

/**
 * Contact buttons for the lost-and-found page.
 *
 * Runs Turnstile quietly as soon as the page loads, trades the token for the
 * deep links at `/api/found`, then shows one button per channel. The phone
 * number is never in the page until that exchange succeeds.
 *
 * If verification fails for any reason the finder still gets a way out: the
 * public `found@` address, written out so they can type or copy it.
 *
 * @module app/found/FoundPanel
 */

import { useCallback, useState } from "react";
import { Loader2, Mail, MessageCircle } from "lucide-react";
import { Turnstile } from "@marsidev/react-turnstile";

import { useTheme } from "@/contexts/ThemeContext";
import type { FoundLinks } from "@/lib/found-links";
import { cn } from "@/lib/utils";

/** Where the panel is in the verify → reveal flow. */
type Phase = "checking" | "ready" | "failed";

/** Props for {@link FoundPanel}. */
export interface FoundPanelProps {
  /** Sanitised item name from the URL, or `null` for a generic tag. */
  item: string | null;
  /** Cloudflare Turnstile site key. Empty when not configured. */
  siteKey: string;
  /**
   * Site domain used to write out the `found@` fallback address. Passed as a
   * bare domain so the full address is not sitting in the page source.
   */
  emailDomain: string | null;
}

/** Shared shape of the two large pill buttons. */
const pillBase = cn(
  "inline-flex h-[54px] w-full items-center justify-center gap-2.5 rounded-full px-7",
  "text-[15px] font-medium tracking-tight transition-[background-color,border-color,transform]",
  "duration-200 ease-out active:translate-y-px",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
  "focus-visible:ring-[var(--found-ink)] focus-visible:ring-offset-[var(--found-paper)]",
);

const pillSolid = "bg-[var(--found-ink)] text-[var(--found-paper)] hover:bg-[var(--found-accent)]";
const pillOutline = cn(
  "border border-[var(--found-rule-strong)] text-[var(--found-ink)]",
  "hover:border-[var(--found-ink)]",
);

/** Dimmed, non-interactive look for a pill that is still waiting on Turnstile. */
const pillLoading = "pointer-events-none opacity-60";

/**
 * Small spinner shown inside a pill while verification runs.
 */
function Spinner() {
  return (
    <Loader2
      data-testid="found-spinner"
      className="h-4 w-4 animate-spin motion-reduce:animate-none"
      aria-hidden="true"
    />
  );
}

/**
 * Check the API reply really is a set of links before trusting it.
 */
function isFoundLinks(value: unknown): value is FoundLinks {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.whatsapp === "string" &&
    typeof candidate.sms === "string" &&
    typeof candidate.email === "string"
  );
}

/**
 * Verify-then-reveal contact buttons: WhatsApp, email and SMS.
 *
 * @param item - Item named by the tag, forwarded so the message can name it.
 * @param siteKey - Turnstile site key. When empty the panel shows the fallback.
 * @param emailDomain - Domain for the written-out `found@` fallback address.
 * @returns The panel in its checking, ready or failed state.
 *
 * @example
 * <FoundPanel item="jacket" siteKey={siteKey} emailDomain="example.com" />
 */
export function FoundPanel({ item, siteKey, emailDomain }: FoundPanelProps) {
  const { theme } = useTheme();
  const [phase, setPhase] = useState<Phase>(siteKey ? "checking" : "failed");
  const [links, setLinks] = useState<FoundLinks | null>(null);
  // Bumping the key remounts the widget, which starts a fresh challenge.
  const [attempt, setAttempt] = useState(0);

  const handleVerified = useCallback(
    async (token: string) => {
      try {
        const response = await fetch("/api/found", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, item }),
        });
        const body: unknown = response.ok ? await response.json() : null;
        if (!isFoundLinks(body)) {
          setPhase("failed");
          return;
        }
        setLinks(body);
        setPhase("ready");
      } catch (error) {
        console.error("Could not load contact links:", error);
        setPhase("failed");
      }
    },
    [item],
  );

  const handleFailed = useCallback(() => setPhase("failed"), []);

  const handleRetry = useCallback(() => {
    setAttempt((current) => current + 1);
    setPhase("checking");
  }, []);

  if (phase === "ready" && links) {
    return (
      <div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <a href={links.whatsapp} className={cn(pillBase, pillSolid)}>
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Message me on WhatsApp
          </a>
          <a href={links.email} className={cn(pillBase, pillOutline)}>
            <Mail className="h-4 w-4" aria-hidden="true" />
            Email me
          </a>
        </div>
        <p className="mt-4 text-sm text-[var(--found-ink-soft)]">
          No WhatsApp?{" "}
          <a
            href={links.sms}
            className="underline decoration-[var(--found-rule-strong)] underline-offset-[3px] hover:text-[var(--found-ink)]"
          >
            Send a text instead
          </a>
          .
        </p>
      </div>
    );
  }

  if (phase === "failed") {
    return (
      <div className="rounded-2xl border border-[var(--found-rule)] p-5">
        <p className="text-[15px] leading-[1.55] text-[var(--found-ink)]">
          The quick buttons would not load here.
          {emailDomain && (
            <>
              {" "}
              Please email <span className="font-medium select-all">{`found@${emailDomain}`}</span>{" "}
              and I will reply fast.
            </>
          )}
        </p>
        {siteKey && (
          <button
            type="button"
            onClick={handleRetry}
            className="mt-3 cursor-pointer text-sm font-medium text-[var(--found-accent)] underline underline-offset-[3px]"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Same pills, same labels, disabled: the finder sees what is coming and
          nothing jumps when the links arrive. The spinner sits where the
          channel icon will be. */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" disabled className={cn(pillBase, pillSolid, pillLoading)}>
          <Spinner />
          Message me on WhatsApp
        </button>
        <button type="button" disabled className={cn(pillBase, pillOutline, pillLoading)}>
          <Spinner />
          Email me
        </button>
      </div>
      <p role="status" className="mt-4 text-sm text-[var(--found-ink-soft)]">
        Checking you are a person. One moment.
      </p>
      {/* interaction-only: the widget stays invisible unless Cloudflare needs a click. */}
      <div className="mt-3">
        <Turnstile
          key={attempt}
          siteKey={siteKey}
          onSuccess={handleVerified}
          onError={handleFailed}
          onExpire={handleFailed}
          options={{ theme, size: "flexible", appearance: "interaction-only" }}
        />
      </div>
    </div>
  );
}
