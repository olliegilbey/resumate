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
import { visitorHeaders } from "@/lib/posthog-ready";
import { Button } from "@/components/ui/Button";
import { strokeFor } from "@/components/ui/TextLink";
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

/** Both keys fill the tag's width, so a thumb cannot miss. */
const keyWide = "w-full";

/**
 * Small spinner shown inside a pill while verification runs.
 */
function Spinner() {
  return (
    <Loader2
      data-testid="found-spinner"
      className="animate-spin motion-reduce:animate-none"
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
          headers: { "Content-Type": "application/json", ...visitorHeaders() },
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
        <div className="flex flex-col gap-3">
          <Button as="a" href={links.whatsapp} size="lg" className={keyWide}>
            <MessageCircle aria-hidden="true" />
            Message me on WhatsApp
          </Button>
          <Button as="a" href={links.email} variant="secondary" size="lg" className={keyWide}>
            <Mail aria-hidden="true" />
            Email me
          </Button>
        </div>
        <p className="t-small mt-4 text-ink-2">
          No WhatsApp?{" "}
          <a
            href={links.sms}
            className={cn(
              "inline-block whitespace-nowrap font-medium text-ink",
              "hand-mark",
              `hand-${strokeFor("Send a text instead")}`,
            )}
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
      <div>
        <p className="t-body text-ink">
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
          // A button, not a link, so it takes TextLink's hand underline by hand.
          <button
            type="button"
            onClick={handleRetry}
            className={cn(
              "mt-3 inline-block cursor-pointer whitespace-nowrap font-sans text-sm font-medium text-ink",
              "hand-mark",
              `hand-${strokeFor("Try again")}`,
            )}
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Same keys, same labels, disabled: the finder sees what is coming and
          nothing jumps when the links arrive. The spinner sits where the
          channel icon will be. */}
      <div className="flex flex-col gap-3">
        <Button disabled size="lg" className={keyWide}>
          <Spinner />
          Message me on WhatsApp
        </Button>
        <Button disabled variant="secondary" size="lg" className={keyWide}>
          <Spinner />
          Email me
        </Button>
      </div>
      <p role="status" className="t-small mt-4 text-ink-2">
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
