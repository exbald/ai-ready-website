import { JSDOM } from "jsdom";
import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

interface AccessibilityDetails {
  totalImages: number;
  imagesWithAlt: number;
  imagesWithEmptyAlt: number;
  imagesWithoutAlt: number;
  totalLinks: number;
  linksWithText: number;
  emptyLinks: number;
  totalFormInputs: number;
  inputsWithLabels: number;
  inputsWithoutLabels: number;
  hasSkipLink: boolean;
  hasLangAttribute: boolean;
  hasViewportMeta: boolean;
  tabindexIssues: number;
  issues: string[];
}

/**
 * Checks basic accessibility for AI-readiness
 *
 * AI systems benefit from accessible content as it provides
 * clearer structure and context. This check focuses on:
 * - Image alt text (critical for multimodal AI)
 * - Link text quality
 * - Form labels
 * - Language declaration
 * - Basic keyboard navigation
 */
export async function checkAccessibility(
  input: CheckInput
): Promise<CheckResult> {
  const dom = new JSDOM(input.html);
  const doc = dom.window.document;

  let score = 100;
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Check images for alt text
  const images = doc.querySelectorAll("img");
  const totalImages = images.length;
  let imagesWithAlt = 0;
  let imagesWithEmptyAlt = 0;
  let imagesWithoutAlt = 0;

  images.forEach((img) => {
    const alt = img.getAttribute("alt");
    if (alt === null) {
      imagesWithoutAlt++;
    } else if (alt.trim() === "") {
      imagesWithEmptyAlt++;
    } else {
      imagesWithAlt++;
    }
  });

  if (totalImages > 0) {
    if (imagesWithoutAlt > 0) {
      const penalty = Math.min(imagesWithoutAlt * 5, 25);
      score -= penalty;
      recommendations.push(
        `Add alt text to ${imagesWithoutAlt} image(s). Alt text helps AI understand image content`
      );
      issues.push(`${imagesWithoutAlt} images missing alt text`);
    }

    // Empty alt is acceptable for decorative images, but high ratio is concerning
    const emptyAltRatio = imagesWithEmptyAlt / totalImages;
    if (emptyAltRatio > 0.5 && totalImages > 3) {
      score -= 10;
      recommendations.push(
        "Many images have empty alt text. Ensure only decorative images have empty alt"
      );
      issues.push("High ratio of empty alt text");
    }
  }

  // Check links for meaningful text
  const links = doc.querySelectorAll("a");
  const totalLinks = links.length;
  let linksWithText = 0;
  let emptyLinks = 0;

  links.forEach((link) => {
    const text = link.textContent?.trim() || "";
    const ariaLabel = link.getAttribute("aria-label")?.trim() || "";
    const title = link.getAttribute("title")?.trim() || "";

    if (text.length > 0 || ariaLabel.length > 0 || title.length > 0) {
      linksWithText++;
    } else {
      // Check for image inside link with alt
      const linkImg = link.querySelector("img");
      if (linkImg?.getAttribute("alt")?.trim()) {
        linksWithText++;
      } else {
        emptyLinks++;
      }
    }
  });

  if (emptyLinks > 0) {
    const penalty = Math.min(emptyLinks * 3, 15);
    score -= penalty;
    recommendations.push(
      `Add descriptive text to ${emptyLinks} link(s). Empty links confuse AI navigation understanding`
    );
    issues.push(`${emptyLinks} links without accessible text`);
  }

  // Check form inputs for labels
  const formInputs = doc.querySelectorAll(
    "input:not([type='hidden']):not([type='submit']):not([type='button']), textarea, select"
  );
  const totalFormInputs = formInputs.length;
  let inputsWithLabels = 0;
  let inputsWithoutLabels = 0;

  formInputs.forEach((input) => {
    const id = input.getAttribute("id");
    const ariaLabel = input.getAttribute("aria-label");
    const ariaLabelledBy = input.getAttribute("aria-labelledby");
    const placeholder = input.getAttribute("placeholder");

    // Check for associated label
    const hasLabel =
      (id && doc.querySelector(`label[for="${id}"]`)) ||
      ariaLabel ||
      ariaLabelledBy ||
      input.closest("label");

    if (hasLabel) {
      inputsWithLabels++;
    } else if (placeholder) {
      // Placeholder alone is not ideal but counts as some context
      inputsWithLabels++;
    } else {
      inputsWithoutLabels++;
    }
  });

  if (inputsWithoutLabels > 0) {
    const penalty = Math.min(inputsWithoutLabels * 5, 20);
    score -= penalty;
    recommendations.push(
      `Add labels to ${inputsWithoutLabels} form input(s). Labels help AI understand form purpose`
    );
    issues.push(`${inputsWithoutLabels} form inputs without labels`);
  }

  // Check for skip link (good practice)
  const skipLinkSelectors = [
    'a[href="#main"]',
    'a[href="#content"]',
    'a[href="#main-content"]',
    ".skip-link",
    ".skip-to-content",
    '[class*="skip"]',
  ];
  const hasSkipLink = skipLinkSelectors.some(
    (selector) => doc.querySelector(selector) !== null
  );

  if (!hasSkipLink && totalLinks > 10) {
    score -= 5;
    recommendations.push(
      "Consider adding a skip-to-content link for keyboard navigation"
    );
  }

  // Check for lang attribute
  const htmlLang = doc.documentElement.getAttribute("lang");
  const hasLangAttribute = !!htmlLang && htmlLang.trim().length > 0;

  if (!hasLangAttribute) {
    score -= 10;
    recommendations.push(
      "Add a lang attribute to the <html> element for better AI language detection"
    );
    issues.push("Missing lang attribute");
  }

  // Check for viewport meta (mobile accessibility)
  const viewportMeta = doc.querySelector('meta[name="viewport"]');
  const hasViewportMeta = !!viewportMeta;

  if (!hasViewportMeta) {
    score -= 5;
    recommendations.push(
      "Add a viewport meta tag for proper mobile responsiveness"
    );
    issues.push("Missing viewport meta");
  } else {
    // Check for user-scalable=no (bad for accessibility)
    const content = viewportMeta.getAttribute("content") || "";
    if (content.includes("user-scalable=no") || content.includes("maximum-scale=1")) {
      score -= 10;
      recommendations.push(
        "Avoid disabling zoom in viewport meta. Allow users to scale content"
      );
      issues.push("Zoom disabled in viewport");
    }
  }

  // Check for positive tabindex (anti-pattern)
  const positiveTabindex = doc.querySelectorAll("[tabindex]");
  let tabindexIssues = 0;

  positiveTabindex.forEach((el) => {
    const value = parseInt(el.getAttribute("tabindex") || "0", 10);
    if (value > 0) {
      tabindexIssues++;
    }
  });

  if (tabindexIssues > 0) {
    score -= Math.min(tabindexIssues * 2, 10);
    recommendations.push(
      `Remove positive tabindex values (found ${tabindexIssues}). Use natural DOM order instead`
    );
    issues.push("Positive tabindex values found");
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const details: AccessibilityDetails = {
    totalImages,
    imagesWithAlt,
    imagesWithEmptyAlt,
    imagesWithoutAlt,
    totalLinks,
    linksWithText,
    emptyLinks,
    totalFormInputs,
    inputsWithLabels,
    inputsWithoutLabels,
    hasSkipLink,
    hasLangAttribute,
    hasViewportMeta,
    tabindexIssues,
    issues,
  };

  return {
    checkId: "accessibility",
    score,
    weight: CHECK_METADATA.accessibility.weight,
    status: getStatusFromScore(score),
    details: details as unknown as Record<string, unknown>,
    recommendations,
  };
}
