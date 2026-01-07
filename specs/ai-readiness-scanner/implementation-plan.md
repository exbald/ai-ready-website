# Implementation Plan: AI-Readiness Scanner SaaS

## Overview

Build a tiered SaaS application that scans websites for AI-readiness optimization. The implementation follows 5 phases (sprints), progressing from core MVP through payments and AI features.

---

## Phase 1: Database Schema & Core Infrastructure ✅

Set up the database schema and foundational services needed for scanning.

### Tasks

- [x] Add scan tables to `src/lib/schema.ts`
  - [x] `scan` table - Core scan tracking
  - [x] `scanResult` table - Individual check results
  - [x] `aiAnalysis` table - AI-generated insights (paid tier)
  - [x] `generatedFile` table - Generated files (paid tier)
- [x] Update `src/lib/env.ts` to validate new environment variables
- [x] Generate and run database migration
- [x] Create Firecrawl service wrapper (`src/lib/scanner/firecrawl.ts`)
- [x] Create tier configuration (`src/lib/scanner/tier-config.ts`)

### Technical Details

**Database Schema** (`src/lib/schema.ts`):

```typescript
import { pgTable, text, timestamp, integer, jsonb, uuid, pgEnum } from "drizzle-orm/pg-core";

// Scan status enum
export const scanStatusEnum = pgEnum("scan_status", ["pending", "processing", "completed", "failed"]);

// Tier enum
export const tierEnum = pgEnum("tier", ["free", "logged_in", "paid"]);

// Core scan tracking
export const scan = pgTable("scan", {
  id: uuid("id").defaultRandom().primaryKey(),
  url: text("url").notNull(),
  normalizedUrl: text("normalized_url").notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  tier: tierEnum("tier").notNull().default("free"),
  status: scanStatusEnum("status").notNull().default("pending"),
  overallScore: integer("overall_score"),
  metadata: jsonb("metadata"), // { title, description, etc. }
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

// Individual check results
export const scanResult = pgTable("scan_result", {
  id: uuid("id").defaultRandom().primaryKey(),
  scanId: uuid("scan_id").references(() => scan.id, { onDelete: "cascade" }).notNull(),
  checkId: text("check_id").notNull(), // "heading-structure", "readability", etc.
  score: integer("score").notNull(), // 0-100
  weight: integer("weight").notNull(), // Multiplied by 10 (14 = 1.4x)
  status: text("status").notNull(), // "pass", "warning", "fail"
  details: jsonb("details"), // Check-specific details
  recommendations: jsonb("recommendations"), // Array of strings
});

// AI analysis (paid tier)
export const aiAnalysis = pgTable("ai_analysis", {
  id: uuid("id").defaultRandom().primaryKey(),
  scanId: uuid("scan_id").references(() => scan.id, { onDelete: "cascade" }).notNull().unique(),
  overallInsight: text("overall_insight"),
  topPriorities: jsonb("top_priorities"), // Array of { priority: string, impact: string }
  llmsTxtSuggestion: text("llms_txt_suggestion"),
  structuredDataSuggestion: jsonb("structured_data_suggestion"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Generated files (paid tier)
export const generatedFile = pgTable("generated_file", {
  id: uuid("id").defaultRandom().primaryKey(),
  scanId: uuid("scan_id").references(() => scan.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  fileType: text("file_type").notNull(), // "llms-txt", "structured-data"
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

**Environment Variables** (`src/lib/env.ts` additions):

```typescript
// Add to schema
FIRECRAWL_API_KEY: z.string().min(1),
AUTUMN_SECRET_KEY: z.string().optional(), // Optional until Phase 3
```

**Firecrawl Service** (`src/lib/scanner/firecrawl.ts`):

```typescript
import Firecrawl from "@mendable/firecrawl-js";
import { env } from "@/lib/env";

const firecrawl = new Firecrawl({ apiKey: env.FIRECRAWL_API_KEY });

