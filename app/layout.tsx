import type { Metadata } from "next";
import { geist, jetbrainsMono, ledger } from "./fonts";
import "./globals.css";
import { Navbar } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";
import { LayerLines } from "@/components/ui/LayerLines";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { PostHogProvider } from "@/lib/posthog-client";
import { SpeedInsights } from "@vercel/speed-insights/next";
import resumeData from "@/data/resume-data.json";

export const metadata: Metadata = {
  title: `${resumeData.personal.name} - ${resumeData.personal.tagline || "Professional Portfolio"}`,
  description:
    resumeData.summary || `${resumeData.personal.name}'s professional portfolio and resume.`,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  const stored = localStorage.getItem('theme-override')
                  const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
                  const systemTheme = systemDark ? 'dark' : 'light'
                  if (stored === systemTheme) {
                    localStorage.removeItem('theme-override')
                  }
                  const theme = stored && stored !== systemTheme ? stored : systemTheme
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark')
                  }
                } catch (error) {
                  console.warn('Theme initialization failed:', error)
                }
              })()
            `,
          }}
        />
      </head>
      <body
        className={`${ledger.variable} ${geist.variable} ${jetbrainsMono.variable} antialiased`}
      >
        <PostHogProvider>
          <ThemeProvider>
            <Navbar />
            {children}
            <LayerLines />
            {/* TODO(Task 14): remove once every page renders through <Page>, which
                carries the footer in its last card. Until then unconverted pages need it. */}
            <div className="px-6 py-6 text-center">
              <Footer />
            </div>
          </ThemeProvider>
          <SpeedInsights />
        </PostHogProvider>
      </body>
    </html>
  );
}
