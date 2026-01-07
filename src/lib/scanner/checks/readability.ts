import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

interface ReadabilityDetails {
  fleschScore: number;
  avgWordsPerSentence: number;
  avgSyllablesPerWord: number;
  wordCount: number;
  sentenceCount: number;
  syllableCount: number;
  readingLevel: string;
  issues: string[];
}

/**
 * Count syllables in a word using a heuristic approach
 */
function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;

  // Remove silent e
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  // Remove leading y
  word = word.replace(/^y/, "");

  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? Math.max(1, matches.length) : 1;
}

/**
 * Extract readable text from markdown, stripping formatting
 */
function extractText(markdown: string): string {
  return (
    markdown
      // Remove code blocks
      .replace(/```[\s\S]*?```/g, "")
      .replace(/`[^`]+`/g, "")
      // Remove links but keep text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      // Remove images
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, "")
      // Remove headers markers
      .replace(/^#+\s*/gm, "")
      // Remove bold/italic
      .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, "$1")
      // Remove horizontal rules
      .replace(/^[-*_]{3,}$/gm, "")
      // Remove list markers
      .replace(/^[\s]*[-*+]\s+/gm, "")
      .replace(/^[\s]*\d+\.\s+/gm, "")
      // Remove blockquotes
      .replace(/^>\s*/gm, "")
      // Clean up whitespace
      .replace(/\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/**
 * Get reading level description based on Flesch score
 */
function getReadingLevel(fleschScore: number): string {
  if (fleschScore >= 90) return "Very Easy (5th grade)";
  if (fleschScore >= 80) return "Easy (6th grade)";
  if (fleschScore >= 70) return "Fairly Easy (7th grade)";
  if (fleschScore >= 60) return "Standard (8th-9th grade)";
  if (fleschScore >= 50) return "Fairly Difficult (10th-12th grade)";
  if (fleschScore >= 30) return "Difficult (College level)";
  return "Very Difficult (Graduate level)";
}

/**
 * Checks content readability for AI-readiness
 *
 * Uses the Flesch Reading Ease formula:
 * Score = 206.835 - 1.015 * (words/sentences) - 84.6 * (syllables/words)
 *
 * Validates:
 * - Overall readability score
 * - Average sentence length
 * - Average word complexity
 * - Content length
 */
export async function checkReadability(
  input: CheckInput
): Promise<CheckResult> {
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Extract plain text from markdown
  const text = extractText(input.markdown);

  // Split into sentences (handles ., !, ?)
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const sentenceCount = sentences.length;

  // Split into words
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const wordCount = words.length;

  // Handle edge cases
  if (wordCount < 50) {
    return {
      checkId: "readability",
      score: 50,
      weight: CHECK_METADATA.readability.weight,
      status: "warning",
      details: {
        fleschScore: 0,
        avgWordsPerSentence: 0,
        avgSyllablesPerWord: 0,
        wordCount,
        sentenceCount,
        syllableCount: 0,
        readingLevel: "Insufficient content",
        issues: ["Not enough content to analyze readability"],
      } satisfies ReadabilityDetails,
      recommendations: [
        "Add more content to get an accurate readability analysis (minimum 50 words recommended)",
      ],
    };
  }

  // Count syllables
  const syllableCount = words.reduce(
    (sum, word) => sum + countSyllables(word),
    0
  );

  // Calculate averages
  const avgWordsPerSentence = wordCount / Math.max(1, sentenceCount);
  const avgSyllablesPerWord = syllableCount / wordCount;

  // Calculate Flesch Reading Ease score
  const fleschScore =
    206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;

  // Normalize Flesch score to 0-100 for our purposes
  // Flesch scores typically range from 0-100, but can go outside
  const normalizedFlesch = Math.max(0, Math.min(100, fleschScore));

  // Calculate our score based on readability
  // We want content that's readable (60-80 range is ideal for web)
  let score = 100;

  if (fleschScore < 30) {
    // Very difficult to read
    score -= 40;
    recommendations.push(
      "Content is very difficult to read. Use simpler words and shorter sentences"
    );
    issues.push("Very low readability score");
  } else if (fleschScore < 50) {
    // Difficult
    score -= 25;
    recommendations.push(
      "Content is fairly difficult. Consider simplifying for broader accessibility"
    );
    issues.push("Low readability score");
  } else if (fleschScore < 60) {
    // Standard, could be easier
    score -= 10;
    recommendations.push(
      "Content is at a standard level. Consider making it slightly easier to read"
    );
  } else if (fleschScore > 90) {
    // Too simple might lack substance
    score -= 5;
    recommendations.push(
      "Content is very simple. Ensure it still provides sufficient detail"
    );
  }
  // 60-90 is the sweet spot, no penalty

  // Check sentence length
  if (avgWordsPerSentence > 25) {
    score -= 15;
    recommendations.push(
      `Average sentence length is ${avgWordsPerSentence.toFixed(1)} words. Aim for 15-20 words per sentence`
    );
    issues.push("Sentences too long");
  } else if (avgWordsPerSentence > 20) {
    score -= 5;
    recommendations.push(
      "Some sentences are a bit long. Consider breaking them up for better AI parsing"
    );
  }

  // Check word complexity
  if (avgSyllablesPerWord > 2) {
    score -= 10;
    recommendations.push(
      "Consider using simpler words where possible. Many multi-syllable words detected"
    );
    issues.push("Complex vocabulary");
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const details: ReadabilityDetails = {
    fleschScore: Math.round(normalizedFlesch * 10) / 10,
    avgWordsPerSentence: Math.round(avgWordsPerSentence * 10) / 10,
    avgSyllablesPerWord: Math.round(avgSyllablesPerWord * 100) / 100,
    wordCount,
    sentenceCount,
    syllableCount,
    readingLevel: getReadingLevel(fleschScore),
    issues,
  };

  return {
    checkId: "readability",
    score,
    weight: CHECK_METADATA.readability.weight,
    status: getStatusFromScore(score),
    details: details as unknown as Record<string, unknown>,
    recommendations,
  };
}