export async function scrapeUrl(url: string) {
  const result = await firecrawl.scrapeUrl(url, {
    formats: ["html", "markdown"],
    includeTags: ["title", "meta", "h1", "h2", "h3", "h4", "h5", "h6", "img", "a", "main", "article", "nav", "header", "footer", "section"],
  });
  return result;
}
```

**Tier Configuration** (`src/lib/scanner/tier-config.ts`):

```typescript
export const TIERS = {
  free: {
    checks: ["heading-structure", "metadata-quality", "robots-txt"],
    scansPerMonth: 5,
    hasAiAnalysis: false,
    hasFileGeneration: false,
  },
  logged_in: {
    checks: ["heading-structure", "metadata-quality", "robots-txt", "readability", "semantic-html", "accessibility", "sitemap"],
    scansPerMonth: 20,
    hasAiAnalysis: false,
    hasFileGeneration: false,
  },
  paid: {
    checks: ["heading-structure", "metadata-quality", "robots-txt", "readability", "semantic-html", "accessibility", "sitemap", "llms-txt"],
    scansPerMonth: 100,
    hasAiAnalysis: true,
    hasFileGeneration: true,
  },
} as const;

export type Tier = keyof typeof TIERS;

export function getAvailableChecks(tier: Tier): string[] {
  return TIERS[tier].checks;
}
```

**CLI Commands**:
```bash
pnpm add @mendable/firecrawl-js
pnpm run db:generate
pnpm run db:migrate
```

---

## Phase 2: Scanner Checks Implementation ✅

Implement the 4 basic checks for the free tier MVP.

### Tasks

- [x] Create check orchestrator (`src/lib/scanner/checks/index.ts`)
- [x] Implement heading structure check (`src/lib/scanner/checks/heading-structure.ts`)
- [x] Implement metadata quality check (`src/lib/scanner/checks/metadata-quality.ts`)
- [x] Implement robots.txt check (`src/lib/scanner/checks/robots-txt.ts`)
- [x] Create score calculator (`src/lib/scanner/score-calculator.ts`)
- [x] Create URL normalizer utility (already in `src/lib/scanner/firecrawl.ts`)

### Technical Details

**Check Interface** (`src/lib/scanner/checks/types.ts`):

```typescript
export interface CheckResult {
  checkId: string;
  score: number; // 0-100
  weight: number; // e.g., 14 = 1.4x
  status: "pass" | "warning" | "fail";
  details: Record<string, unknown>;
  recommendations: string[];
}

export interface CheckInput {
  url: string;
  html: string;
  markdown: string;
  metadata: {
    title?: string;
    description?: string;
    author?: string;
  };
}

export type CheckFunction = (input: CheckInput) => Promise<CheckResult>;
```

**Heading Structure Check** (`src/lib/scanner/checks/heading-structure.ts`):

```typescript
import { JSDOM } from "jsdom";
import type { CheckInput, CheckResult } from "./types";

export async function checkHeadingStructure(input: CheckInput): Promise<CheckResult> {
  const dom = new JSDOM(input.html);
  const doc = dom.window.document;

  const h1s = doc.querySelectorAll("h1");
  const headings = doc.querySelectorAll("h1, h2, h3, h4, h5, h6");

  let score = 100;
  const recommendations: string[] = [];

  // Check H1 uniqueness
  if (h1s.length === 0) {
    score -= 40;
    recommendations.push("Add a single H1 heading to clearly define the page topic");
  } else if (h1s.length > 1) {
    score -= 20;
    recommendations.push(`Found ${h1s.length} H1 headings. Use only one H1 per page`);
  }

  // Check hierarchy (no skipped levels)
  // ... implementation

  return {
    checkId: "heading-structure",
    score,
    weight: 14, // 1.4x
    status: score >= 70 ? "pass" : score >= 40 ? "warning" : "fail",
    details: { h1Count: h1s.length, totalHeadings: headings.length },
    recommendations,
  };
}
```

**Score Calculator** (`src/lib/scanner/score-calculator.ts`):

```typescript
import type { CheckResult } from "./checks/types";

