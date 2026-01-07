import { headers } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { scanAnalytics } from "@/lib/analytics";
import { auth } from "@/lib/auth";
import { autumn } from "@/lib/autumn";
import { db } from "@/lib/db";
import { rateLimitScan } from "@/lib/rate-limit";
import { getCachedScan, formatCacheInfo } from "@/lib/scanner/cache";
import { runChecks } from "@/lib/scanner/checks";
import { scrapeUrl, normalizeUrl } from "@/lib/scanner/firecrawl";
import { calculateOverallScore } from "@/lib/scanner/score-calculator";
import { getTierWithAutumn } from "@/lib/scanner/tier-config";
import { scan, scanResult } from "@/lib/schema";

export async function POST(req: NextRequest) {
  try {
    // Get client IP for rate limiting
    const headersList = await headers();
    const ip =
      headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headersList.get("x-real-ip") ||
      "anonymous";

    // Get session first for rate limit identification
    const session = await auth.api.getSession({ headers: headersList });

    // Apply rate limiting
    const rateLimitId = session?.user?.id || ip;
    const rateLimitResult = await rateLimitScan(rateLimitId, !!session?.user);

    if (!rateLimitResult.success) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded",
          message: "Too many requests. Please try again later.",
          retryAfter: Math.ceil((rateLimitResult.reset - Date.now()) / 1000),
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.ceil((rateLimitResult.reset - Date.now()) / 1000)
            ),
            "X-RateLimit-Limit": String(rateLimitResult.limit),
            "X-RateLimit-Remaining": String(rateLimitResult.remaining),
            "X-RateLimit-Reset": String(rateLimitResult.reset),
          },
        }
      );
    }

    const { url } = await req.json();

    // Validate URL
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Invalid protocol");
      }

      // SSRF protection: Block internal/private IP addresses and localhost
      const hostname = parsedUrl.hostname.toLowerCase();
      const blockedPatterns = [
        /^localhost$/i,
        /^127\.\d+\.\d+\.\d+$/,
        /^10\.\d+\.\d+\.\d+$/,
        /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/,
        /^192\.168\.\d+\.\d+$/,
        /^169\.254\.\d+\.\d+$/,
        /^0\.0\.0\.0$/,
        /^\[::1?\]$/,
        /^::1?$/,
        /\.local$/i,
        /\.internal$/i,
        /\.localhost$/i,
      ];

      if (blockedPatterns.some((pattern) => pattern.test(hostname))) {
        return NextResponse.json(
          { error: "Invalid URL: internal addresses are not allowed" },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
    }

    const tier = await getTierWithAutumn(session);
    const normalizedUrlStr = normalizeUrl(parsedUrl.href);

    // Check for cached scan (unless force refresh is requested)
    const forceRefresh = req.headers.get("X-Force-Refresh") === "true";
    if (!forceRefresh) {
      const cached = await getCachedScan(normalizedUrlStr, tier);
      if (cached) {
        const cacheInfo = formatCacheInfo(
          cached.scan.completedAt || cached.scan.createdAt,
          tier
        );
        // Track cached scan
        scanAnalytics.cached(
          parsedUrl.href,
          tier,
          cached.scan.id,
          session?.user?.id
        );
        return NextResponse.json({
          scanId: cached.scan.id,
          status: "completed",
          overallScore: cached.scan.overallScore,
          ...cacheInfo,
        });
      }
    }

    // Track scan started
    scanAnalytics.started(parsedUrl.href, tier, session?.user?.id);

    // Check usage limits via Autumn
    if (session?.user?.id && autumn.isConfigured()) {
      const { allowed, balance } = await autumn.check(session.user.id, "scans");
      if (!allowed) {
        return NextResponse.json(
          {
            error: "Scan limit reached",
            message: "You've reached your monthly scan limit. Upgrade to get more scans.",
            balance: balance?.current_balance ?? 0,
            upgrade: true,
          },
          { status: 429 }
        );
      }
    }

    // Track scan start time for duration calculation
    const scanStartTime = Date.now();

    // Create scan record
    const insertResult = await db
      .insert(scan)
      .values({
        url: parsedUrl.href,
        normalizedUrl: normalizedUrlStr,
        userId: session?.user?.id ?? null,
        tier,
        status: "processing",
      })
      .returning();

    const newScan = insertResult[0];
    if (!newScan) {
      return NextResponse.json(
        { error: "Failed to create scan" },
        { status: 500 }
      );
    }

    // Scrape and analyze
    try {
      const scrapeResult = await scrapeUrl(parsedUrl.href);

      if (!scrapeResult.success) {
        await db
          .update(scan)
          .set({
            status: "failed",
            metadata: { error: scrapeResult.error || "Failed to scrape URL" },
          })
          .where(eq(scan.id, newScan.id));

        return NextResponse.json(
          { scanId: newScan.id, status: "failed", error: scrapeResult.error },
          { status: 200 }
        );
      }

      const checkResults = await runChecks(
        {
          url: parsedUrl.href,
          html: scrapeResult.html,
          markdown: scrapeResult.markdown,
          metadata: scrapeResult.metadata,
        },
        tier
      );

      // Save results
      if (checkResults.length > 0) {
        await db.insert(scanResult).values(
          checkResults.map((r) => ({
            scanId: newScan.id,
            checkId: r.checkId,
            score: r.score,
            weight: r.weight,
            status: r.status,
            details: r.details,
            recommendations: r.recommendations,
          }))
        );
      }

      // Calculate overall score
      const overallScore = calculateOverallScore(checkResults, parsedUrl.href);

      // Update scan with overall score and metadata
      await db
        .update(scan)
        .set({
          status: "completed",
          overallScore,
          completedAt: new Date(),
          metadata: {
            title: scrapeResult.metadata.title,
            description: scrapeResult.metadata.description,
            ogImage: scrapeResult.metadata.ogImage,
            language: scrapeResult.metadata.language,
          },
        })
        .where(eq(scan.id, newScan.id));

      // Track usage after successful scan
      if (session?.user?.id && autumn.isConfigured()) {
        await autumn.track(
          session.user.id,
          "scans",
          1,
          `scan_${newScan.id}` // Use scan ID as idempotency key
        );
      }

      // Track scan completion
      const scanEndTime = Date.now();
      const scanDuration = Math.round((scanEndTime - scanStartTime) / 1000);
      scanAnalytics.completed(
        parsedUrl.href,
        tier,
        overallScore,
        scanDuration,
        session?.user?.id
      );

      return NextResponse.json({
        scanId: newScan.id,
        status: "completed",
        overallScore,
      });
    } catch (error) {
      console.error("Scan processing error:", error);

      // Track scan failure
      scanAnalytics.failed(
        parsedUrl.href,
        tier,
        error instanceof Error ? error.message : "Unknown error",
        session?.user?.id
      );

      await db
        .update(scan)
        .set({
          status: "failed",
          metadata: {
            error:
              error instanceof Error ? error.message : "Unknown error occurred",
          },
        })
        .where(eq(scan.id, newScan.id));

      return NextResponse.json(
        {
          scanId: newScan.id,
          status: "failed",
          error: "Failed to process scan",
        },
        { status: 200 }
      );
    }
  } catch (error) {
    console.error("Scan API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
