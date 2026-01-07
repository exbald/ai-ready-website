"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useCustomer } from "autumn-js/react";
import { Check, Zap, Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: 0,
    description: "Get started with basic AI-readiness scanning",
    icon: Zap,
    features: [
      "5 scans per month",
      "3 basic checks",
      "Heading structure analysis",
      "Metadata quality check",
      "Robots.txt validation",
    ],
    cta: "Get Started",
    popular: false,
  },
  {
    id: "pro",
    name: "Pro",
    price: 19,
    description: "Comprehensive analysis for growing websites",
    icon: Crown,
    features: [
      "100 scans per month",
      "All 8 AI-readiness checks",
      "Advanced readability analysis",
      "Semantic HTML validation",
      "Accessibility checks",
      "Sitemap analysis",
      "LLMs.txt detection",
      "AI-powered insights",
      "Generate llms.txt files",
      "Schema.org recommendations",
      "Priority support",
    ],
    cta: "Upgrade to Pro",
    popular: true,
  },
];

export default function PricingPage() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const { attach, customer, isLoading } = useCustomer();
  const [loading, setLoading] = useState<string | null>(null);

  const handleSelectPlan = async (planId: string) => {
    // Free plan - just redirect to home
    if (planId === "free") {
      if (!session) {
        router.push("/register");
      } else {
        router.push("/");
      }
      return;
    }

    // Paid plan - need to be logged in
    if (!session) {
      router.push("/login?redirect=/pricing");
      return;
    }

    setLoading(planId);

    try {
      const result = await attach({
        productId: planId,
        successUrl: `${window.location.origin}/dashboard?upgraded=true`,
      });

      if (result.error) {
        console.error("Checkout error:", result.error);
        return;
      }

      // If no checkout URL, product was attached (e.g., already subscribed)
      // The attach function returns AttachResult which has checkout_url
      const data = result.data as { checkout_url?: string } | null;
      if (!data?.checkout_url) {
        router.push("/dashboard");
      }
      // Otherwise, Autumn handles the redirect to Stripe checkout
    } catch (error) {
      console.error("Failed to initiate checkout:", error);
    } finally {
      setLoading(null);
    }
  };

  // Check if user is already on pro plan
  const isPro = customer?.products?.some(
    (p) => p.id === "pro" && p.status === "active"
  );

  return (
    <div className="container py-12 md:py-20">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold tracking-tight mb-4">
          Simple, Transparent Pricing
        </h1>
        <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
          Choose the plan that fits your needs. Start free, upgrade when you
          need more power.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
        {PLANS.map((plan) => {
          const Icon = plan.icon;
          const isCurrentPlan =
            (plan.id === "free" && !isPro) || (plan.id === "pro" && isPro);

          return (
            <Card
              key={plan.id}
              className={`relative ${
                plan.popular
                  ? "border-primary shadow-lg scale-105"
                  : "border-border"
              }`}
            >
              {plan.popular && (
                <Badge className="absolute -top-3 left-1/2 -translate-x-1/2">
                  Most Popular
                </Badge>
              )}
              <CardHeader>
                <div className="flex items-center gap-3 mb-2">
                  <div
                    className={`p-2 rounded-lg ${
                      plan.popular
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-2xl">{plan.name}</CardTitle>
                </div>
                <CardDescription>{plan.description}</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold">${plan.price}</span>
                  {plan.price > 0 && (
                    <span className="text-muted-foreground">/month</span>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3">
                      <Check className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  variant={plan.popular ? "default" : "outline"}
                  size="lg"
                  onClick={() => handleSelectPlan(plan.id)}
                  disabled={loading === plan.id || isLoading || isCurrentPlan}
                >
                  {loading === plan.id ? (
                    "Loading..."
                  ) : isCurrentPlan ? (
                    "Current Plan"
                  ) : (
                    plan.cta
                  )}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <div className="mt-16 text-center">
        <h2 className="text-2xl font-bold mb-4">Frequently Asked Questions</h2>
        <div className="max-w-2xl mx-auto space-y-6 text-left">
          <div>
            <h3 className="font-semibold mb-2">
              What happens when I reach my scan limit?
            </h3>
            <p className="text-muted-foreground">
              You&apos;ll be prompted to upgrade your plan. Your existing scans and
              results remain accessible.
            </p>
          </div>
          <div>
            <h3 className="font-semibold mb-2">Can I cancel anytime?</h3>
            <p className="text-muted-foreground">
              Yes, you can cancel your subscription at any time. You&apos;ll
              retain access until the end of your billing period.
            </p>
          </div>
          <div>
            <h3 className="font-semibold mb-2">
              Do unused scans roll over?
            </h3>
            <p className="text-muted-foreground">
              No, scan limits reset at the beginning of each billing cycle.
            </p>
          </div>
          <div>
            <h3 className="font-semibold mb-2">
              What payment methods do you accept?
            </h3>
            <p className="text-muted-foreground">
              We accept all major credit cards through Stripe, including Visa,
              Mastercard, and American Express.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
