import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Roboto_Slab, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { themeScript } from "@/components/ThemeToggle";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import { ADSENSE_CLIENT, adsEnabled } from "@/lib/ads";
import { SITE_NAME, SITE_URL, TAGLINE } from "@/lib/site";

const chillax = localFont({ src: "./fonts/Chillax-Variable.woff2", variable: "--font-chillax", weight: "200 700" });
const slab = Roboto_Slab({ subsets: ["latin"], variable: "--font-slab", weight: ["300", "400", "600"] });
const plex = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-plex-mono", weight: ["400", "500"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} · ${TAGLINE}`, template: `%s · ${SITE_NAME}` },
  description: "The latest news from trusted publishers on every topic in one feed: filter, search, star what matters, plus one honest take from Unwired Brain.",
  applicationName: SITE_NAME,
  alternates: { canonical: "/", types: { "application/rss+xml": [{ url: "/feed.xml", title: SITE_NAME }] } },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_GB", url: "/" },
  twitter: { card: "summary_large_image", site: "@UnwiredBrain", creator: "@UnwiredBrain" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "black-translucent" },
  // AdSense site verification (only once a publisher ID is configured)
  ...(adsEnabled() ? { other: { "google-adsense-account": ADSENSE_CLIENT } } : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f6f4" },
    { media: "(prefers-color-scheme: dark)", color: "#08090a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${chillax.variable} ${slab.variable} ${plex.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">
          Skip to content
        </a>
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
