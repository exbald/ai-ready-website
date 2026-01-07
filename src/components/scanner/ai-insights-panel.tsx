"use client";

import { useState } from "react";
import {
  Sparkles,
  Target,
  FileText,
  Code,
  Lock,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface PriorityItem {
  priority: string;
  impact: string;
}

interface AiAnalysis {
  id: string;
  scanId: string;
  overallInsight: string | null;
  topPriorities: PriorityItem[] | null;
  llmsTxtSuggestion: string | null;
  structuredDataSuggestion: Record<string, unknown> | null;
  createdAt: string;
}

interface AiInsightsPanelProps {
  scanId: string;
  analysis: AiAnalysis | null;
  userTier: "free" | "logged_in" | "paid";
  onRequestAnalysis?: () => Promise<void>;
}

export function AiInsightsPanel({
  scanId,
  analysis,
  userTier,
  onRequestAnalysis,
}: AiInsightsPanelProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AiAnalysis | null>(
    analysis
  );
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    priorities: true,
    llmsTxt: false,
    structuredData: false,
  });

  const isPaidUser = userTier === "paid";

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const handleGenerateAnalysis = async () => {
    if (onRequestAnalysis) {
      await onRequestAnalysis();
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/scan/${scanId}/ai-analysis`, {
        method: "POST",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || data.error || "Failed to generate analysis");
      }

      const data = await response.json();
      setCurrentAnalysis(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  // Locked state for non-paid users
  if (!isPaidUser) {
    return (
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-muted-foreground" />
            AI-Powered Insights
            <Badge variant="secondary" className="ml-2">
              Pro
            </Badge>
          </CardTitle>
          <CardDescription>
            Get personalized AI analysis and recommendations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Lock className="h-12 w-12 text-muted-foreground mb-4" />
            <h4 className="font-medium mb-2">Upgrade to Pro</h4>
            <p className="text-sm text-muted-foreground mb-4 max-w-sm">
              Unlock AI-powered insights including personalized recommendations,
              generated llms.txt files, and Schema.org structured data.
            </p>
            <Button asChild>
              <a href="/pricing">Upgrade Now</a>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // No analysis yet - show generate button
  if (!currentAnalysis) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            AI-Powered Insights
          </CardTitle>
          <CardDescription>
            Generate personalized AI analysis for this scan
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            {error ? (
              <div className="flex items-center gap-2 text-destructive mb-4">
                <AlertCircle className="h-5 w-5" />
                <p className="text-sm">{error}</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground mb-4 max-w-sm">
                Our AI will analyze your scan results and provide actionable
                recommendations, suggested llms.txt content, and Schema.org
                structured data.
              </p>
            )}
            <Button onClick={handleGenerateAnalysis} disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate AI Analysis
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Analysis exists - show results
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          AI-Powered Insights
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Overall Insight */}
        {currentAnalysis.overallInsight && (
          <div className="bg-muted/50 rounded-lg p-4">
            <p className="text-sm">{currentAnalysis.overallInsight}</p>
          </div>
        )}

        {/* Top Priorities */}
        {currentAnalysis.topPriorities &&
          currentAnalysis.topPriorities.length > 0 && (
            <div>
              <button
                onClick={() => toggleSection("priorities")}
                className="flex items-center justify-between w-full py-2 text-left"
              >
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4" />
                  <span className="font-medium">Top Priorities</span>
                  <Badge variant="outline" className="ml-1">
                    {currentAnalysis.topPriorities.length}
                  </Badge>
                </div>
                {expandedSections.priorities ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              {expandedSections.priorities && (
                <div className="mt-3 space-y-3">
                  {currentAnalysis.topPriorities.map((item, index) => (
                    <div
                      key={index}
                      className="flex gap-3 p-3 bg-muted/30 rounded-lg"
                    >
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-medium">
                        {index + 1}
                      </span>
                      <div>
                        <p className="font-medium text-sm">{item.priority}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {item.impact}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        {/* LLMs.txt Suggestion */}
        {currentAnalysis.llmsTxtSuggestion && (
          <div>
            <button
              onClick={() => toggleSection("llmsTxt")}
              className="flex items-center justify-between w-full py-2 text-left"
            >
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                <span className="font-medium">Suggested llms.txt</span>
              </div>
              {expandedSections.llmsTxt ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {expandedSections.llmsTxt && (
              <div className="mt-3">
                <pre className="text-xs bg-muted p-4 rounded-lg overflow-x-auto max-h-64 overflow-y-auto">
                  {currentAnalysis.llmsTxtSuggestion}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Structured Data Suggestion */}
        {currentAnalysis.structuredDataSuggestion && (
          <div>
            <button
              onClick={() => toggleSection("structuredData")}
              className="flex items-center justify-between w-full py-2 text-left"
            >
              <div className="flex items-center gap-2">
                <Code className="h-4 w-4" />
                <span className="font-medium">Suggested Schema.org Data</span>
              </div>
              {expandedSections.structuredData ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            {expandedSections.structuredData && (
              <div className="mt-3">
                <pre className="text-xs bg-muted p-4 rounded-lg overflow-x-auto max-h-64 overflow-y-auto">
                  {JSON.stringify(
                    currentAnalysis.structuredDataSuggestion,
                    null,
                    2
                  )}
                </pre>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
