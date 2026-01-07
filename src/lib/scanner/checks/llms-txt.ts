/**
 * LLMs.txt Check
 *
 * Checks for the presence and quality of an llms.txt file.
 * @see https://llmstxt.org
 */

import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

// Required sections in a good llms.txt file
const RECOMMENDED_SECTIONS = [
  { pattern: /^#\s+.+/m, name: "Title heading", weight: 15 },
  { pattern: /^>\s+.+/m, name: "Description blockquote", weight: 10 },
  { pattern: /##\s*(about|overview)/im, name: "About section", weight: 10 },
  {
    pattern: /##\s*(allowed|usage|permitted)/im,
    name: "Usage guidelines",
    weight: 15,
  },
  {
    pattern: /##\s*(contact|support)/im,
    name: "Contact information",
    weight: 5,
  },
  { pattern: /sitemap/i, name: "Sitemap reference", weight: 5 },
] as const;

interface LlmsTxtDetails {
  exists: boolean;
  url: string;
  contentLength: number;
  hasTitle: boolean;
  hasDescription: boolean;
  sections: string[];
  missingSections: string[];
  rawContent?: string;
  fetchError?: string;
  issues: string[];
}

/**
 * Parses llms.txt content and extracts sections
 */
function parseLlmsTxt(content: string): {
  hasTitle: boolean;
  hasDescription: boolean;
  sections: string[];
} {
  const lines = content.split("\n");
  const sections: string[] = [];

  let hasTitle = false;
  let hasDescription = false;

  for (const line of lines) {
    const trimmed = line.trim();

    // Check for title (# heading at start)
    if (trimmed.match(/^#\s+[^#]/)) {
      hasTitle = true;
    }

    // Check for description blockquote
    if (trimmed.startsWith(">")) {
      hasDescription = true;
    }

    // Check for section headings (## headings)
    const sectionMatch = trimmed.match(/^##\s+(.+)/);
    if (sectionMatch?.[1]) {
      sections.push(sectionMatch[1].toLowerCase());
    }
  }

  return { hasTitle, hasDescription, sections };
}

/**
 * Checks for llms.txt file presence and quality
 *
 * Validates:
 * - llms.txt file exists at root
 * - Contains proper structure (title, description)
 * - Has recommended sections
 * - Is properly formatted
 */
export async function checkLlmsTxt(input: CheckInput): Promise<CheckResult> {
  let score = 100;
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Build llms.txt URL
  let llmsTxtUrl: string;
  try {
    const url = new URL(input.url);
    llmsTxtUrl = `${url.protocol}//${url.host}/llms.txt`;
  } catch {
    return {
      checkId: "llms-txt",
      score: 0,
      weight: CHECK_METADATA["llms-txt"].weight,
      status: "fail",
      details: {
        exists: false,
        url: "",
        contentLength: 0,
        hasTitle: false,
        hasDescription: false,
        sections: [],
        missingSections: RECOMMENDED_SECTIONS.map((s) => s.name),
        issues: ["Invalid URL provided"],
        fetchError: "Invalid URL",
      } satisfies LlmsTxtDetails,
      recommendations: ["Provide a valid URL to check llms.txt"],
    };
  }

  // Fetch llms.txt
  let llmsContent: string | null = null;
  let fetchError: string | undefined;

  try {
    const response = await fetch(llmsTxtUrl, {
      headers: {
        "User-Agent": "AI-Readiness-Scanner/1.0",
      },
      signal: AbortSignal.timeout(5000),
    });

    if (response.ok) {
      llmsContent = await response.text();
    } else if (response.status === 404) {
      llmsContent = null;
    } else {
      fetchError = `HTTP ${response.status}`;
    }
  } catch (error) {
    fetchError =
      error instanceof Error ? error.message : "Failed to fetch llms.txt";
  }

  // No llms.txt found - this is the main deduction
  if (llmsContent === null && !fetchError) {
    score = 20; // Low score for missing llms.txt
    recommendations.push(
      "Create an llms.txt file to guide AI assistants on how to use your content"
    );
    recommendations.push(
      "Visit llmstxt.org for the specification and examples"
    );
    issues.push("llms.txt file not found");

    return {
      checkId: "llms-txt",
      score,
      weight: CHECK_METADATA["llms-txt"].weight,
      status: getStatusFromScore(score),
      details: {
        exists: false,
        url: llmsTxtUrl,
        contentLength: 0,
        hasTitle: false,
        hasDescription: false,
        sections: [],
        missingSections: RECOMMENDED_SECTIONS.map((s) => s.name),
        issues,
      } satisfies LlmsTxtDetails,
      recommendations,
    };
  }

  // Fetch error
  if (fetchError) {
    score -= 30;
    issues.push(`Error fetching llms.txt: ${fetchError}`);

    return {
      checkId: "llms-txt",
      score,
      weight: CHECK_METADATA["llms-txt"].weight,
      status: getStatusFromScore(score),
      details: {
        exists: false,
        url: llmsTxtUrl,
        contentLength: 0,
        hasTitle: false,
        hasDescription: false,
        sections: [],
        missingSections: RECOMMENDED_SECTIONS.map((s) => s.name),
        issues,
        fetchError,
      } satisfies LlmsTxtDetails,
      recommendations: ["Ensure llms.txt is accessible"],
    };
  }

  // Parse llms.txt
  const { hasTitle, hasDescription, sections } = parseLlmsTxt(llmsContent!);

  // Check for recommended sections
  const missingSections: string[] = [];
  let sectionScore = 0;

  for (const section of RECOMMENDED_SECTIONS) {
    if (section.pattern.test(llmsContent!)) {
      sectionScore += section.weight;
    } else {
      missingSections.push(section.name);
    }
  }

  // Calculate score based on sections found
  // Base 40 for having the file, plus up to 60 for sections
  score = 40 + sectionScore;

  // Add recommendations for missing sections
  if (!hasTitle) {
    recommendations.push(
      'Add a title heading (e.g., "# Your Site Name") to your llms.txt'
    );
  }
  if (!hasDescription) {
    recommendations.push(
      "Add a description blockquote (> Your description) after the title"
    );
  }
  if (missingSections.includes("Usage guidelines")) {
    recommendations.push(
      "Add usage guidelines to clarify how AI assistants should use your content"
    );
  }
  if (missingSections.includes("Contact information")) {
    recommendations.push(
      "Include contact information for AI-related inquiries"
    );
  }

  // Check content length (too short might be incomplete)
  const contentLength = llmsContent!.length;
  if (contentLength < 100) {
    score -= 15;
    recommendations.push(
      "Your llms.txt is very brief. Consider adding more detail about your content and usage guidelines"
    );
    issues.push("llms.txt content is minimal");
  }

  // Check for markdown formatting issues
  if (!/^#\s+/m.test(llmsContent!)) {
    issues.push("Missing proper heading format");
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const details: LlmsTxtDetails = {
    exists: true,
    url: llmsTxtUrl,
    contentLength,
    hasTitle,
    hasDescription,
    sections,
    missingSections,
    rawContent: llmsContent!.slice(0, 2000), // Limit stored content
    issues,
  };

  return {
    checkId: "llms-txt",
    score,
    weight: CHECK_METADATA["llms-txt"].weight,
    status: getStatusFromScore(score),
    details: details as unknown as Record<string, unknown>,
    recommendations,
  };
}
