import { Geist, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";

/**
 * Ledger, the display face (one weight, no italic). `next/font/google` in the
 * installed Next has no `Ledger`, so it is self-hosted from `app/fonts/`
 * (SIL OFL, licence beside it).
 *
 * @example
 * <body className={ledger.variable}>  // exposes `--font-ledger`
 */
export const ledger = localFont({
  src: "./fonts/Ledger-Regular.ttf",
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
 *
 * @example
 * <body className={jetbrainsMono.variable}>  // exposes `--font-jetbrains-mono`
 */
export const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});
