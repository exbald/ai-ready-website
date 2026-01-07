import { JSDOM } from "jsdom";
import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

interface MetadataDetails {
  hasTitle: boolean;
  titleLength: number;
  hasDescription: boolean;
  descriptionLength: number;
  hasOgTitle: boolean;
  hasOgDescription: boolean;
  hasOgImage: boolean;
  hasTwitterCard: boolean;
  hasCanonical: boolean;
  hasLanguage: boolean;
  hasAuthor: boolean;
  issues: string[];
}

/**
 * Checks metadata quality for AI-readiness
 *
 * Validates:
 * - Title tag presence and length
 * - Meta description presence and length
 * - Open Graph tags
 * - Twitter Card tags
 * - Canonical URL
 * - Language declaration
 */
export async function checkMetadataQuality(
  input: CheckInput
): Promise<CheckResult> {
  const dom = new JSDOM(input.html);
  const doc = dom.window.document;

  let score = 100;
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Check title tag
  const titleEl = doc.querySelector("title");
  const title = titleEl?.textContent?.trim() || input.metadata.title || "";
  const hasTitle = title.length > 0;
  const titleLength = title.length;

  if (!hasTitle) {
    score -= 25;
    recommendations.push("Add a descriptive title tag to your page");
    issues.push("Missing title tag");
  } else if (titleLength < 30) {
    score -= 10;
    recommendations.push(
      `Title is too short (${titleLength} chars). Aim for 50-60 characters`
    );
    issues.push("Title too short");
  } else if (titleLength > 70) {
    score -= 5;
    recommendations.push(
      `Title is too long (${titleLength} chars). It may be truncated. Aim for 50-60 characters`
    );
    issues.push("Title too long");
  }

  // Check meta description
  const descriptionEl = doc.querySelector('meta[name="description"]');
  const description =
    descriptionEl?.getAttribute("content")?.trim() ||
    input.metadata.description ||
    "";
  const hasDescription = description.length > 0;
  const descriptionLength = description.length;

  if (!hasDescription) {
    score -= 20;
    recommendations.push(
      "Add a meta description to help AI understand your page content"
    );
    issues.push("Missing meta description");
  } else if (descriptionLength < 70) {
    score -= 10;
    recommendations.push(
      `Meta description is too short (${descriptionLength} chars). Aim for 120-160 characters`
    );
    issues.push("Description too short");
  } else if (descriptionLength > 170) {
    score -= 5;
    recommendations.push(
      `Meta description is too long (${descriptionLength} chars). It may be truncated`
    );
    issues.push("Description too long");
  }

  // Check Open Graph tags
  const ogTitle = doc.querySelector('meta[property="og:title"]');
  const ogDescription = doc.querySelector('meta[property="og:description"]');
  const ogImage = doc.querySelector('meta[property="og:image"]');
  const hasOgTitle = !!ogTitle?.getAttribute("content");
  const hasOgDescription = !!ogDescription?.getAttribute("content");
  const hasOgImage = !!ogImage?.getAttribute("content") || !!input.metadata.ogImage;

  if (!hasOgTitle && !hasOgDescription && !hasOgImage) {
    score -= 15;
    recommendations.push(
      "Add Open Graph meta tags for better social sharing and AI context"
    );
    issues.push("Missing Open Graph tags");
  } else {
    if (!hasOgTitle) {
      score -= 5;
      issues.push("Missing og:title");
    }
    if (!hasOgDescription) {
      score -= 5;
      issues.push("Missing og:description");
    }
    if (!hasOgImage) {
      score -= 5;
      issues.push("Missing og:image");
    }
  }

  // Check Twitter Card
  const twitterCard = doc.querySelector('meta[name="twitter:card"]');
  const hasTwitterCard = !!twitterCard?.getAttribute("content");

  if (!hasTwitterCard) {
    score -= 5;
    recommendations.push(
      "Add Twitter Card meta tags for better sharing on Twitter/X"
    );
    issues.push("Missing Twitter Card");
  }

  // Check canonical URL
  const canonical = doc.querySelector('link[rel="canonical"]');
  const hasCanonical = !!canonical?.getAttribute("href");

  if (!hasCanonical) {
    score -= 5;
    recommendations.push("Add a canonical URL to prevent duplicate content issues");
    issues.push("Missing canonical URL");
  }

  // Check language declaration
  const htmlLang = doc.documentElement.getAttribute("lang");
  const hasLanguage = !!htmlLang || !!input.metadata.language;

  if (!hasLanguage) {
    score -= 5;
    recommendations.push(
      "Add a lang attribute to the HTML element for better AI language detection"
    );
    issues.push("Missing language declaration");
  }

  // Check author meta
  const authorMeta = doc.querySelector('meta[name="author"]');
  const hasAuthor = !!authorMeta?.getAttribute("content");

  // Author is nice to have but not critical
  if (!hasAuthor) {
    score -= 2;
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const details: MetadataDetails = {
    hasTitle,
    titleLength,
    hasDescription,
    descriptionLength,
    hasOgTitle,
    hasOgDescription,
    hasOgImage,
    hasTwitterCard,
    hasCanonical,
    hasLanguage,
    hasAuthor,
    issues,
  };

  return {
    checkId: "metadata-quality",
    score,
    weight: CHECK_METADATA["metadata-quality"].weight,
    status: getStatusFromScore(score),
    details: details as unknown as Record<string, unknown>,
    recommendations,
  };
}
