import { FirecrawlClient } from "@mendable/firecrawl-js";
import { getServerEnv } from "@/lib/env";

// Lazy initialization to avoid errors when env vars aren't set
let firecrawlInstance: FirecrawlClient | null = null;

function getFirecrawl(): FirecrawlClient {
  if (!firecrawlInstance) {
    const env = getServerEnv();
    if (!env.FIRECRAWL_API_KEY) {
      throw new Error("FIRECRAWL_API_KEY is not configured");
    }
    firecrawlInstance = new FirecrawlClient({ apiKey: env.FIRECRAWL_API_KEY });
  }
  return firecrawlInstance;
}

export interface ScrapeResult {
  html: string;
  markdown: string;
  metadata: {
    title?: string;
    description?: string;
    ogImage?: string;
    language?: string;
  };
  success: boolean;
  error?: string;
}

export async function scrapeUrl(url: string): Promise<ScrapeResult> {
  const firecrawl = getFirecrawl();

  try {
    const result = await firecrawl.scrape(url, {
      formats: ["html", "markdown"],
      includeTags: [
        "title",
        "meta",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "img",
        "a",
        "main",
        "article",
        "nav",
        "header",
        "footer",
        "section",
      ],
    });

    // Build metadata object, only including defined properties
    const metadata: ScrapeResult["metadata"] = {};
    if (result.metadata?.title) metadata.title = result.metadata.title;
    if (result.metadata?.description) metadata.description = result.metadata.description;
    if (result.metadata?.ogImage) metadata.ogImage = result.metadata.ogImage;
    if (result.metadata?.language) metadata.language = result.metadata.language;

    return {
      html: result.html ?? "",
      markdown: result.markdown ?? "",
      metadata,
      success: true,
    };
  } catch (error) {
    return {
      html: "",
      markdown: "",
      metadata: {},
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Normalizes a URL for comparison and deduplication
 * - Removes trailing slashes
 * - Lowercases the domain
 * - Removes common tracking parameters
 * - Removes www. prefix
 */
export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);

    // Lowercase the hostname and remove www.
    let hostname = parsed.hostname.toLowerCase();
    if (hostname.startsWith("www.")) {
      hostname = hostname.slice(4);
    }

    // Remove trailing slash from pathname
    let pathname = parsed.pathname;
    if (pathname.endsWith("/") && pathname.length > 1) {
      pathname = pathname.slice(0, -1);
    }

    // Remove common tracking parameters
    const trackingParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ref",
      "fbclid",
      "gclid",
    ];
    trackingParams.forEach((param) => parsed.searchParams.delete(param));

    // Rebuild the URL
    return `${parsed.protocol}//${hostname}${pathname}${parsed.search}`;
  } catch {
    return url.toLowerCase();
  }
}
