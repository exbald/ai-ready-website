import { JSDOM } from "jsdom";
import { getStatusFromScore } from "./types";
import { CHECK_METADATA } from "../tier-config";
import type { CheckInput, CheckResult } from "./types";

interface SitemapDetails {
  exists: boolean;
  isXml: boolean;
  urlCount: number;
  hasLastmod: boolean;
  hasChangefreq: boolean;
  hasPriority: boolean;
  isIndexSitemap: boolean;
  childSitemapCount: number;
  sampleUrls: string[];
  issues: string[];
  fetchError?: string;
}

interface SitemapUrl {
  loc: string;
  lastmod: string | undefined;
  changefreq: string | undefined;
  priority: string | undefined;
}

/**
 * Parse sitemap XML and extract information
 */
function parseSitemapXml(content: string): {
  urls: SitemapUrl[];
  sitemapIndex: string[];
} {
  const dom = new JSDOM(content, { contentType: "text/xml" });
  const doc = dom.window.document;

  const urls: SitemapUrl[] = [];
  const sitemapIndex: string[] = [];

  // Check for sitemap index
  const sitemapLocs = doc.querySelectorAll("sitemapindex > sitemap > loc");
  sitemapLocs.forEach((loc) => {
    const url = loc.textContent?.trim();
    if (url) {
      sitemapIndex.push(url);
    }
  });

  // Check for URL entries
  const urlEntries = doc.querySelectorAll("urlset > url");
  urlEntries.forEach((urlEntry) => {
    const loc = urlEntry.querySelector("loc")?.textContent?.trim();
    if (loc) {
      urls.push({
        loc,
        lastmod: urlEntry.querySelector("lastmod")?.textContent?.trim(),
        changefreq: urlEntry.querySelector("changefreq")?.textContent?.trim(),
        priority: urlEntry.querySelector("priority")?.textContent?.trim(),
      });
    }
  });

  return { urls, sitemapIndex };
}

/**
 * Checks sitemap.xml for AI-readiness
 *
 * A well-structured sitemap helps AI crawlers:
 * - Discover all important pages
 * - Understand content freshness
 * - Prioritize crawling
 *
 * Validates:
 * - Sitemap existence
 * - Valid XML format
 * - URL count
 * - Presence of lastmod, changefreq, priority
 * - Sitemap index support for large sites
 */
