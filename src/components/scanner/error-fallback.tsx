"use client";

import { AlertCircle, RefreshCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ErrorFallbackProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
  compact?: boolean;
}

export function ErrorFallback({
  title = "Something went wrong",
  message = "An error occurred. Please try again.",
  onRetry,
  className,
  compact = false,
}: ErrorFallbackProps) {
  if (compact) {
    return (
      <div
        className={cn(
          "flex items-center gap-3 p-4 rounded-lg border border-destructive/20 bg-destructive/5",
          className
        )}
      >
        <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-destructive">{title}</p>
          <p className="text-xs text-muted-foreground truncate">{message}</p>
        </div>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RefreshCcw className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className={cn("border-destructive/20", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-destructive">
          <AlertCircle className="h-5 w-5" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{message}</p>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            <RefreshCcw className="h-4 w-4 mr-1.5" />
            Try again
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

interface SectionErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

/**
 * A simple wrapper component that can be used to display fallback UI
 * when a section fails to load. Use this with React's built-in error boundaries
 * or Suspense for async components.
 */
export function SectionWrapper({
  children,
  fallback,
}: SectionErrorBoundaryProps) {
  return <>{children ?? fallback}</>;
}
