"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, RefreshCcw } from "lucide-react";
import { UrlInput } from "@/components/scanner/url-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ScanError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Scan error:", error);
  }, [error]);

  return (
    <main className="container mx-auto px-4 py-8 max-w-4xl">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to scanner
      </Link>

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Scan Error
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <p className="text-muted-foreground">
              We encountered an error while processing your scan. This could be
              due to:
            </p>
            <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1 ml-2">
              <li>The website being temporarily unavailable</li>
              <li>The website blocking our scanner</li>
              <li>A temporary server issue on our end</li>
            </ul>
          </div>

          {error.digest && (
            <p className="text-xs text-muted-foreground bg-muted p-2 rounded font-mono">
              Error ID: {error.digest}
            </p>
          )}

          <div className="flex gap-3">
            <Button onClick={reset} variant="default">
              <RefreshCcw className="h-4 w-4 mr-1.5" />
              Try again
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">Scan a different site</Link>
            </Button>
          </div>

          <div className="border-t pt-6">
            <h4 className="font-medium mb-3">Or try scanning another site:</h4>
            <UrlInput />
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
