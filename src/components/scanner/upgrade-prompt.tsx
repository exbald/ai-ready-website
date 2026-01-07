"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCustomer } from "autumn-js/react";
import { ArrowRight, Sparkles, Lock, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Tier } from "@/lib/scanner/tier-config";

interface UpgradePromptProps {
  currentTier: Tier;
  lockedFeatures?: string[];
  variant?: "inline" | "card" | "banner";
  onUpgrade?: () => void;
  /** Enable direct checkout instead of redirecting to pricing page */
  directCheckout?: boolean;
}

const TIER_BENEFITS = {
  logged_in: {
    name: "Sign In",
    features: [
      "4 additional AI-readiness checks",
      "20 scans per month",
      "Scan history access",
    ],
    cta: "Sign In Free",
    href: "/login",
  },
  paid: {
    name: "Pro",
    features: [
      "All 8 AI-readiness checks",
      "100 scans per month",
      "AI-powered insights",
      "Generate llms.txt files",
      "Schema.org recommendations",
    ],
    cta: "Upgrade to Pro",
    href: "/pricing",
  },
};

export function UpgradePrompt({
  currentTier,
  lockedFeatures = [],
  variant = "card",
  onUpgrade,
  directCheckout = false,
}: UpgradePromptProps) {
  const router = useRouter();
  const { attach } = useCustomer();
  const [loading, setLoading] = useState(false);

  // Determine target tier based on current tier
  const targetTier = currentTier === "free" ? "logged_in" : "paid";
  const benefits = TIER_BENEFITS[targetTier];

  const handleClick = async () => {
    if (onUpgrade) {
      onUpgrade();
      return;
    }

    // For free tier, redirect to login/register
    if (currentTier === "free") {
      router.push(benefits.href);
      return;
    }

    // For logged_in tier upgrading to paid, use direct checkout if enabled
    if (directCheckout && currentTier === "logged_in") {
      setLoading(true);
      try {
        const result = await attach({
          productId: "pro",
          successUrl: `${window.location.origin}${window.location.pathname}?upgraded=true`,
        });

        if (result.error) {
          console.error("Checkout error:", result.error);
          // Fallback to pricing page on error
          router.push("/pricing");
        }
        // Autumn handles redirect to Stripe checkout if checkout_url is returned
      } catch (error) {
        console.error("Failed to initiate checkout:", error);
        router.push("/pricing");
      } finally {
        setLoading(false);
      }
      return;
    }

    // Default: redirect to pricing/login page
    router.push(benefits.href);
  };

  if (variant === "inline") {
    return (
      <div className="flex items-center gap-2 text-sm">
        <Lock className="h-4 w-4 text-muted-foreground" />
        <span className="text-muted-foreground">
          {targetTier === "logged_in" ? "Sign in" : "Upgrade"} to unlock
        </span>
        <Button
          variant="link"
          size="sm"
          onClick={handleClick}
          disabled={loading}
          className="h-auto p-0"
        >
          {loading ? (
            <Loader2 className="h-3 w-3 animate-spin mr-1" />
          ) : null}
          {loading ? "Loading..." : benefits.cta}
          {!loading && <ArrowRight className="h-3 w-3 ml-1" />}
        </Button>
      </div>
    );
  }

  if (variant === "banner") {
    return (
      <div className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-primary" />
          <div>
            <span className="font-medium">
              {lockedFeatures.length > 0
                ? `Unlock ${lockedFeatures.length} more checks`
                : `Upgrade to ${benefits.name}`}
            </span>
            <span className="text-muted-foreground ml-2">
              {currentTier === "free"
                ? "Sign in for free to access more features"
                : "Get AI-powered insights and file generation"}
            </span>
          </div>
        </div>
        <Button onClick={handleClick} size="sm" disabled={loading}>
          {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
          {loading ? "Loading..." : benefits.cta}
        </Button>
      </div>
    );
  }

  // Default: card variant
  return (
    <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
      <CardContent className="py-6">
        <div className="flex items-start gap-4">
          <div className="rounded-full bg-primary/10 p-3">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <h3 className="font-semibold text-lg">
                {currentTier === "free"
                  ? "Sign in to unlock more checks"
                  : "Upgrade to Pro"}
              </h3>
              <p className="text-muted-foreground text-sm mt-1">
                {currentTier === "free"
                  ? "Create a free account to access additional AI-readiness checks and track your scan history."
                  : "Get comprehensive AI-powered analysis and file generation tools."}
              </p>
            </div>

            <ul className="space-y-2">
              {benefits.features.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                  {feature}
                </li>
              ))}
            </ul>

            <Button onClick={handleClick} className="mt-4" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {loading ? "Loading..." : benefits.cta}
              {!loading && <ArrowRight className="h-4 w-4 ml-2" />}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
