import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, Space_Grotesk } from "next/font/google";
import { AppHeader } from "@/components/app-header";
import { DatasetBoundary } from "@/components/dataset-boundary";
import { WebVitals } from "@/components/web-vitals";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Market Ops", template: "%s · Market Ops" },
  description:
    "Market operations console: portfolio performance against forecast, with an assistant that cites its evidence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${spaceGrotesk.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans xl:h-screen xl:overflow-hidden">
        <a
          href="#main"
          className="bg-ink text-surface sr-only z-50 rounded-(--radius-control) px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <WebVitals />
        <Providers>
          <DatasetBoundary>
            {/* The header reads the query string; the boundary lets the static
                404 page prerender without it. Nothing wraps the page itself, so
                notFound() can still set a real 404 status. */}
            <Suspense>
              <AppHeader />
            </Suspense>
            {children}
          </DatasetBoundary>
        </Providers>
      </body>
    </html>
  );
}