interface ScoreConfig {
  contentBonusThreshold: number; // Default: 60
  techDomains: string[]; // Domains that get bonus
}

export function calculateOverallScore(results: CheckResult[], config?: Partial<ScoreConfig>): number {
  const { contentBonusThreshold = 60, techDomains = [] } = config ?? {};

  // Weighted average
  const totalWeight = results.reduce((sum, r) => sum + r.weight, 0);
  const weightedSum = results.reduce((sum, r) => sum + r.score * r.weight, 0);
  let baseScore = weightedSum / totalWeight;

  // Content bonus: +10-15 if 2+ core metrics >= 60
  const coreChecks = ["heading-structure", "metadata-quality", "readability"];
  const passingCoreChecks = results.filter(
    r => coreChecks.includes(r.checkId) && r.score >= contentBonusThreshold
  );
  if (passingCoreChecks.length >= 2) {
    baseScore += 10 + (passingCoreChecks.length - 2) * 5;
  }

  // Domain bonus would be applied based on URL
  // ... implementation

  return Math.min(100, Math.round(baseScore));
}
```

**Check Orchestrator** (`src/lib/scanner/checks/index.ts`):

```typescript
import { getAvailableChecks, type Tier } from "../tier-config";
import { checkHeadingStructure } from "./heading-structure";
import { checkMetadataQuality } from "./metadata-quality";
import { checkRobotsTxt } from "./robots-txt";
// ... other imports

const CHECK_MAP: Record<string, CheckFunction> = {
  "heading-structure": checkHeadingStructure,
  "metadata-quality": checkMetadataQuality,
  "robots-txt": checkRobotsTxt,
  // ... other checks
};

export async function runChecks(input: CheckInput, tier: Tier): Promise<CheckResult[]> {
  const availableChecks = getAvailableChecks(tier);
  const results = await Promise.all(
    availableChecks.map(checkId => CHECK_MAP[checkId](input))
  );
  return results;
}
```

**CLI Commands**:
```bash
pnpm add jsdom
pnpm add -D @types/jsdom
```

---

## Phase 3: API Routes & Landing Page ✅

Create the scan API endpoints and modify the landing page for URL input.

### Tasks

- [x] Create POST `/api/scan` endpoint (`src/app/api/scan/route.ts`)
- [x] Create GET `/api/scan/[id]` endpoint (`src/app/api/scan/[id]/route.ts`)
- [x] Create GET `/api/scans` endpoint for history (`src/app/api/scans/route.ts`)
- [x] Create URL input component (`src/components/scanner/url-input.tsx`)
- [x] Create scan progress component (`src/components/scanner/scan-progress.tsx`)
- [x] Create score gauge component (`src/components/scanner/score-gauge.tsx`)
- [x] Create check list component (`src/components/scanner/check-list.tsx`)
- [x] Modify landing page (`src/app/page.tsx`) to include URL scanner
- [x] Create basic results page (`src/app/scan/[id]/page.tsx`)
- [x] Create results page loading skeleton (`src/app/scan/[id]/loading.tsx`)

### Technical Details

**POST /api/scan** (`src/app/api/scan/route.ts`):

```typescript
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { scan, scanResult } from "@/lib/schema";
import { scrapeUrl } from "@/lib/scanner/firecrawl";
import { runChecks } from "@/lib/scanner/checks";
import { calculateOverallScore } from "@/lib/scanner/score-calculator";
import { getTierFromSession } from "@/lib/scanner/tier-config";

