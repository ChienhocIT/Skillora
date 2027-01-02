import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Geist_Mono } from "next/font/google";

import { StickerFilter } from "@/components/art";
import { Providers } from "@/components/providers";

import "./globals.css";

// The kit uses three weights only. 600, 700 and 900 all resolve to 800.
const vietnam = Be_Vietnam_Pro({
  variable: "--font-vietnam",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Skillora - Learn, Teach, Grow",
    template: "%s - Skillora",
  },
  description:
    "Skillora is a modern learning marketplace where learners discover courses, instructors build and publish content, and admins manage the platform.",
  keywords: ["learning", "courses", "education", "marketplace", "online learning", "Skillora"],
  openGraph: {
    type: "website",
    siteName: "Skillora",
    title: "Skillora - Learn, Teach, Grow",
    description: "A modern learning marketplace for learners, instructors, and admins.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff8ec" },
    { media: "(prefers-color-scheme: dark)", color: "#242134" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${vietnam.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <StickerFilter />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
