"use client";

/**
 * "Save my contact card" link for the lost-and-found page.
 *
 * Reuses the home page's contact-card flow as is: the same Turnstile modal,
 * the same `/api/contact-card` endpoint, the same analytics events. It is the
 * quiet third option, for a finder who would rather call later.
 *
 * @module app/found/SaveContactCard
 */

import { ContactCardTurnstileModal } from "@/app/_sections/ContactCardTurnstileModal";
import { useContactCardFlow } from "@/app/_sections/useContactCardFlow";
import { strokeFor } from "@/components/ui/TextLink";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";

/** Props for {@link SaveContactCard}. */
export interface SaveContactCardProps {
  /** Cloudflare Turnstile site key. Empty when not configured. */
  siteKey: string;
}

/**
 * Text button that opens the Turnstile-gated vCard download.
 *
 * @param siteKey - Turnstile site key. Without one the download cannot be
 *   verified, so the link is not offered at all.
 * @returns The link plus its modal, or `null` when Turnstile is not configured.
 *
 * @example
 * <SaveContactCard siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} />
 */
export function SaveContactCard({ siteKey }: SaveContactCardProps) {
  const { theme } = useTheme();
  const flow = useContactCardFlow();

  if (!siteKey) return null;

  return (
    <>
      <button
        type="button"
        onClick={flow.openModal}
        disabled={flow.isVerifying}
        className={cn(
          "inline-block cursor-pointer whitespace-nowrap font-sans text-sm font-medium text-ink disabled:opacity-50",
          "hand-mark",
          `hand-${strokeFor("Save my contact card")}`,
        )}
      >
        Save my contact card
      </button>
      {flow.showTurnstileModal && (
        <ContactCardTurnstileModal
          isVerifying={flow.isVerifying}
          verifiedToken={flow.verifiedToken}
          errorMessage={flow.errorMessage}
          siteKey={siteKey}
          theme={theme}
          turnstileRef={flow.turnstileRef}
          onClose={flow.handleCloseModal}
          onSuccess={flow.handleTurnstileSuccess}
          onError={flow.handleTurnstileError}
          onExpire={flow.handleTurnstileExpire}
          onManualDownload={flow.handleManualDownloadClick}
          onRetry={flow.handleRetry}
        />
      )}
    </>
  );
}
