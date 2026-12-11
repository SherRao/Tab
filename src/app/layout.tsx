import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SmoothScroll } from "@/components/ui/smooth-scroll";
import "lenis/dist/lenis.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const appUrl = process.env.NEXT_APP_URL;

export const metadata: Metadata = {
  ...meta.root,
  title: { default: meta.root.title, template: meta.titleTemplate },
  // Social images need an absolute URL. On Vercel, Next falls back to the
  // deployment URL when this is unset.
  metadataBase: appUrl ? new URL(appUrl) : undefined,
  openGraph: {
    type: "website",
    siteName: meta.app.name,
    title: meta.root.title,
    description: meta.root.description,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      style={{ colorScheme: "light" }}
    >
      <body className="min-h-full flex flex-col">
        <SmoothScroll />
        {children}
        <Analytics />
      </body>
    </html>
  );
}
