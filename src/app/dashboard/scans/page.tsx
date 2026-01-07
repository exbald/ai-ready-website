import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import {
  ArrowLeft,
  ExternalLink,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from "lucide-react";
import { ScoreGauge } from "@/components/scanner/score-gauge";
import { UpgradePrompt } from "@/components/scanner/upgrade-prompt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { scan } from "@/lib/schema";

function getScoreStatus(
  score: number | null
): "pass" | "warning" | "fail" | null {
  if (score === null) return null;
  if (score >= 70) return "pass";
  if (score >= 40) return "warning";
  return "fail";
}

function StatusIcon({ status }: { status: "pass" | "warning" | "fail" }) {
  switch (status) {
    case "pass":
      return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    case "warning":
      return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
    case "fail":
      return <XCircle className="h-5 w-5 text-red-500" />;
  }
}

export default async function ScanHistoryPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/login?callbackUrl=/dashboard/scans");
  }

  // Fetch user's scans, ordered by most recent
  const scans = await db
    .select()
    .from(scan)
    .where(eq(scan.userId, session.user.id))
    .orderBy(desc(scan.createdAt))
    .limit(50);

  // Calculate stats
  const completedScans = scans.filter((s) => s.status === "completed");
  const avgScore =
    completedScans.length > 0
      ? Math.round(
          completedScans.reduce((sum, s) => sum + (s.overallScore ?? 0), 0) /
            completedScans.length
        )
      : null;

  return (
    <main className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
          <h1 className="text-2xl font-bold">Scan History</h1>
        </div>
        <Button asChild>
          <Link href="/">New Scan</Link>
        </Button>
      </div>

      {/* Stats summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">{scans.length}</p>
              <p className="text-sm text-muted-foreground">Total Scans</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">{completedScans.length}</p>
              <p className="text-sm text-muted-foreground">Completed</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-3xl font-bold">
                {avgScore !== null ? avgScore : "—"}
              </p>
              <p className="text-sm text-muted-foreground">Average Score</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Scan list */}
      {scans.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">
              You haven&apos;t run any scans yet.
            </p>
            <Button asChild>
              <Link href="/">Scan Your First Site</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {scans.map((scanItem) => {
            const metadata = (scanItem.metadata as {
              title?: string;
              description?: string;
            }) || {};
            const status = getScoreStatus(scanItem.overallScore);
            const createdAt = new Date(scanItem.createdAt);

            return (
              <Card
                key={scanItem.id}
                className="hover:border-primary/50 transition-colors"
              >
                <Link href={`/scan/${scanItem.id}`} className="block">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base font-medium flex items-center gap-2">
                        {status && <StatusIcon status={status} />}
                        <span className="truncate max-w-md">
                          {metadata.title ||
                            new URL(scanItem.url).hostname ||
                            scanItem.url}
                        </span>
                      </CardTitle>
                      <div className="flex items-center gap-3">
                        {scanItem.status === "completed" &&
                        scanItem.overallScore !== null ? (
                          <ScoreGauge score={scanItem.overallScore} size="sm" />
                        ) : (
                          <Badge
                            variant={
                              scanItem.status === "failed"
                                ? "destructive"
                                : "secondary"
                            }
                          >
                            {scanItem.status === "pending"
                              ? "Pending"
                              : scanItem.status === "processing"
                                ? "Processing..."
                                : "Failed"}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <a
                        href={scanItem.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-primary flex items-center gap-1 truncate max-w-xs"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {scanItem.url}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                      <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {createdAt.toLocaleDateString()}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {scanItem.tier === "free"
                            ? "Free"
                            : scanItem.tier === "logged_in"
                              ? "Standard"
                              : "Pro"}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Link>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upgrade prompt for logged-in users */}
      {scans.length > 0 && (
        <div className="mt-8">
          <UpgradePrompt currentTier="logged_in" variant="banner" />
        </div>
      )}
    </main>
  );
}