export async function checkSitemap(input: CheckInput): Promise<CheckResult> {
  let score = 100;
  const recommendations: string[] = [];
  const issues: string[] = [];

  // Build sitemap URL
  let sitemapUrl: string;
  try {
    const url = new URL(input.url);
    sitemapUrl = `${url.protocol}//${url.host}/sitemap.xml`;
  } catch {
    return {
      checkId: "sitemap",
      score: 0,
      weight: CHECK_METADATA.sitemap.weight,
      status: "fail",
      details: {
        exists: false,
        isXml: false,
        urlCount: 0,
        hasLastmod: false,
        hasChangefreq: false,
        hasPriority: false,
        isIndexSitemap: false,
        childSitemapCount: 0,
        sampleUrls: [],
        issues: ["Invalid URL provided"],
        fetchError: "Invalid URL",
      } satisfies SitemapDetails,
      recommendations: ["Provide a valid URL to check sitemap"],
    };
  }

  // Fetch sitemap
  let sitemapContent: string | null = null;
  let fetchError: string | undefined;

  try {
    const response = await fetch(sitemapUrl, {
      headers: {
        "User-Agent": "AI-Readiness-Scanner/1.0",
        Accept: "application/xml, text/xml, */*",
      },
      signal: AbortSignal.timeout(10000),
    });

    if (response.ok) {
      sitemapContent = await response.text();
    } else if (response.status === 404) {
      sitemapContent = null;
    } else {
      fetchError = `HTTP ${response.status}`;
    }
  } catch (error) {
    fetchError =
      error instanceof Error ? error.message : "Failed to fetch sitemap";
  }

  // No sitemap found
  if (sitemapContent === null && !fetchError) {
    score -= 40;
    recommendations.push(
      "Create a sitemap.xml file to help AI crawlers discover your content"
    );
    issues.push("sitemap.xml not found");

    return {
      checkId: "sitemap",
      score,
      weight: CHECK_METADATA.sitemap.weight,
      status: getStatusFromScore(score),
      details: {
        exists: false,
        isXml: false,
        urlCount: 0,
        hasLastmod: false,
        hasChangefreq: false,
        hasPriority: false,
        isIndexSitemap: false,
        childSitemapCount: 0,
        sampleUrls: [],
        issues,
      } satisfies SitemapDetails,
      recommendations,
    };
  }

  // Fetch error
  if (fetchError) {
    score -= 20;
    issues.push(`Error fetching sitemap: ${fetchError}`);

    return {
      checkId: "sitemap",
      score,
      weight: CHECK_METADATA.sitemap.weight,
      status: getStatusFromScore(score),
      details: {
        exists: false,
        isXml: false,
        urlCount: 0,
        hasLastmod: false,
        hasChangefreq: false,
        hasPriority: false,
        isIndexSitemap: false,
        childSitemapCount: 0,
        sampleUrls: [],
        issues,
        fetchError,
      } satisfies SitemapDetails,
      recommendations: ["Ensure sitemap.xml is accessible"],
    };
  }

  // Check if content is valid XML
  let isXml = true;
  let parsedSitemap: ReturnType<typeof parseSitemapXml>;

  try {
    parsedSitemap = parseSitemapXml(sitemapContent!);
  } catch {
    isXml = false;
    score -= 30;
    issues.push("Invalid XML format");
    recommendations.push("Fix XML syntax errors in your sitemap");

    return {
      checkId: "sitemap",
      score,
      weight: CHECK_METADATA.sitemap.weight,
      status: getStatusFromScore(score),
      details: {
        exists: true,
        isXml: false,
        urlCount: 0,
        hasLastmod: false,
        hasChangefreq: false,
        hasPriority: false,
        isIndexSitemap: false,
        childSitemapCount: 0,
        sampleUrls: [],
        issues,
      } satisfies SitemapDetails,
      recommendations,
    };
  }

  const { urls, sitemapIndex } = parsedSitemap;
  const isIndexSitemap = sitemapIndex.length > 0;
  const urlCount = urls.length;
  const childSitemapCount = sitemapIndex.length;

  // Check for empty sitemap
  if (urlCount === 0 && childSitemapCount === 0) {
    score -= 30;
    recommendations.push("Add URLs to your sitemap for AI crawler discovery");
    issues.push("Empty sitemap");
  }

  // Check for lastmod (important for freshness)
  const urlsWithLastmod = urls.filter((u) => u.lastmod);
  const hasLastmod = urlsWithLastmod.length > 0;
  const lastmodRatio = urlCount > 0 ? urlsWithLastmod.length / urlCount : 0;

  if (!hasLastmod && urlCount > 0) {
    score -= 15;
    recommendations.push(
      "Add <lastmod> dates to help AI crawlers understand content freshness"
    );
    issues.push("No lastmod dates");
  } else if (lastmodRatio < 0.5 && urlCount > 5) {
    score -= 10;
    recommendations.push(
      "Add <lastmod> dates to more URLs for better freshness signals"
    );
    issues.push("Low lastmod coverage");
  }

  // Check for changefreq (nice to have)
  const urlsWithChangefreq = urls.filter((u) => u.changefreq);
  const hasChangefreq = urlsWithChangefreq.length > 0;

  if (!hasChangefreq && urlCount > 10) {
    score -= 5;
    recommendations.push(
      "Consider adding <changefreq> hints to guide crawl frequency"
    );
  }

  // Check for priority (nice to have)
  const urlsWithPriority = urls.filter((u) => u.priority);
  const hasPriority = urlsWithPriority.length > 0;

  if (!hasPriority && urlCount > 10) {
    score -= 5;
    recommendations.push(
      "Consider adding <priority> values to highlight important pages"
    );
  }

  // Check URL count reasonability
  if (urlCount > 50000) {
    score -= 10;
    recommendations.push(
      "Sitemap exceeds 50,000 URLs. Consider using a sitemap index"
    );
    issues.push("Too many URLs in single sitemap");
  }

  // Bonus for using sitemap index (good for large sites)
  if (isIndexSitemap && childSitemapCount > 1) {
    score = Math.min(100, score + 5);
  }

  // Get sample URLs for details
  const sampleUrls = urls.slice(0, 5).map((u) => u.loc);

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  const details: SitemapDetails = {
    exists: true,
    isXml,
    urlCount,
    hasLastmod,
    hasChangefreq,
    hasPriority,
    isIndexSitemap,
    childSitemapCount,
    sampleUrls,
    issues,
  };

  return {
    checkId: "sitemap",
    score,
    weight: CHECK_METADATA.sitemap.weight,
    status: getStatusFromScore(score),
    details: details as unknown as Record<string, unknown>,
    recommendations,
  };
}
