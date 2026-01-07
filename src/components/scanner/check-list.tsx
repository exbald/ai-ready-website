"use client";

import { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Lock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ALL_CHECKS,
  CHECK_METADATA,
  getAvailableChecks,
  type Tier,
} from "@/lib/scanner/tier-config";

interface CheckResult {
  checkId: string;
  score: number;
  weight: number;
  status: string;
  details: Record<string, unknown>;
  recommendations: string[];
}

interface CheckListProps {
  results: CheckResult[];
  userTier: Tier;
  onUpgrade?: () => void;
}

const StatusIcon = ({ status }: { status: string }) => {
  switch (status) {
    case "pass":
      return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    case "warning":
      return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
    case "fail":
      return <XCircle className="h-5 w-5 text-red-500" />;
    default:
      return null;
  }
};

const getStatusBadgeVariant = (
  status: string
): "default" | "secondary" | "destructive" => {
  switch (status) {
    case "pass":
      return "default";
    case "warning":
      return "secondary";
    case "fail":
      return "destructive";
    default:
      return "secondary";
  }
};

interface CheckCardProps {
  result: CheckResult | undefined;
  checkId: string;
  isLocked: boolean;
  requiredTier: string | undefined;
}

function CheckCard({
  result,
  checkId,
  isLocked,
  requiredTier,
}: CheckCardProps) {
  const [expanded, setExpanded] = useState(false);
  const metadata = CHECK_METADATA[checkId as keyof typeof CHECK_METADATA];

  if (!metadata) return null;

  if (isLocked) {
    return (
      <Card className="opacity-60">
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <Lock className="h-5 w-5 text-muted-foreground" />
            <div>
              <CardTitle className="text-base">{metadata.name}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {metadata.description}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="ml-auto">
            {requiredTier === "logged_in" ? "Sign in" : "Pro"} to unlock
          </Badge>
        </CardHeader>
      </Card>
    );
  }

  if (!result) {
    return (
      <Card className="opacity-60">
        <CardHeader className="flex flex-row items-center justify-between py-4">
          <div className="flex items-center gap-3">
            <div className="h-5 w-5 rounded-full bg-muted" />
            <div>
              <CardTitle className="text-base">{metadata.name}</CardTitle>
              <p className="text-sm text-muted-foreground">Coming soon</p>
            </div>
          </div>
        </CardHeader>
      </Card>
    );
  }

  const recommendations = result.recommendations as string[] | undefined;

  return (
    <Card>
      <CardHeader
        className="flex flex-row items-center justify-between py-4 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <StatusIcon status={result.status} />
          <div>
            <CardTitle className="text-base">{metadata.name}</CardTitle>
            <p className="text-sm text-muted-foreground">
              {metadata.description}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={getStatusBadgeVariant(result.status)}>
            {result.score}/100
          </Badge>
          {recommendations && recommendations.length > 0 && (
            <Button variant="ghost" size="icon" className="h-8 w-8">
              {expanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>
      </CardHeader>
      {expanded && recommendations && recommendations.length > 0 && (
        <CardContent className="pt-0 pb-4">
          <div className="border-t pt-4">
            <h4 className="text-sm font-medium mb-2">Recommendations</h4>
            <ul className="space-y-1.5">
              {recommendations.map((rec, i) => (
                <li
                  key={i}
                  className="text-sm text-muted-foreground flex items-start gap-2"
                >
                  <span className="text-primary">•</span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

export function CheckList({ results, userTier, onUpgrade }: CheckListProps) {
  const availableChecks = getAvailableChecks(userTier);
  const resultMap = new Map(results.map((r) => [r.checkId, r]));

  // Determine which tier is needed for each check
  const getRequiredTier = (checkId: string): string | undefined => {
    const freeChecks = getAvailableChecks("free");
    const loggedInChecks = getAvailableChecks("logged_in");

    if (freeChecks.includes(checkId)) return undefined;
    if (loggedInChecks.includes(checkId)) return "logged_in";
    return "paid";
  };

  // Group checks by category
  const passedChecks = results.filter((r) => r.status === "pass");
  const warningChecks = results.filter((r) => r.status === "warning");
  const failedChecks = results.filter((r) => r.status === "fail");
  const lockedChecks = ALL_CHECKS.filter(
    (checkId) => !availableChecks.includes(checkId)
  );

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="flex gap-4 text-sm">
        <span className="flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          {passedChecks.length} passed
        </span>
        <span className="flex items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 text-yellow-500" />
          {warningChecks.length} warnings
        </span>
        <span className="flex items-center gap-1.5">
          <XCircle className="h-4 w-4 text-red-500" />
          {failedChecks.length} failed
        </span>
        {lockedChecks.length > 0 && (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Lock className="h-4 w-4" />
            {lockedChecks.length} locked
          </span>
        )}
      </div>

      {/* All checks */}
      <div className="space-y-3">
        {ALL_CHECKS.map((checkId) => {
          const isLocked = !availableChecks.includes(checkId);
          const result = resultMap.get(checkId);
          const requiredTier = getRequiredTier(checkId);

          return (
            <CheckCard
              key={checkId}
              checkId={checkId}
              result={result}
              isLocked={isLocked}
              requiredTier={requiredTier}
            />
          );
        })}
      </div>

      {/* Upgrade prompt */}
      {lockedChecks.length > 0 && onUpgrade && (
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="py-4 flex items-center justify-between">
            <div>
              <h4 className="font-medium">Unlock all checks</h4>
              <p className="text-sm text-muted-foreground">
                Sign in or upgrade to access {lockedChecks.length} more
                AI-readiness checks
              </p>
            </div>
            <Button onClick={onUpgrade}>Upgrade</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
