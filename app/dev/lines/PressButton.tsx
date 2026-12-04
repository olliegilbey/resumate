"use client";

/**
 * A button that counts its presses, for the dev lines page: an e2e test
 * clicks it through the water and reads the count back.
 *
 * @module app/dev/lines/PressButton
 */
import { useState } from "react";
import { Button } from "@/components/ui/Button";

/**
 * A secondary button whose `data-presses` counts its clicks.
 *
 * @example
 * <PressButton>Press</PressButton>
 */
export function PressButton({ children }: { children: React.ReactNode }) {
  const [presses, setPresses] = useState(0);
  return (
    <Button variant="secondary" data-presses={presses} onClick={() => setPresses((n) => n + 1)}>
      {children}
    </Button>
  );
}
