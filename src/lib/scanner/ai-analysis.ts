/**
 * AI Analysis Service
 *
 * Uses OpenRouter to generate AI-powered insights about website AI-readiness.
 * Paid tier only feature.
 */

import { openrouter } from "@openrouter/ai-sdk-provider";
import { generateObject } from "ai";
import { z } from "zod";
import type { CheckResult } from "./checks/types";

/**
 * Schema for AI analysis response
 */
const analysisSchema = z.object({
  overallInsight: z
    .string()
    .describe(
      "A concise overall assessment of the website's AI-readiness (2-3 sentences)"
    ),
  topPriorities: z
    .array(
      z.object({
        priority: z.string().describe("The improvement to make"),
        impact: z
          .string()
          .describe("The expected impact of this improvement on AI crawlers"),
      })
    )
    .max(5)
    .describe("Top 5 prioritized improvements"),
  llmsTxtSuggestion: z
    .string()
    .describe(
      "Suggested content for an llms.txt file tailored to this website"
    ),
  structuredDataSuggestion: z
    .object({
      "@context": z.literal("https://schema.org"),
      "@type": z.string(),
    })
    .passthrough()
    .describe("Recommended Schema.org structured data JSON-LD"),
});

export type AiAnalysisResult = z.infer<typeof analysisSchema>;

/**
 * Generate AI-powered analysis of a website's AI-readiness
 *
 * @param url - The URL that was scanned
 * @param results - The check results from the scan
 * @param pageContent - The markdown content of the page
 * @param metadata - Page metadata (title, description, etc.)
 * @returns AI-generated analysis with insights and suggestions
 */
export async function generateAiAnalysis(
  url: string,
  results: CheckResult[],
  pageContent: string,
  metadata: {
    title?: string | undefined;
    description?: string | undefined;
  }
): Promise<AiAnalysisResult> {
  const model = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";

  // Build a summary of scan results
  const resultsSummary = results
    .map((r) => {
      const status = r.status === "pass" ? "✓" : r.status === "warning" ? "⚠" : "✗";
      const recs =
        r.recommendations.length > 0
          ? `\n    Recommendations: ${r.recommendations.join("; ")}`
          : "";
      return `  ${status} ${r.checkId}: ${r.score}/100 (${r.status})${recs}`;
    })
    .join("\n");

  // Truncate page content to avoid token limits
  const truncatedContent = pageContent.slice(0, 3000);

  const prompt = `You are an AI-readiness consultant analyzing a website's optimization for AI crawlers and assistants.

## Website Information
URL: ${url}
Title: ${metadata.title || "Not available"}
Description: ${metadata.description || "Not available"}

## Scan Results
${resultsSummary}

## Page Content Preview
${truncatedContent}

## Your Task
Analyze this website and provide:

1. **Overall Insight**: A concise 2-3 sentence assessment of how well this site is optimized for AI crawlers (like GPTBot, Anthropic-AI, ClaudeBot) and AI assistants. Be specific about strengths and main weaknesses.

2. **Top Priorities**: Up to 5 specific, actionable improvements ranked by impact. Focus on changes that will help AI systems understand and accurately represent this content.

3. **LLMs.txt Suggestion**: Generate a complete llms.txt file content following the llms.txt specification (https://llmstxt.org). Include:
   - Title and brief description
   - What AI assistants should know about this site
   - Allowed/preferred uses
   - Contact information placeholder
   - Sitemap reference if applicable

4. **Structured Data Suggestion**: Provide a Schema.org JSON-LD object appropriate for this type of website. Choose the most relevant @type (WebSite, Organization, Article, Product, etc.) and include all relevant properties based on the page content.

Be practical and specific. Focus on changes that will meaningfully improve how AI systems crawl, understand, and represent this content.`;

  const { object } = await generateObject({
    model: openrouter(model),
    schema: analysisSchema,
    prompt,
  });

  return object;
}

/**
 * Priority item from AI analysis
 */
export interface PriorityItem {
  priority: string;
  impact: string;
}
