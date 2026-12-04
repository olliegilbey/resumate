import { Geist, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";

/**
 * Ledger, the display face (one weight, no italic). `next/font/google` in the
 * installed Next has no `Ledger`, so it is self-hosted from `app/fonts/`
 * (SIL OFL, licence beside it).
 *
 * The page loads a latin subset as WOFF2 (11 KB, against 29 KB for the TTF
 * gzipped). Ledger is a Reserved Font Name, so the subset, a Modified Version
 * under the OFL, is renamed "Resumate Display". The full TTF stays for
 * `app/icon.tsx`, whose renderer reads TTF only. To rebuild the subset (with
 * fonttools and brotli): `pyftsubset Ledger-Regular.ttf --flavor=woff2
 * --layout-features='*' --unicodes=<Google Fonts' latin range>`, then set
 * name IDs 1, 3, 4 and 6 to the new name.
 *
 * @example
 * <body className={ledger.variable}>  // exposes `--font-ledger`
 */
export const ledger = localFont({
  src: "./fonts/ResumateDisplay-latin.woff2",
  weight: "400",
  style: "normal",
  display: "swap",
  preload: true,
  variable: "--font-ledger",
  fallback: ["Georgia", "serif"],
  adjustFontFallback: "Times New Roman",
});

/**
 * Geist, the body and UI face.
 *
 * @example
 * <body className={geist.variable}>  // exposes `--font-geist-sans`
 */
export const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

/**
 * JetBrains Mono, the label face. Not preloaded: labels sit below the fold.
 * Labels use weight 400 only, and a single static weight is half the size of
 * the variable file.
 *
 * @example
 * <body className={jetbrainsMono.variable}>  // exposes `--font-jetbrains-mono`
 */
export const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});
