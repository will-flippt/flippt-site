import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Flippt — Market data for live music",
  description:
    "Flippt tracks artist popularity and concert ticket markets every day.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
