import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import {
  ExternalLink,
  Calendar,
  Clock,
  ArrowLeft,
  Share2,
  RotateCcw,
} from "lucide-react";
import { AiInsightsPanel } from "@/components/scanner/ai-insights-panel";
import { CheckList } from "@/components/scanner/check-list";
import { FilePreview } from "@/components/scanner/file-preview";
import { ScanProgress } from "@/components/scanner/scan-progress";
import { ScoreGauge } from "@/components/scanner/score-gauge";
import { UrlInput } from "@/components/scanner/url-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { getTopRecommendations } from "@/lib/scanner/score-calculator";
import type { Tier } from "@/lib/scanner/tier-config";
import { scan, scanResult, aiAnalysis, generatedFile } from "@/lib/schema";

interface CheckResultType {
  checkId: string;
  score: number;
  weight: number;
  status: "pass" | "warning" | "fail";
  details: Record<string, unknown>;
  recommendations: string[];
}

export default async function ScanResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // Validate UUID format
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    notFound();
  }

  // Get scan data
  const scanData = await db
    .select()
    .from(scan)
    .where(eq(scan.id, id))
    .limit(1);

  const scanInfo = scanData[0];
  if (!scanInfo) {
    notFound();
  }

  // If scan is still processing, show progress
  if (scanInfo.status === "pending" || scanInfo.status === "processing") {
    return (
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to scanner
        </Link>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ExternalLink className="h-5 w-5" />
              <a
                href={scanInfo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                {scanInfo.url}
              </a>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScanProgress scanId={id} initialStatus={scanInfo.status} />
          </CardContent>
        </Card>
      </main>
    );
  }

  // If scan failed, show error
  if (scanInfo.status === "failed") {
    const errorMessage =
      (scanInfo.metadata as { error?: string })?.error ||
      "The scan failed. Please try again.";

    return (
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to scanner
        </Link>

        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              Scan Failed
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground">{errorMessage}</p>
            <div className="pt-4">
              <h4 className="font-medium mb-3">Try scanning again:</h4>
              <UrlInput />
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }

  // Get check results
  const results = await db
    .select()
    .from(scanResult)
    .where(eq(scanResult.scanId, id));

  // Get AI analysis if available
  const analysisData = await db
    .select()
    .from(aiAnalysis)
    .where(eq(aiAnalysis.scanId, id))
    .limit(1);

  const analysis = analysisData[0] || null;

  // Get generated files
  const generatedFiles = await db
    .select()
    .from(generatedFile)
    .where(eq(generatedFile.scanId, id));

  // Transform results to match component interface
  const formattedResults: CheckResultType[] = results.map((r) => ({
    checkId: r.checkId,
    score: r.score,
    weight: r.weight,
    status: r.status as "pass" | "warning" | "fail",
    details: (r.details as Record<string, unknown>) || {},
    recommendations: (r.recommendations as string[]) || [],
  }));

  // Get top recommendations
  const topRecommendations = getTopRecommendations(formattedResults, 5);

  // Format date
  const createdAt = new Date(scanInfo.createdAt);
  const completedAt = scanInfo.completedAt
    ? new Date(scanInfo.completedAt)
    : null;
  const scanDuration =
    completedAt && createdAt
      ? Math.round((completedAt.getTime() - createdAt.getTime()) / 1000)
      : null;

  // Get metadata
  const metadata = (scanInfo.metadata as {
    title?: string;
    description?: string;
  }) || {};

  return (
    <main className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Scan another site
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/scan/${id}`}>
              <RotateCcw className="h-4 w-4 mr-1.5" />
              Rescan
            </Link>
          </Button>
          <Button variant="outline" size="sm">
            <Share2 className="h-4 w-4 mr-1.5" />
            Share
          </Button>
        </div>
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column - Score and site info */}
        <div className="lg:col-span-1 space-y-6">
          {/* Score card */}
          <Card>
            <CardContent className="pt-6 flex flex-col items-center">
              <ScoreGauge score={scanInfo.overallScore ?? 0} size="lg" />
              <div className="mt-4 text-center">
                <h2 className="font-semibold text-lg">AI-Readiness Score</h2>
                <p className="text-sm text-muted-foreground">
                  Based on {formattedResults.length} checks
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Site info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Scanned Site</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <a
                  href={scanInfo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline flex items-center gap-1.5 break-all"
                >
                  {scanInfo.url}
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
              {metadata.title && (
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Title</p>
                  <p className="text-sm">{metadata.title}</p>
                </div>
              )}
              <div className="flex items-center gap-4 text-sm text-muted-foreground pt-2 border-t">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {createdAt.toLocaleDateString()}
                </span>
                {scanDuration !== null && (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {scanDuration}s
                  </span>
                )}
              </div>
              <Badge variant="outline" className="text-xs">
                {scanInfo.tier === "free"
                  ? "Free"
                  : scanInfo.tier === "logged_in"
                    ? "Signed In"
                    : "Pro"}{" "}
                scan
              </Badge>
            </CardContent>
          </Card>

          {/* Top recommendations */}
          {topRecommendations.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Top Priorities</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {topRecommendations.map((rec, i) => (
                    <li
                      key={i}
                      className="text-sm flex items-start gap-2 text-muted-foreground"
                    >
                      <span className="font-medium text-primary">{i + 1}.</span>
                      {rec}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column - Check results */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Check Results</CardTitle>
            </CardHeader>
            <CardContent>
              <CheckList
                results={formattedResults}
                userTier={scanInfo.tier as Tier}
              />
            </CardContent>
          </Card>

          {/* AI Insights Panel */}
          <AiInsightsPanel
            scanId={id}
            analysis={
              analysis
                ? {
                    id: analysis.id,
                    scanId: analysis.scanId,
                    overallInsight: analysis.overallInsight,
                    topPriorities: analysis.topPriorities as
                      | { priority: string; impact: string }[]
                      | null,
                    llmsTxtSuggestion: analysis.llmsTxtSuggestion,
                    structuredDataSuggestion:
                      analysis.structuredDataSuggestion as Record<
                        string,
                        unknown
                      > | null,
                    createdAt: analysis.createdAt.toISOString(),
                  }
                : null
            }
            userTier={scanInfo.tier as Tier}
          />

          {/* File Preview/Download */}
          <FilePreview
            scanId={id}
            files={generatedFiles.map((f) => ({
              id: f.id,
              scanId: f.scanId,
              userId: f.userId,
              fileType: f.fileType,
              content: f.content,
              createdAt: f.createdAt.toISOString(),
            }))}
            userTier={scanInfo.tier as Tier}
          />
        </div>
      </div>

      {/* Scan another site */}
      <Card className="mt-8">
        <CardContent className="py-6">
          <h3 className="font-semibold mb-4 text-center">Scan another site</h3>
          <UrlInput className="max-w-2xl mx-auto" />
        </CardContent>
      </Card>
    </main>
  );
}
