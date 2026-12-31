import type { Metadata } from "next";
import { Chakra_Petch, IBM_Plex_Mono, Inter } from "next/font/google";
import "./globals.css";

// One theme for the whole site (landing page and dashboard): neon on a night-city dark.
const display = Chakra_Petch({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--display" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--mono" });
const text = Inter({ subsets: ["latin"], variable: "--text" });

export const metadata: Metadata = {
  metadataBase: new URL("https://flippt.xyz"),   // so link previews get a full image URL
  title: "Flippt — Market data for live music",
  description:
    "Flippt tracks artist popularity and concert ticket markets every day.",
  // link previews (iMessage, Slack, X) use app/opengraph-image.png; show it big
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable} ${text.variable}`}>
      <body>{children}</body>
    </html>
  );
}