export async function POST(req: NextRequest) {
  const { url } = await req.json();

  // Validate URL
  try {
    new URL(url);
  } catch {
    return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
  }

  // Get session and determine tier
  const session = await auth.api.getSession({ headers: await headers() });
  const tier = getTierFromSession(session); // "free" | "logged_in" | "paid"

  // TODO: Check usage limits via Autumn (Phase 5)

  // Create scan record
  const [newScan] = await db.insert(scan).values({
    url,
    normalizedUrl: normalizeUrl(url),
    userId: session?.user?.id ?? null,
    tier,
    status: "processing",
  }).returning();

  // Scrape and analyze (could be background job in production)
  try {
    const scrapeResult = await scrapeUrl(url);
    const checkResults = await runChecks({
      url,
      html: scrapeResult.html,
      markdown: scrapeResult.markdown,
      metadata: scrapeResult.metadata,
    }, tier);

    // Save results
    await db.insert(scanResult).values(
      checkResults.map(r => ({ ...r, scanId: newScan.id }))
    );

    // Update scan with overall score
    const overallScore = calculateOverallScore(checkResults);
    await db.update(scan)
      .set({ status: "completed", overallScore, completedAt: new Date() })
      .where(eq(scan.id, newScan.id));

    return NextResponse.json({ scanId: newScan.id, status: "completed" });
  } catch (error) {
    await db.update(scan)
      .set({ status: "failed" })
      .where(eq(scan.id, newScan.id));
    throw error;
  }
}
```

**URL Input Component** (`src/components/scanner/url-input.tsx`):

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export function UrlInput() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleScan = async () => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Scan failed");
      }

      const { scanId } = await res.json();
      router.push(`/scan/${scanId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 w-full max-w-2xl">
      <div className="flex gap-2">
        <Input
          type="url"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="flex-1"
        />
        <Button onClick={handleScan} disabled={loading || !url}>
          {loading ? <Spinner className="mr-2" /> : null}
          Scan
        </Button>
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
    </div>
  );
}
```

**Results Page Structure** (`src/app/scan/[id]/page.tsx`):

```typescript
import { db } from "@/lib/db";
import { scan, scanResult } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ScoreGauge } from "@/components/scanner/score-gauge";
import { CheckList } from "@/components/scanner/check-list";

export default async function ScanResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const scanData = await db.query.scan.findFirst({
    where: eq(scan.id, id),
  });

  if (!scanData) notFound();

  const results = await db.query.scanResult.findMany({
    where: eq(scanResult.scanId, id),
  });

  return (
    <main className="container py-8">
      <h1 className="text-2xl font-bold mb-4">{scanData.url}</h1>
      <ScoreGauge score={scanData.overallScore ?? 0} />
      <CheckList results={results} userTier={scanData.tier} />
    </main>
  );
}
```

---

## Phase 4: Extended Checks (Logged-in Tier) ✅

Implement additional checks available to authenticated users.

### Tasks

- [x] Implement readability check (`src/lib/scanner/checks/readability.ts`)
- [x] Implement semantic HTML check (`src/lib/scanner/checks/semantic-html.ts`)
- [x] Implement accessibility check (`src/lib/scanner/checks/accessibility.ts`)
- [x] Implement sitemap check (`src/lib/scanner/checks/sitemap.ts`)
- [x] Create check card component (`src/components/scanner/check-card.tsx`) - Already in check-list.tsx
- [x] Create check list with tier locking (`src/components/scanner/check-list.tsx`) - Already implemented
- [x] Create upgrade prompt component (`src/components/scanner/upgrade-prompt.tsx`)
- [x] Create scan history page (`src/app/dashboard/scans/page.tsx`)

### Technical Details

**Readability Check** (`src/lib/scanner/checks/readability.ts`):

```typescript
// Uses Flesch-Kincaid formula
// Score = 206.835 - 1.015 * (words/sentences) - 84.6 * (syllables/words)

