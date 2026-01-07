"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

interface UrlInputProps {
  className?: string;
  placeholder?: string;
  size?: "default" | "lg";
}

export function UrlInput({
  className,
  placeholder = "https://example.com",
  size = "default",
}: UrlInputProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const validateUrl = useCallback((input: string): string | null => {
    if (!input.trim()) {
      return "Please enter a URL";
    }

    // Add https:// if no protocol specified
    let urlToCheck = input.trim();
    if (!urlToCheck.match(/^https?:\/\//i)) {
      urlToCheck = `https://${urlToCheck}`;
    }

    try {
      const parsed = new URL(urlToCheck);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        return "Only HTTP and HTTPS URLs are supported";
      }
      return null;
    } catch {
      return "Please enter a valid URL";
    }
  }, []);

  const handleScan = async () => {
    const validationError = validateUrl(url);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    setError("");

    // Normalize URL
    let normalizedUrl = url.trim();
    if (!normalizedUrl.match(/^https?:\/\//i)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: normalizedUrl }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Scan failed");
      }

      router.push(`/scan/${data.scanId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !loading) {
      handleScan();
    }
  };

  const isLarge = size === "lg";

  return (
    <div className={className}>
      <div className={`flex gap-2 ${isLarge ? "gap-3" : ""}`}>
        <div className="relative flex-1">
          <Search
            className={`absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground ${isLarge ? "h-5 w-5" : "h-4 w-4"}`}
          />
          <Input
            type="url"
            placeholder={placeholder}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError("");
            }}
            onKeyDown={handleKeyDown}
            disabled={loading}
            className={`${isLarge ? "h-14 pl-12 text-lg" : "pl-10"}`}
            aria-label="Website URL"
          />
        </div>
        <Button
          onClick={handleScan}
          disabled={loading || !url.trim()}
          size={isLarge ? "lg" : "default"}
          className={isLarge ? "h-14 px-8 text-lg" : ""}
        >
          {loading ? (
            <>
              <Spinner className="mr-2 h-4 w-4" />
              Scanning...
            </>
          ) : (
            "Scan"
          )}
        </Button>
      </div>
      {error && (
        <p className="flex items-center gap-1.5 text-destructive text-sm mt-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </p>
      )}
    </div>
  );
}
