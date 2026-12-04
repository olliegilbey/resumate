"use client";

/**
 * The "Get contact card" button and its Turnstile modal.
 *
 * Owns the download flow through {@link useContactCardFlow}; the home page
 * stays a server component.
 *
 * @module app/_sections/ContactCardButton
 */

import { Button } from "@/components/ui/Button";
import { useTheme } from "@/contexts/ThemeContext";
import { ContactCardTurnstileModal } from "./ContactCardTurnstileModal";
import { useContactCardFlow } from "./useContactCardFlow";

/**
 * Props for {@link ContactCardButton}.
 *
 * @example
 * <ContactCardButton siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} />
 */
export interface ContactCardButtonProps {
  /** Cloudflare Turnstile site key. */
  siteKey: string;
}

/**
 * Primary `lg` button that opens the verification modal.
 *
 * @example
 * <ContactCardButton siteKey="1x00000000000000000000AA" />
 */
export function ContactCardButton({ siteKey }: ContactCardButtonProps) {
  const { theme } = useTheme();
  const flow = useContactCardFlow();
  return (
    <>
      <Button size="lg" onClick={flow.openModal} disabled={flow.isVerifying}>
        Get contact card
      </Button>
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