export async function checkReadability(input: CheckInput): Promise<CheckResult> {
  const text = input.markdown.replace(/[#*`\[\]()]/g, ""); // Strip markdown

  const sentences = text.split(/[.!?]+/).filter(Boolean).length;
  const words = text.split(/\s+/).filter(Boolean);
  const syllables = words.reduce((sum, word) => sum + countSyllables(word), 0);

  const avgWordsPerSentence = words.length / sentences;
  const avgSyllablesPerWord = syllables / words.length;

  const fleschScore = 206.835 - (1.015 * avgWordsPerSentence) - (84.6 * avgSyllablesPerWord);
  const normalizedScore = Math.max(0, Math.min(100, fleschScore));

  return {
    checkId: "readability",
    score: Math.round(normalizedScore),
    weight: 15, // 1.5x
    status: normalizedScore >= 60 ? "pass" : normalizedScore >= 40 ? "warning" : "fail",
    details: { fleschScore, avgWordsPerSentence, avgSyllablesPerWord },
    recommendations: normalizedScore < 60
      ? ["Simplify sentence structure", "Use shorter words where possible"]
      : [],
  };
}

function countSyllables(word: string): number {
  // Basic syllable counting algorithm
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  word = word.replace(/^y/, "");
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}
```

**Check Card Component** (`src/components/scanner/check-card.tsx`):

```typescript
"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lock } from "lucide-react";
import type { CheckResult } from "@/lib/scanner/checks/types";

interface CheckCardProps {
  result?: CheckResult;
  checkId: string;
  isLocked: boolean;
}

const CHECK_NAMES: Record<string, string> = {
  "heading-structure": "Heading Structure",
  "metadata-quality": "Metadata Quality",
  "robots-txt": "Robots.txt",
  "readability": "Readability",
  "semantic-html": "Semantic HTML",
  "accessibility": "Accessibility",
  "sitemap": "Sitemap",
  "llms-txt": "LLMs.txt",
};

export function CheckCard({ result, checkId, isLocked }: CheckCardProps) {
  if (isLocked) {
    return (
      <Card className="opacity-60">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm">{CHECK_NAMES[checkId]}</CardTitle>
          <Lock className="h-4 w-4" />
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">Upgrade to unlock</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm">{CHECK_NAMES[checkId]}</CardTitle>
        <Badge variant={result?.status === "pass" ? "default" : result?.status === "warning" ? "secondary" : "destructive"}>
          {result?.score}/100
        </Badge>
      </CardHeader>
      <CardContent>
        {result?.recommendations.map((rec, i) => (
          <p key={i} className="text-sm text-muted-foreground">• {rec}</p>
        ))}
      </CardContent>
    </Card>
  );
}
```

**Scan History Page** (`src/app/dashboard/scans/page.tsx`):

```typescript
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { scan } from "@/lib/schema";
import { eq, desc } from "drizzle-orm";
import Link from "next/link";

export default async function ScanHistoryPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const scans = await db.query.scan.findMany({
    where: eq(scan.userId, session.user.id),
    orderBy: desc(scan.createdAt),
  });

  return (
    <main className="container py-8">
      <h1 className="text-2xl font-bold mb-6">Scan History</h1>
      <div className="space-y-4">
        {scans.map((s) => (
          <Link key={s.id} href={`/scan/${s.id}`} className="block">
            <div className="border rounded-lg p-4 hover:bg-muted transition">
              <p className="font-medium">{s.url}</p>
              <p className="text-sm text-muted-foreground">
                Score: {s.overallScore ?? "—"} • {new Date(s.createdAt).toLocaleDateString()}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
```

---

## Phase 5: Autumn + Stripe Integration ✅

Integrate Autumn SDK for Stripe payments, usage tracking, and subscription management.

### Tasks

- [x] Install Autumn SDK packages
- [x] Create Autumn handler route (`src/app/api/autumn/[...autumn]/route.ts`)
- [x] Create Autumn provider component (`src/components/autumn-provider.tsx`)
- [x] Wrap root layout with AutumnProvider
- [x] Update tier detection to use Autumn customer state
- [x] Implement usage tracking in scan endpoint
- [x] Create pricing page (`src/app/pricing/page.tsx`)
- [x] Add upgrade prompts with checkout integration

### Technical Details

**CLI Commands**:
```bash
pnpm add autumn-js @useautumn/react
```

**Environment Variables**:
```env
AUTUMN_SECRET_KEY=atm_...
```

**Autumn Handler** (`src/app/api/autumn/[...autumn]/route.ts`):

```typescript
import { autumnHandler } from "autumn-js/next";

export const { GET, POST } = autumnHandler();
```

**Autumn Provider** (`src/components/autumn-provider.tsx`):

```typescript
"use client";

import { AutumnProvider as Provider } from "@useautumn/react";

export function AutumnProvider({ children }: { children: React.ReactNode }) {
  return <Provider>{children}</Provider>;
}
```

**Root Layout Update** (`src/app/layout.tsx`):

```typescript
import { AutumnProvider } from "@/components/autumn-provider";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <AutumnProvider>
          {/* existing providers */}
          {children}
        </AutumnProvider>
      </body>
    </html>
  );
}
```

**Usage Tracking in Scan API**:

```typescript
import { check, track } from "autumn-js";

// Before scan
const canScan = await check("scans", { customerId: session?.user?.id });
if (!canScan.allowed) {
  return NextResponse.json({ error: "Scan limit reached" }, { status: 429 });
}

// After successful scan
await track("scans", { customerId: session?.user?.id, value: 1 });
```

**Pricing Page** (`src/app/pricing/page.tsx`):

```typescript
"use client";

import { useCheckout } from "@useautumn/react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const PLANS = [
  { id: "free", name: "Free", price: 0, features: ["5 scans/month", "4 basic checks"] },
  { id: "pro", name: "Pro", price: 19, features: ["100 scans/month", "All 9 checks", "AI analysis", "File generation"] },
];

export default function PricingPage() {
  const { checkout, loading } = useCheckout();

  return (
    <main className="container py-12">
      <h1 className="text-3xl font-bold text-center mb-8">Pricing</h1>
      <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
        {PLANS.map((plan) => (
          <Card key={plan.id}>
            <CardHeader>
              <CardTitle>{plan.name}</CardTitle>
              <p className="text-2xl font-bold">${plan.price}/mo</p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 mb-6">
                {plan.features.map((f) => (
                  <li key={f}>✓ {f}</li>
                ))}
              </ul>
              {plan.price > 0 && (
                <Button
                  onClick={() => checkout({ productId: plan.id })}
                  disabled={loading}
                  className="w-full"
                >
                  Upgrade
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </main>
  );
}
```

**Autumn Dashboard Configuration** (manual step):

Create products in Autumn dashboard:
- **Free**: `{ features: [{ id: "scans", included: 5, interval: "month" }] }`
- **Pro**: `{ features: [{ id: "scans", included: 100, interval: "month" }], price: $19/month }`

---

## Phase 6: AI Analysis & File Generation ✅

Implement AI-powered analysis and file generation for paid users.

### Tasks

- [x] Create AI analysis service (`src/lib/scanner/ai-analysis.ts`)
- [x] Implement llms.txt generator (`src/lib/scanner/file-generators/llms-txt.ts`)
- [x] Implement structured data generator (`src/lib/scanner/file-generators/structured-data.ts`)
- [x] Create POST `/api/scan/[id]/ai-analysis` endpoint
- [x] Create POST `/api/scan/[id]/generate` endpoint
- [x] Create AI insights panel component (`src/components/scanner/ai-insights-panel.tsx`)
- [x] Create file preview/download component (`src/components/scanner/file-preview.tsx`)
- [x] Implement llms.txt check (`src/lib/scanner/checks/llms-txt.ts`)

### Technical Details

**AI Analysis Service** (`src/lib/scanner/ai-analysis.ts`):

```typescript
import { openrouter } from "@openrouter/ai-sdk-provider";
import { generateObject } from "ai";
import { z } from "zod";
import type { CheckResult } from "./checks/types";

const analysisSchema = z.object({
  overallInsight: z.string(),
  topPriorities: z.array(z.object({
    priority: z.string(),
    impact: z.string(),
  })).max(5),
  llmsTxtSuggestion: z.string(),
  structuredDataSuggestion: z.object({
    "@context": z.literal("https://schema.org"),
    "@type": z.string(),
  }).passthrough(),
});

export async function generateAiAnalysis(
  url: string,
  results: CheckResult[],
  pageContent: string
) {
  const { object } = await generateObject({
    model: openrouter(process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini"),
    schema: analysisSchema,
    prompt: `Analyze this website for AI-readiness based on the scan results.

URL: ${url}

Scan Results:
${results.map(r => `- ${r.checkId}: ${r.score}/100 (${r.status})`).join("\n")}

Page Content Summary:
${pageContent.slice(0, 2000)}

Provide:
1. An overall insight about the website's AI-readiness
2. Top 5 priority improvements with impact descriptions
3. A suggested llms.txt content
4. Recommended Schema.org structured data`,
  });

  return object;
}
```

**llms.txt Generator** (`src/lib/scanner/file-generators/llms-txt.ts`):

```typescript
import type { CheckResult } from "../checks/types";

interface LlmsTxtConfig {
  url: string;
  title: string;
  description: string;
  results: CheckResult[];
}

export function generateLlmsTxt(config: LlmsTxtConfig): string {
  const { url, title, description } = config;
  const domain = new URL(url).hostname;

  return `# ${title}

> ${description}

## About
This website provides information about ${domain}.

## Allowed Usage
- AI assistants may use this content to answer questions
- Content may be summarized and referenced
- Please link back to original source when possible

## Contact
For questions about AI usage of this content, contact the site owner.

## Sitemap
${url}/sitemap.xml
`;
}
```

**AI Analysis API** (`src/app/api/scan/[id]/ai-analysis/route.ts`):

```typescript
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { scan, scanResult, aiAnalysis } from "@/lib/schema";
import { eq } from "drizzle-orm";
import { generateAiAnalysis } from "@/lib/scanner/ai-analysis";
import { check } from "autumn-js";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Auth check
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check paid tier via Autumn
  const { allowed } = await check("ai-analysis", { customerId: session.user.id });
  if (!allowed) {
    return NextResponse.json({ error: "Upgrade required" }, { status: 403 });
  }

  // Get scan and results
  const scanData = await db.query.scan.findFirst({ where: eq(scan.id, id) });
  if (!scanData) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  const results = await db.query.scanResult.findMany({
    where: eq(scanResult.scanId, id),
  });

  // Generate analysis
  const analysis = await generateAiAnalysis(
    scanData.url,
    results,
    scanData.metadata?.content || ""
  );

  // Save to database
  await db.insert(aiAnalysis).values({
    scanId: id,
    ...analysis,
  });

  return NextResponse.json(analysis);
}
```

---

## Phase 7: Polish & Production Readiness ✅

Final polish, error handling, and production optimizations.

### Tasks

- [x] Add rate limiting middleware
- [x] Implement error boundaries and fallbacks
- [x] Add caching for repeat URL scans
- [x] Create score gauge component (`src/components/scanner/score-gauge.tsx`)
- [x] Add loading states and skeletons
- [x] Add analytics tracking
- [x] Update env.example with all required variables
- [x] Test all tier flows end-to-end

### Technical Details

**Rate Limiting** (using existing patterns or new middleware):

```typescript
// src/middleware.ts or rate-limit utility
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "1 m"), // 10 requests per minute
});

export async function rateLimit(identifier: string) {
  const { success, remaining } = await ratelimit.limit(identifier);
  return { success, remaining };
}
```

**Score Gauge Component** (`src/components/scanner/score-gauge.tsx`):

```typescript
"use client";

interface ScoreGaugeProps {
  score: number;
  size?: "sm" | "md" | "lg";
}

export function ScoreGauge({ score, size = "md" }: ScoreGaugeProps) {
  const sizes = { sm: 80, md: 120, lg: 160 };
  const diameter = sizes[size];
  const strokeWidth = diameter * 0.1;
  const radius = (diameter - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (score / 100) * circumference;

  const color = score >= 70 ? "text-green-500" : score >= 40 ? "text-yellow-500" : "text-red-500";

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={diameter} height={diameter} className="-rotate-90">
        <circle
          cx={diameter / 2}
          cy={diameter / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted"
        />
        <circle
          cx={diameter / 2}
          cy={diameter / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={color}
        />
      </svg>
      <span className="absolute text-2xl font-bold">{score}</span>
    </div>
  );
}
```

**Updated env.example**:

```env
# Database
POSTGRES_URL=postgresql://user:password@localhost:5432/db_name

# Better Auth
BETTER_AUTH_SECRET=32-char-random-string

# AI via OpenRouter
OPENROUTER_API_KEY=sk-or-v1-your-key
OPENROUTER_MODEL=openai/gpt-4o-mini

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Firecrawl (required for scanning)
FIRECRAWL_API_KEY=fc-...

# Autumn (required for payments)
AUTUMN_SECRET_KEY=atm_...

# Optional: Rate limiting with Upstash
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

---

## Files Summary

### New Files to Create

| Path | Purpose |
|------|---------|
| `src/lib/scanner/firecrawl.ts` | Firecrawl API wrapper |
| `src/lib/scanner/tier-config.ts` | Tier definitions and limits |
| `src/lib/scanner/score-calculator.ts` | Weighted scoring algorithm |
| `src/lib/scanner/ai-analysis.ts` | OpenRouter AI analysis |
| `src/lib/scanner/checks/index.ts` | Check orchestrator |
| `src/lib/scanner/checks/types.ts` | TypeScript interfaces |
| `src/lib/scanner/checks/heading-structure.ts` | Heading check |
| `src/lib/scanner/checks/metadata-quality.ts` | Metadata check |
| `src/lib/scanner/checks/robots-txt.ts` | Robots.txt check |
| `src/lib/scanner/checks/readability.ts` | Readability check |
| `src/lib/scanner/checks/semantic-html.ts` | Semantic HTML check |
| `src/lib/scanner/checks/accessibility.ts` | Accessibility check |
| `src/lib/scanner/checks/sitemap.ts` | Sitemap check |
| `src/lib/scanner/checks/llms-txt.ts` | llms.txt check |
| `src/lib/scanner/file-generators/llms-txt.ts` | llms.txt generator |
| `src/lib/scanner/file-generators/structured-data.ts` | Schema.org generator |
| `src/app/api/scan/route.ts` | POST scan endpoint |
| `src/app/api/scan/[id]/route.ts` | GET scan results |
| `src/app/api/scan/[id]/ai-analysis/route.ts` | AI analysis endpoint |
| `src/app/api/scan/[id]/generate/route.ts` | File generation endpoint |
| `src/app/api/scans/route.ts` | Scan history endpoint |
| `src/app/api/autumn/[...autumn]/route.ts` | Autumn handler |
| `src/app/scan/[id]/page.tsx` | Results page |
| `src/app/dashboard/scans/page.tsx` | Scan history page |
| `src/app/pricing/page.tsx` | Pricing page |
| `src/components/scanner/url-input.tsx` | URL input component |
| `src/components/scanner/scan-progress.tsx` | Progress indicator |
| `src/components/scanner/score-gauge.tsx` | Circular score display |
| `src/components/scanner/check-card.tsx` | Check result card |
| `src/components/scanner/check-list.tsx` | Check list with locking |
| `src/components/scanner/upgrade-prompt.tsx` | Upgrade CTA |
| `src/components/scanner/ai-insights-panel.tsx` | AI analysis display |
| `src/components/scanner/file-preview.tsx` | File preview/download |
| `src/components/autumn-provider.tsx` | Autumn provider wrapper |

### Files to Modify

| Path | Changes |
|------|---------|
| `src/lib/schema.ts` | Add 4 new tables |
| `src/lib/env.ts` | Add Firecrawl/Autumn env validation |
| `src/app/page.tsx` | Add URL scanner input |
| `src/app/layout.tsx` | Wrap with AutumnProvider |
| `package.json` | Add dependencies |
| `env.example` | Add new environment variables |
