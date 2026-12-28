import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { siteUrl } from "@/server/env";
import "./globals.css";

const display = localFont({ src: "./fonts/besley.woff2", weight: "400 900", variable: "--font-display", display: "swap" });
const text = localFont({ src: "./fonts/atkinson.woff2", weight: "200 800", variable: "--font-text", display: "swap" });

const description = "84 companies said no. 2 are worth a second look. When something changes, for you or for the job, Second Look finds the few worth asking again.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "Second Look: a rejection isn’t always final", template: "%s · Second Look" },
  description,
  openGraph: { title: "A rejection isn’t always final", description, siteName: "Second Look", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6ebe5" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1a1b" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>
        <a className="skipLink" href="#main">
          Skip to the content
        </a>
        <Header />
        {children}
        <Footer storesOnServer={Boolean(process.env.DATABASE_URL)} />
      </body>
    </html>
  );
}
