import { JSDOM } from "jsdom";
import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

interface SemanticHtmlDetails {
  hasMain: boolean;
  hasNav: boolean;
  hasHeader: boolean;
  hasFooter: boolean;
  hasArticle: boolean;
  hasSection: boolean;
  hasAside: boolean;
  hasFigure: boolean;
  divCount: number;
  spanCount: number;
  semanticElementCount: number;
  semanticRatio: number;
  issues: string[];
}

const SEMANTIC_ELEMENTS = [
  "main",
  "nav",
  "header",
  "footer",
  "article",
  "section",
  "aside",
  "figure",
  "figcaption",
  "details",
  "summary",
  "mark",
  "time",
  "address",
  "blockquote",
  "cite",
  "code",
  "pre",
] as const;

const STRUCTURAL_ELEMENTS = [
  "main",
  "nav",
  "header",
  "footer",
  "article",
  "section",
  "aside",
] as const;

/**
 * Checks semantic HTML usage for AI-readiness
 *
 * Validates:
 * - Use of semantic HTML5 elements (main, nav, article, section, etc.)
 * - Proper document structure
 * - Ratio of semantic elements vs div/span
 * - Presence of key structural elements
 */
export async function checkSemanticHtml(
  input: CheckInput
): Promise<CheckResult> {
  const dom = new JSDOM(input.html);
  const doc = dom.window.document;

  let score = 100;
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Count structural semantic elements
  const hasMain = doc.querySelectorAll("main").length > 0;
  const hasNav = doc.querySelectorAll("nav").length > 0;
  const hasHeader = doc.querySelectorAll("header").length > 0;
  const hasFooter = doc.querySelectorAll("footer").length > 0;
  const hasArticle = doc.querySelectorAll("article").length > 0;
  const hasSection = doc.querySelectorAll("section").length > 0;
  const hasAside = doc.querySelectorAll("aside").length > 0;
  const hasFigure = doc.querySelectorAll("figure").length > 0;

  // Count all semantic elements
  let semanticElementCount = 0;
  for (const element of SEMANTIC_ELEMENTS) {
    semanticElementCount += doc.querySelectorAll(element).length;
  }

  // Count div and span elements
  const divCount = doc.querySelectorAll("div").length;
  const spanCount = doc.querySelectorAll("span").length;
  const genericCount = divCount + spanCount;

  // Calculate semantic ratio
  const totalElements = semanticElementCount + genericCount;
  const semanticRatio =
    totalElements > 0 ? semanticElementCount / totalElements : 0;

  // Check for main element (most important for AI)
  if (!hasMain) {
    score -= 25;
    recommendations.push(
      "Add a <main> element to identify the primary content of your page"
    );
    issues.push("Missing <main> element");
  }

  // Check for navigation
  if (!hasNav) {
    score -= 10;
    recommendations.push(
      "Use <nav> elements to mark navigation sections for better AI understanding"
    );
    issues.push("Missing <nav> element");
  }

  // Check for header/footer
  if (!hasHeader && !hasFooter) {
    score -= 10;
    recommendations.push(
      "Consider using <header> and <footer> elements for page structure"
    );
    issues.push("Missing header/footer elements");
  }

  // Check for content structure (article or section)
  if (!hasArticle && !hasSection) {
    score -= 15;
    recommendations.push(
      "Use <article> or <section> elements to structure your content semantically"
    );
    issues.push("No article/section elements");
  }

  // Check semantic ratio
  if (genericCount > 0) {
    if (semanticRatio < 0.1) {
      score -= 20;
      recommendations.push(
        "Replace some <div> elements with semantic HTML5 elements like <section>, <article>, or <aside>"
      );
      issues.push("Very low semantic element usage");
    } else if (semanticRatio < 0.2) {
      score -= 10;
      recommendations.push(
        "Consider using more semantic elements instead of generic <div> containers"
      );
      issues.push("Low semantic element ratio");
    }
  }

  // Bonus for using figure elements (good for AI image context)
  if (hasFigure) {
    score = Math.min(100, score + 5);
  }

  // Check for multiple main elements (incorrect usage)
  const mainElements = doc.querySelectorAll("main");
  if (mainElements.length > 1) {
    score -= 10;
    recommendations.push(
      "Use only one <main> element per page. Found " + mainElements.length
    );
    issues.push("Multiple <main> elements");
  }

  // Check for structural elements count (good structure should have several)
  let structuralCount = 0;
  for (const element of STRUCTURAL_ELEMENTS) {
    if (doc.querySelectorAll(element).length > 0) {
      structuralCount++;
    }
  }

  if (structuralCount < 3) {
    score -= 5;
    recommendations.push(
      "Use more structural semantic elements (main, nav, header, footer, article, section, aside)"
    );
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const details: SemanticHtmlDetails = {
    hasMain,
    hasNav,
    hasHeader,
    hasFooter,
    hasArticle,
    hasSection,
    hasAside,
    hasFigure,
    divCount,
    spanCount,
    semanticElementCount,
    semanticRatio: Math.round(semanticRatio * 100) / 100,
    issues,
  };

  return {
    checkId: "semantic-html",
    score,
    weight: CHECK_METADATA["semantic-html"].weight,
    status: getStatusFromScore(score),
    details: details as unknown as Record<string, unknown>,
    recommendations,
  };
}
