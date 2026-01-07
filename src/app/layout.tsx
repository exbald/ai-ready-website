import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AutumnProvider } from "@/components/autumn-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import type { Metadata } from "next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "AI-Readiness Scanner",
    template: "%s | AI-Readiness Scanner",
  },
  description:
    "Scan your website for AI-readiness. Get instant scores and recommendations to optimize for ChatGPT, Claude, Perplexity, and other AI assistants.",
  keywords: [
    "AI readiness",
    "website scanner",
    "SEO",
    "AI optimization",
    "ChatGPT",
    "Claude",
    "llms.txt",
    "structured data",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "AI-Readiness Scanner",
    title: "AI-Readiness Scanner",
    description:
      "Scan your website for AI-readiness. Get instant scores and recommendations to optimize for AI assistants.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI-Readiness Scanner",
    description:
      "Scan your website for AI-readiness. Get instant scores and recommendations to optimize for AI assistants.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

// JSON-LD structured data for SEO
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "AI-Readiness Scanner",
  description:
    "Scan your website for AI-readiness. Get instant scores and recommendations to optimize for AI assistants.",
  applicationCategory: "WebApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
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
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AutumnProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <SiteHeader />
            <main id="main-content">{children}</main>
            <SiteFooter />
            <Toaster richColors position="top-right" />
          </ThemeProvider>
        </AutumnProvider>
      </body>
    </html>
  );
}
