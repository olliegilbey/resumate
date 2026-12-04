import { ImageResponse } from "next/og";
import resumeData from "@/data/resume-data.json";
import { initialsOf } from "@/lib/utils";

/**
 * Dynamic favicon: the seal. A 32px red square with the owner's initials in
 * Ledger, drawn from the committed TTF. Day value of the `seal` token; a
 * favicon has no night variant.
 */

export const runtime = "edge";
export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default async function Icon() {
  const initials = initialsOf(resumeData.personal.name);
  const ledger = await fetch(new URL("./fonts/Ledger-Regular.ttf", import.meta.url)).then((res) =>
    res.arrayBuffer(),
  );

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#C84053",
        borderRadius: 3,
        color: "#FBF8EF",
        fontFamily: "Ledger",
        fontSize: 18,
        lineHeight: 1,
      }}
    >
      {initials}
    </div>,
    {
      ...size,
      fonts: [{ name: "Ledger", data: ledger, style: "normal", weight: 400 }],
    },
  );
}
