"use client";

import { useEffect, useState } from "react";
import { getGradeFromScore } from "@/lib/scanner/score-calculator";
import { cn } from "@/lib/utils";

interface ScoreGaugeProps {
  score: number;
  size?: "sm" | "md" | "lg";
  showGrade?: boolean;
  animated?: boolean;
  className?: string;
}

export function ScoreGauge({
  score,
  size = "md",
  showGrade = true,
  animated = true,
  className,
}: ScoreGaugeProps) {
  const [displayScore, setDisplayScore] = useState(animated ? 0 : score);

  useEffect(() => {
    if (!animated) {
      setDisplayScore(score);
      return;
    }

    // Animate score from 0 to actual value
    const duration = 1000; // 1 second
    const steps = 30;
    const stepDuration = duration / steps;
    const increment = score / steps;

    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      if (currentStep >= steps) {
        setDisplayScore(score);
        clearInterval(interval);
      } else {
        setDisplayScore(Math.round(increment * currentStep));
      }
    }, stepDuration);

    return () => clearInterval(interval);
  }, [score, animated]);

  const sizes = {
    sm: { diameter: 80, strokeWidth: 6, fontSize: "text-lg" },
    md: { diameter: 140, strokeWidth: 10, fontSize: "text-3xl" },
    lg: { diameter: 180, strokeWidth: 12, fontSize: "text-4xl" },
  };

  const { diameter, strokeWidth, fontSize } = sizes[size];
  const radius = (diameter - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (displayScore / 100) * circumference;

  const grade = getGradeFromScore(score);

  const colorClasses = {
    green: { stroke: "stroke-green-500", text: "text-green-500" },
    yellow: { stroke: "stroke-yellow-500", text: "text-yellow-500" },
    orange: { stroke: "stroke-orange-500", text: "text-orange-500" },
    red: { stroke: "stroke-red-500", text: "text-red-500" },
  } as const;

  const colorKey = grade.color as keyof typeof colorClasses;
  const colors = colorClasses[colorKey] ?? colorClasses.green;

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div className="relative inline-flex items-center justify-center">
        <svg
          width={diameter}
          height={diameter}
          className="-rotate-90"
          aria-hidden="true"
        >
          {/* Background circle */}
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="stroke-muted"
          />
          {/* Progress circle */}
          <circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className={cn(colors.stroke, "transition-all duration-1000")}
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className={cn("font-bold", fontSize)}>{displayScore}</span>
          {showGrade && size !== "sm" && (
            <span className={cn("text-xs font-medium", colors.text)}>
              {grade.label}
            </span>
          )}
        </div>
      </div>
      {showGrade && (
        <div className="text-center">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium",
              grade.color === "green" && "bg-green-100 text-green-700",
              grade.color === "yellow" && "bg-yellow-100 text-yellow-700",
              grade.color === "orange" && "bg-orange-100 text-orange-700",
              grade.color === "red" && "bg-red-100 text-red-700"
            )}
          >
            Grade {grade.grade}
          </span>
        </div>
      )}
    </div>
  );
}
