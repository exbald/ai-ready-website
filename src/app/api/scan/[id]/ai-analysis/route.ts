/**
 * AI Analysis API Endpoint
 *
 * POST /api/scan/[id]/ai-analysis
 *
 * Generates AI-powered insights for a completed scan.
 * Requires authentication and paid tier.
 */

import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { autumn } from "@/lib/autumn";
import { db } from "@/lib/db";
import { rateLimitAiAnalysis } from "@/lib/rate-limit";
import { generateAiAnalysis } from "@/lib/scanner/ai-analysis";
import type { CheckResult } from "@/lib/scanner/checks/types";
import { scan, scanResult, aiAnalysis } from "@/lib/schema";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Validate UUID format
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      return NextResponse.json({ error: "Invalid scan ID" }, { status: 400 });
    }

    // Auth check
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Apply rate limiting
    const rateLimitResult = await rateLimitAiAnalysis(session.user.id);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded",
          message: "Too many AI analysis requests. Please try again later.",
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.ceil((rateLimitResult.reset - Date.now()) / 1000)
            ),
          },
        }
      );
    }

    // Check paid tier via Autumn (ai-analysis feature)
    if (autumn.isConfigured()) {
      const { allowed } = await autumn.check(session.user.id, "ai-analysis");
      if (!allowed) {
        return NextResponse.json(
          {
            error: "Upgrade required",
            message:
              "AI Analysis is a Pro feature. Upgrade to unlock AI-powered insights.",
            upgrade: true,
          },
          { status: 403 }
        );
      }
    }

    // Get scan data
    const scanData = await db
      .select()
      .from(scan)
      .where(eq(scan.id, id))
      .limit(1);

    const scanInfo = scanData[0];
    if (!scanInfo) {
      return NextResponse.json({ error: "Scan not found" }, { status: 404 });
    }

    // Check if scan is completed
    if (scanInfo.status !== "completed") {
      return NextResponse.json(
        { error: "Scan must be completed before generating AI analysis" },
        { status: 400 }
      );
    }

    // Check if analysis already exists
    const existingAnalysis = await db
      .select()
      .from(aiAnalysis)
      .where(eq(aiAnalysis.scanId, id))
      .limit(1);

    if (existingAnalysis.length > 0) {
      return NextResponse.json({
        analysis: existingAnalysis[0],
        cached: true,
      });
    }

    // Get check results
    const results = await db
      .select()
      .from(scanResult)
      .where(eq(scanResult.scanId, id));

    // Transform to CheckResult type
    const checkResults: CheckResult[] = results.map((r) => ({
      checkId: r.checkId,
      score: r.score,
      weight: r.weight,
      status: r.status as "pass" | "warning" | "fail",
      details: (r.details as Record<string, unknown>) || {},
      recommendations: (r.recommendations as string[]) || [],
    }));

    // Get metadata
    const metadata = (scanInfo.metadata as {
      title?: string;
      description?: string;
      content?: string;
    }) || {};

    // Generate AI analysis
    const analysis = await generateAiAnalysis(
      scanInfo.url,
      checkResults,
      metadata.content || "",
      {
        title: metadata.title,
        description: metadata.description,
      }
    );

    // Save to database
    const savedAnalysis = await db
      .insert(aiAnalysis)
      .values({
        scanId: id,
        overallInsight: analysis.overallInsight,
        topPriorities: analysis.topPriorities,
        llmsTxtSuggestion: analysis.llmsTxtSuggestion,
        structuredDataSuggestion: analysis.structuredDataSuggestion,
      })
      .returning();

    // Track usage if Autumn is configured
    if (autumn.isConfigured()) {
      await autumn.track(
        session.user.id,
        "ai-analysis",
        1,
        `analysis_${id}` // Idempotency key
      );
    }

    return NextResponse.json({
      analysis: savedAnalysis[0],
      cached: false,
    });
  } catch (error) {
    console.error("AI Analysis error:", error);
    return NextResponse.json(
      { error: "Failed to generate AI analysis" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/scan/[id]/ai-analysis
 *
 * Retrieve existing AI analysis for a scan
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Validate UUID format
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(id)) {
      return NextResponse.json({ error: "Invalid scan ID" }, { status: 400 });
    }

    // Get AI analysis
    const analysis = await db
      .select()
      .from(aiAnalysis)
      .where(eq(aiAnalysis.scanId, id))
      .limit(1);

    if (analysis.length === 0) {
      return NextResponse.json({ analysis: null });
    }

    return NextResponse.json({ analysis: analysis[0] });
  } catch (error) {
    console.error("Get AI analysis error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
