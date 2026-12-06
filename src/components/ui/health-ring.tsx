"use client";
import { motion } from "motion/react";
import { HEALTH_UI } from "@/lib/health-ui";
import { DURATION, EASE, useCountUp, usePrefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import type { Health } from "@/lib/types";

export function HealthRing({
  value,
  health,
  planned,
  size = 64,
  strokeWidth = 6,
  label,
  sublabel,
  glow = false,
  className,
}: {
  value: number;
  health: Health;
  planned?: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  glow?: boolean;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const clamped = Math.min(100, Math.max(0, Math.round(value || 0)));
  const count = useCountUp(clamped, { durationMs: DURATION.hero * 1000 });
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped / 100);
  const color = HEALTH_UI[health].color;

  // Optional planned benchmark tick on ring perimeter
  const plannedAngle =
    planned !== undefined
      ? ((Math.min(100, Math.max(0, planned)) / 100) * 360 - 90) * (Math.PI / 180)
      : null;
  const cx = size / 2;
  const cy = size / 2;
  const tickInner = r - strokeWidth * 0.55;
  const tickOuter = r + strokeWidth * 0.55;

  return (
    <div
      className={cn("relative inline-flex shrink-0 items-center justify-center rounded-full", glow && "live-ring-glow", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${clamped}% completion, ${HEALTH_UI[health].label}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 overflow-visible">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: reduced ? offset : circumference }}
          animate={{ strokeDashoffset: offset, stroke: color }}
          transition={{
            strokeDashoffset: {
              duration: reduced ? 0 : DURATION.hero,
              ease: EASE.emphasized,
            },
            stroke: {
              duration: reduced ? 0 : DURATION.base,
              ease: EASE.standard,
            },
          }}
        />
        {plannedAngle !== null && (
          <line
            x1={cx + Math.cos(plannedAngle + Math.PI / 2) * tickInner}
            y1={cy + Math.sin(plannedAngle + Math.PI / 2) * tickInner}
            x2={cx + Math.cos(plannedAngle + Math.PI / 2) * tickOuter}
            y2={cy + Math.sin(plannedAngle + Math.PI / 2) * tickOuter}
            stroke="var(--text-1)"
            strokeOpacity={0.75}
            strokeWidth={1.75}
            strokeLinecap="round"
          />
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span
          className={cn(
            "font-semibold tracking-tight text-text-1 tabular-nums",
            size >= 84 ? "text-lg" : size >= 60 ? "text-sm" : "text-xs"
          )}
        >
          {Math.round(count)}%
        </span>
        {sublabel && <span className="mt-0.5 text-[9px] uppercase tracking-wider text-text-3">{sublabel}</span>}
      </div>
    </div>
  );
}
