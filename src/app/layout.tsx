import type { Metadata, Viewport } from "next";
import { Inter, Outfit } from "next/font/google";
import { SITE_URL } from "@/lib/format";
import "./globals.css";
import "./blocks.css";

const body = Inter({ variable: "--font-body", subsets: ["latin"] });
const heading = Outfit({ variable: "--font-heading", subsets: ["latin"], weight: ["500", "700", "800"] });

const DESCRIPTION = "Profiles, stories and guides about golf's biggest personalities, their families, and the game around them.";

// favicon.ico, icon.svg, apple-icon.png and manifest.ts in this folder add their own <link> tags.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Golf Personalities",
  title: { default: "Golf Personalities", template: "%s | Golf Personalities" },
  description: DESCRIPTION,
  appleWebApp: { title: "Golf Personalities", capable: true, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: {
    siteName: "Golf Personalities",
    type: "website",
    locale: "en_US",
    title: "Golf Personalities",
    description: DESCRIPTION,
    images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "Golf Personalities" }],
  },
  twitter: { card: "summary_large_image", title: "Golf Personalities", description: DESCRIPTION, images: ["/og-default.png"] },
};

export const viewport: Viewport = {
  themeColor: "#2f8a22",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
