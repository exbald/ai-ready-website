"use client";

import Link from "next/link";
import {
  Bot,
  CheckCircle2,
  Zap,
  FileText,
  Shield,
  ArrowRight,
} from "lucide-react";
import { UrlInput } from "@/components/scanner/url-input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const FEATURES = [
  {
    icon: CheckCircle2,
    title: "Comprehensive Analysis",
    description:
      "8+ checks covering headings, metadata, robots.txt, accessibility, and more",
  },
  {
    icon: Zap,
    title: "Instant Results",
    description:
      "Get a detailed AI-readiness score in seconds with actionable recommendations",
  },
  {
    icon: FileText,
    title: "AI File Generation",
    description:
      "Generate llms.txt and structured data files to optimize for AI crawlers",
  },
  {
    icon: Bot,
    title: "AI-Powered Insights",
    description:
      "Get personalized recommendations from AI analysis of your content",
  },
];

const CHECKS = [
  { name: "Heading Structure", tier: "free" },
  { name: "Metadata Quality", tier: "free" },
  { name: "Robots.txt Analysis", tier: "free" },
  { name: "Readability Score", tier: "logged_in" },
  { name: "Semantic HTML", tier: "logged_in" },
  { name: "Accessibility", tier: "logged_in" },
  { name: "Sitemap Check", tier: "logged_in" },
  { name: "LLMs.txt", tier: "paid" },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* Hero Section */}
      <section className="container mx-auto px-4 py-16 md:py-24">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="space-y-4">
            <Badge variant="secondary" className="text-sm px-4 py-1">
              Free to use
            </Badge>
            <div className="flex items-center justify-center gap-3 mb-2">
              <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10">
                <Bot className="h-7 w-7 text-primary" />
              </div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
                AI-Readiness Scanner
              </h1>
            </div>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Is your website ready for the AI era? Scan your site and get
              instant recommendations to improve visibility for AI assistants
              and search engines.
            </p>
          </div>

          {/* URL Scanner */}
          <div className="max-w-2xl mx-auto">
            <UrlInput size="lg" placeholder="Enter your website URL..." />
            <p className="text-sm text-muted-foreground mt-3">
              No signup required. Get your free AI-readiness score instantly.
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-16 border-t">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-12">
            What We Check
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((feature) => (
              <Card key={feature.title}>
                <CardContent className="pt-6">
                  <feature.icon className="h-10 w-10 text-primary mb-4" />
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Checks Grid */}
      <section className="container mx-auto px-4 py-16 border-t">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold text-center mb-4">
            Comprehensive AI-Readiness Checks
          </h2>
          <p className="text-center text-muted-foreground mb-12 max-w-2xl mx-auto">
            Our scanner analyzes multiple aspects of your website to ensure
            optimal visibility for AI systems.
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {CHECKS.map((check) => (
              <div
                key={check.name}
                className="flex items-center gap-2 p-3 border rounded-lg"
              >
                <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                <span className="text-sm">{check.name}</span>
                {check.tier !== "free" && (
                  <Badge
                    variant="outline"
                    className="ml-auto text-xs shrink-0"
                  >
                    {check.tier === "logged_in" ? "Free" : "Pro"}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-16 border-t">
        <div className="max-w-2xl mx-auto text-center space-y-6">
          <h2 className="text-2xl md:text-3xl font-bold">
            Ready to optimize your website for AI?
          </h2>
          <p className="text-muted-foreground">
            Enter your URL above to get started, or sign in to unlock all
            features.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 text-primary hover:underline"
            >
              Sign in for more checks
              <ArrowRight className="h-4 w-4" />
            </Link>
            <span className="text-muted-foreground hidden sm:block">|</span>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
            >
              <Shield className="h-4 w-4" />
              View Pro features
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
