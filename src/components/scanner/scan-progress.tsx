"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface ScanProgressProps {
  scanId: string;
  initialStatus?: "pending" | "processing" | "completed" | "failed";
}

const POLL_INTERVAL = 2000; // 2 seconds

export function ScanProgress({
  scanId,
  initialStatus = "processing",
}: ScanProgressProps) {
  const [status, setStatus] = useState(initialStatus);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (status === "completed" || status === "failed") {
      return;
    }

    const pollStatus = async () => {
      try {
        const res = await fetch(`/api/scan/${scanId}`);
        if (!res.ok) throw new Error("Failed to fetch scan status");

        const data = await res.json();
        setStatus(data.scan.status);

        if (data.scan.status === "completed") {
          // Refresh to show results
          router.refresh();
        } else if (data.scan.status === "failed") {
          setError(
            data.scan.metadata?.error || "Scan failed. Please try again."
          );
        }
      } catch (err) {
        console.error("Error polling scan status:", err);
      }
    };

    const interval = setInterval(pollStatus, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [scanId, status, router]);

  const steps = [
    { id: "fetch", label: "Fetching page content" },
    { id: "analyze", label: "Analyzing structure" },
    { id: "score", label: "Calculating score" },
  ];

  const getActiveStep = () => {
    switch (status) {
      case "pending":
        return 0;
      case "processing":
        return 1;
      case "completed":
        return 3;
      case "failed":
        return -1;
      default:
        return 0;
    }
  };

  const activeStep = getActiveStep();

  if (status === "failed") {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <XCircle className="h-16 w-16 text-destructive mb-4" />
        <h3 className="text-xl font-semibold mb-2">Scan Failed</h3>
        <p className="text-muted-foreground max-w-md">
          {error || "Something went wrong while scanning. Please try again."}
        </p>
      </div>
    );
  }

  if (status === "completed") {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <CheckCircle2 className="h-16 w-16 text-green-500 mb-4" />
        <h3 className="text-xl font-semibold mb-2">Scan Complete</h3>
        <p className="text-muted-foreground">Loading results...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <Loader2 className="h-12 w-12 animate-spin text-primary mb-6" />
      <h3 className="text-xl font-semibold mb-6">Analyzing your website...</h3>

      <div className="w-full max-w-md space-y-4">
        {steps.map((step, index) => {
          const isActive = index === activeStep;
          const isCompleted = index < activeStep;

          return (
            <div key={step.id} className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-full border-2 transition-colors",
                  isCompleted && "border-green-500 bg-green-500 text-white",
                  isActive && "border-primary bg-primary/10",
                  !isActive && !isCompleted && "border-muted"
                )}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : isActive ? (
                  <Spinner className="h-4 w-4" />
                ) : (
                  <Clock className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <span
                className={cn(
                  "text-sm",
                  isActive && "font-medium",
                  !isActive && !isCompleted && "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
