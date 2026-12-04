"use client";

/**
 * Contact-card Turnstile verification modal (landing page).
 *
 * Owns the visual modal only (built on `Modal`); all state and funnel-tracking
 * lives in `useContactCardFlow`, wired up by `ContactCardButton`.
 *
 * @module app/_sections/ContactCardTurnstileModal
 */

import type { RefObject } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

interface ContactCardTurnstileModalProps {
  isVerifying: boolean;
  verifiedToken: string | null;
  errorMessage: string | null;
  siteKey: string;
  theme: "light" | "dark";
  turnstileRef: RefObject<TurnstileInstance | null>;
  onClose: () => void;
  onSuccess: (token: string) => void;
  onError: () => void;
  onExpire: () => void;
  onManualDownload: (e: React.MouseEvent) => void;
  onRetry: () => void;
}

/**
 * Modal shell + stateful body for the contact-card download Turnstile flow.
 *
 * Renders one of four body states: verifying spinner, verified success +
 * fallback download link, active Turnstile challenge, or an inline error.
 * Mounted only while open, so the modal is always `open` here.
 *
 * @example
 * {show && <ContactCardTurnstileModal siteKey={key} theme="light" {...handlers} />}
 */
export function ContactCardTurnstileModal({
  isVerifying,
  verifiedToken,
  errorMessage,
  siteKey,
  theme,
  turnstileRef,
  onClose,
  onSuccess,
  onError,
  onExpire,
  onManualDownload,
  onRetry,
}: ContactCardTurnstileModalProps) {
  return (
    <Modal
      open
      onClose={onClose}
      title={verifiedToken ? "Contact card" : "Verify you\u2019re human"}
    >
      {!verifiedToken && (
        <p className="t-body mb-5 text-ink-2">
          Complete the verification below to download my contact card.
        </p>
      )}

      {errorMessage && (
        <div role="alert" className="mb-4 border border-rule-2 p-4">
          <p className="t-small text-ink">{errorMessage}</p>
          <button
            type="button"
            onClick={onRetry}
            className="t-ui mt-1 cursor-pointer text-ink underline underline-offset-4"
          >
            Try again
          </button>
        </div>
      )}

      {isVerifying ? (
        <div className="flex flex-col items-center py-8">
          <div className="mb-4 size-10 animate-spin rounded-full border-2 border-rule-2 border-t-ink motion-reduce:animate-none" />
          <p className="t-body text-ink-2">Verifying...</p>
        </div>
      ) : verifiedToken ? (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <p className="t-lede">Verification complete.</p>
          <p className="t-small text-ink-2">Your download will start automatically in a moment.</p>
          {/* Always show the fallback link in case the auto-download fails. */}
          <Button
            as="a"
            variant="secondary"
            href={`/api/contact-card?token=${encodeURIComponent(verifiedToken)}`}
            onClick={onManualDownload}
            className="w-full"
          >
            Download didn&apos;t start? Click here
          </Button>
        </div>
      ) : (
        <div className="flex justify-center bg-well p-3">
          <Turnstile
            ref={turnstileRef}
            siteKey={siteKey}
            onSuccess={onSuccess}
            onError={onError}
            onExpire={onExpire}
            options={{ theme, size: "normal" }}
          />
        </div>
      )}

      <Button variant="quiet" onClick={onClose} disabled={isVerifying} className="mt-4 w-full">
        Cancel
      </Button>
    </Modal>
  );
}
