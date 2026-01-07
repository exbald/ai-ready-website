/**
 * Structured Data (JSON-LD) Generator
 *
 * Generates Schema.org structured data for improved AI discoverability.
 */

export interface StructuredDataConfig {
  url: string;
  title: string;
  description: string;
  type?: "WebSite" | "Organization" | "Article" | "Product" | "LocalBusiness";
  aiSuggestion?: Record<string, unknown> | undefined;
}

/**
 * Generate structured data JSON-LD based on site information
 */
export function generateStructuredData(
  config: StructuredDataConfig
): Record<string, unknown> {
  const { url, title, description, type = "WebSite", aiSuggestion } = config;

  // If we have an AI-generated suggestion, use it
  if (aiSuggestion) {
    return aiSuggestion;
  }

  // Otherwise generate based on type
  const domain = new URL(url).hostname;

  switch (type) {
    case "Organization":
      return {
        "@context": "https://schema.org",
        "@type": "Organization",
        name: title || domain,
        description: description,
        url: url,
        logo: {
          "@type": "ImageObject",
          url: `${url}/logo.png`,
        },
        sameAs: [],
      };

    case "Article":
      return {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: title,
        description: description,
        url: url,
        datePublished: new Date().toISOString(),
        dateModified: new Date().toISOString(),
        author: {
          "@type": "Person",
          name: "Author Name",
        },
        publisher: {
          "@type": "Organization",
          name: domain,
          logo: {
            "@type": "ImageObject",
            url: `${url}/logo.png`,
          },
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": url,
        },
      };

    case "Product":
      return {
        "@context": "https://schema.org",
        "@type": "Product",
        name: title,
        description: description,
        url: url,
        brand: {
          "@type": "Brand",
          name: domain,
        },
        offers: {
          "@type": "Offer",
          availability: "https://schema.org/InStock",
          priceCurrency: "USD",
          price: "0",
        },
      };

    case "LocalBusiness":
      return {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        name: title || domain,
        description: description,
        url: url,
        address: {
          "@type": "PostalAddress",
          streetAddress: "",
          addressLocality: "",
          addressRegion: "",
          postalCode: "",
          addressCountry: "",
        },
      };

    case "WebSite":
    default:
      return {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: title || domain,
        description: description,
        url: url,
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${url}/search?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      };
  }
}

/**
 * Format structured data as a script tag for HTML insertion
 */
export function formatAsScriptTag(data: Record<string, unknown>): string {
  return `<script type="application/ld+json">
${JSON.stringify(data, null, 2)}
</script>`;
}

/**
 * Validate basic structure of JSON-LD
 */
export function validateStructuredData(
  data: Record<string, unknown>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!data["@context"]) {
    errors.push("Missing @context property");
  } else if (data["@context"] !== "https://schema.org") {
    errors.push("@context should be 'https://schema.org'");
  }

  if (!data["@type"]) {
    errors.push("Missing @type property");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
