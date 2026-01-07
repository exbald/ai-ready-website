/**
 * File Generation API Endpoint
 *
 * POST /api/scan/[id]/generate
 *
 * Generates downloadable files (llms.txt, structured-data) based on scan results.
 * Requires authentication and paid tier.
 */

import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { autumn } from "@/lib/autumn";
import { db } from "@/lib/db";
import { rateLimitGenerate } from "@/lib/rate-limit";
import type { CheckResult } from "@/lib/scanner/checks/types";
import { generateLlmsTxt } from "@/lib/scanner/file-generators/llms-txt";
import {
  generateStructuredData,
  formatAsScriptTag,
} from "@/lib/scanner/file-generators/structured-data";
import { scan, scanResult, aiAnalysis, generatedFile } from "@/lib/schema";

type FileType = "llms-txt" | "structured-data";

interface GenerateRequest {
  fileType: FileType;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await req.json()) as GenerateRequest;
    const { fileType } = body;

    // Validate file type
    if (!["llms-txt", "structured-data"].includes(fileType)) {
      return NextResponse.json(
        { error: "Invalid file type. Must be 'llms-txt' or 'structured-data'" },
        { status: 400 }
      );
    }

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
    const rateLimitResult = await rateLimitGenerate(session.user.id);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded",
          message: "Too many file generation requests. Please try again later.",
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

    // Check paid tier via Autumn (file-generation feature)
    if (autumn.isConfigured()) {
      const { allowed } = await autumn.check(
        session.user.id,
        "file-generation"
      );
      if (!allowed) {
        return NextResponse.json(
          {
            error: "Upgrade required",
            message:
              "File generation is a Pro feature. Upgrade to generate optimized files.",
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
        { error: "Scan must be completed before generating files" },
        { status: 400 }
      );
    }

    // Check if file was already generated
    const existingFile = await db
      .select()
      .from(generatedFile)
      .where(
        and(eq(generatedFile.scanId, id), eq(generatedFile.fileType, fileType))
      )
      .limit(1);

    if (existingFile.length > 0) {
      return NextResponse.json({
        file: existingFile[0],
        cached: true,
      });
    }

    // Get check results
    const results = await db
      .select()
      .from(scanResult)
      .where(eq(scanResult.scanId, id));

    const checkResults: CheckResult[] = results.map((r) => ({
      checkId: r.checkId,
      score: r.score,
      weight: r.weight,
      status: r.status as "pass" | "warning" | "fail",
      details: (r.details as Record<string, unknown>) || {},
      recommendations: (r.recommendations as string[]) || [],
    }));

    // Get AI analysis if available (for AI-suggested content)
    const analysisData = await db
      .select()
      .from(aiAnalysis)
      .where(eq(aiAnalysis.scanId, id))
      .limit(1);

    const analysis = analysisData[0];

    // Get metadata
    const metadata = (scanInfo.metadata as {
      title?: string;
      description?: string;
    }) || {};

    let content: string;

    if (fileType === "llms-txt") {
      content = generateLlmsTxt({
        url: scanInfo.url,
        title: metadata.title || "",
        description: metadata.description || "",
        results: checkResults,
        aiSuggestion: analysis?.llmsTxtSuggestion || undefined,
      });
    } else {
      const structuredData = generateStructuredData({
        url: scanInfo.url,
        title: metadata.title || "",
        description: metadata.description || "",
        aiSuggestion: (analysis?.structuredDataSuggestion as Record<
          string,
          unknown
        >) || undefined,
      });
      content = formatAsScriptTag(structuredData);
    }

    // Save generated file
    const savedFile = await db
      .insert(generatedFile)
      .values({
        scanId: id,
        userId: session.user.id,
        fileType,
        content,
      })
      .returning();

    // Track usage if Autumn is configured
    if (autumn.isConfigured()) {
      await autumn.track(
        session.user.id,
        "file-generation",
        1,
        `${fileType}_${id}` // Idempotency key
      );
    }

    return NextResponse.json({
      file: savedFile[0],
      cached: false,
    });
  } catch (error) {
    console.error("File generation error:", error);
    return NextResponse.json(
      { error: "Failed to generate file" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/scan/[id]/generate
 *
 * Retrieve all generated files for a scan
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

    // Get all generated files for this scan
    const files = await db
      .select()
      .from(generatedFile)
      .where(eq(generatedFile.scanId, id));

    return NextResponse.json({ files });
  } catch (error) {
    console.error("Get generated files error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
