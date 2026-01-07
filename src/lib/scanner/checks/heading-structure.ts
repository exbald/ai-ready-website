import { JSDOM } from "jsdom";
import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

/**
 * Checks heading structure for AI-readiness
 *
 * Validates:
 * - Single H1 per page
 * - Proper heading hierarchy (no skipped levels)
 * - Descriptive heading text
 * - Reasonable heading count
 */
export async function checkHeadingStructure(
  input: CheckInput
): Promise<CheckResult> {
  const dom = new JSDOM(input.html);
  const doc = dom.window.document;

  const h1s = doc.querySelectorAll("h1");
  const allHeadings = doc.querySelectorAll("h1, h2, h3, h4, h5, h6");

  let score = 100;
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Check H1 presence and uniqueness (most important)
  if (h1s.length === 0) {
    score -= 40;
    recommendations.push(
      "Add a single H1 heading to clearly define the main topic of the page"
    );
    issues.push("Missing H1 heading");
  } else if (h1s.length > 1) {
    score -= 20;
    recommendations.push(
      `Found ${h1s.length} H1 headings. Use only one H1 per page for clarity`
    );
    issues.push("Multiple H1 headings");
  }

  // Check heading hierarchy (no skipped levels)
  const headingLevels: number[] = [];
  allHeadings.forEach((h) => {
    const level = parseInt(h.tagName.charAt(1));
    headingLevels.push(level);
  });

  let hierarchyIssues = 0;
  for (let i = 1; i < headingLevels.length; i++) {
    const current = headingLevels[i]!;
    const previous = headingLevels[i - 1]!;
    // Skipping more than one level is an issue (e.g., H1 -> H3)
    if (current > previous + 1) {
      hierarchyIssues++;
    }
  }

  if (hierarchyIssues > 0) {
    const penalty = Math.min(hierarchyIssues * 10, 30);
    score -= penalty;
    recommendations.push(
      `Fix ${hierarchyIssues} heading hierarchy issue(s). Don't skip heading levels (e.g., H1 to H3)`
    );
    issues.push("Skipped heading levels");
  }

  // Check for empty or very short headings
  let emptyHeadings = 0;
  let shortHeadings = 0;
  allHeadings.forEach((h) => {
    const text = h.textContent?.trim() || "";
    if (text.length === 0) {
      emptyHeadings++;
    } else if (text.length < 3) {
      shortHeadings++;
    }
  });

  if (emptyHeadings > 0) {
    score -= emptyHeadings * 5;
    recommendations.push(
      `Remove or add content to ${emptyHeadings} empty heading(s)`
    );
    issues.push("Empty headings found");
  }

  if (shortHeadings > 0) {
    score -= shortHeadings * 3;
    recommendations.push(
      `Consider making ${shortHeadings} heading(s) more descriptive`
    );
  }

  // Check for reasonable heading count
  if (allHeadings.length === 0) {
    score -= 20;
    recommendations.push(
      "Add headings to structure your content for better AI understanding"
    );
    issues.push("No headings found");
  } else if (allHeadings.length > 50) {
    score -= 10;
    recommendations.push(
      "Consider reducing the number of headings for cleaner structure"
    );
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  return {
    checkId: "heading-structure",
    score,
    weight: CHECK_METADATA["heading-structure"].weight,
    status: getStatusFromScore(score),
    details: {
      h1Count: h1s.length,
      totalHeadings: allHeadings.length,
      hierarchyIssues,
      emptyHeadings,
      shortHeadings,
      headingLevels,
      issues,
    },
    recommendations,
  };
}
