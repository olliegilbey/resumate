import { ImageResponse } from "next/og";
import resumeData from "@/data/resume-data.json";
import { initialsOf } from "@/lib/utils";

/**
 * Dynamic favicon: the seal. A 32px red square with the owner's initials in
 * Ledger, drawn from the committed TTF. Colours are literal day values of the
 * `seal` and `on-seal` tokens: Satori has no CSS variables, and a favicon has
 * no night variant.
 */

export const runtime = "edge";
export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

/** Loads the committed Ledger TTF, or `null` if it cannot be read. */
async function loadLedger(): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(new URL("./fonts/Ledger-Regular.ttf", import.meta.url));
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Icon() {
  const initials = initialsOf(resumeData.personal.name);
  // A missing font must not turn the favicon into a 500: fall back to Satori's default.
  const ledger = await loadLedger();

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#C84053",
        borderRadius: 2,
        color: "#FBF8EF",
        fontFamily: ledger ? "Ledger" : "serif",
        fontSize: 18,
        lineHeight: 1,
      }}
    >
      {initials}
    </div>,
    {
      ...size,
      ...(ledger && {
        fonts: [{ name: "Ledger", data: ledger, style: "normal" as const, weight: 400 as const }],
      }),
    },
  );
}
