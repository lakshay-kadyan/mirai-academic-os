"use client";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { ChartSkeleton } from "@/components/ui";
import { HEALTH_UI } from "@/lib/health-ui";
import { DURATION, EASE, useCountUp, usePrefersReducedMotion } from "@/lib/motion";
import type { Health } from "@/lib/types";
import type { ProgressDatum } from "./charts-inner";

export type { ProgressDatum };

const HealthDonutDynamic = dynamic(
  () => import("./charts-inner").then((m) => m.HealthDonutInner),
  { ssr: false, loading: () => <ChartSkeleton height={144} /> }
);

const PlannedVsActualDynamic = dynamic(
  () => import("./charts-inner").then((m) => m.PlannedVsActualInner),
  { ssr: false, loading: () => <ChartSkeleton height={260} /> }
);

const HorizontalBarsDynamic = dynamic(
  () => import("./charts-inner").then((m) => m.HorizontalBarsInner),
  { ssr: false, loading: () => <ChartSkeleton height={220} /> }
);

const PaceChartDynamic = dynamic(
  () => import("./charts-inner").then((m) => m.PaceChartInner),
  { ssr: false, loading: () => <ChartSkeleton height={220} /> }
);

export function HealthDonut({ counts }: { counts: Record<Health, number> }) {
  return <HealthDonutDynamic counts={counts} />;
}

export function PlannedVsActual({
  data,
  height = 260,
}: {
  data: ProgressDatum[];
  height?: number;
}) {
  return <PlannedVsActualDynamic data={data} height={height} />;
}

export function HorizontalBars({
  data,
  height = 240,
  color = "var(--accent)",
  unit = "%",
}: {
  data: { name: string; value: number; color?: string }[];
  height?: number;
  color?: string;
  unit?: string;
}) {
  return <HorizontalBarsDynamic data={data} height={height} color={color} unit={unit} />;
}

export function PaceChart({
  data,
  height = 220,
}: {
  data: { week: string; actual: number; required: number }[];
  height?: number;
}) {
  return <PaceChartDynamic data={data} height={height} />;
}

/** Semi-circular gauge for student exam readiness. */
export function ExamReadinessGauge({
  value,
  health,
  label = "Exam scope readiness",
}: {
  value: number;
  health: Health;
  label?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const clamped = Math.min(100, Math.max(0, Math.round(value || 0)));
  const count = useCountUp(clamped, { durationMs: DURATION.hero * 1000 });
  const r = 64;
  const arcLen = Math.PI * r;
  const offset = arcLen * (1 - clamped / 100);
  const color = HEALTH_UI[health].color;

  return (
    <div className="flex flex-col items-center">
      <div className="relative h-24 w-40">
        <svg
          viewBox="0 0 160 92"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label={`${label}: ${clamped}%`}
        >
          <path
            d="M 16 80 A 64 64 0 0 1 144 80"
            fill="none"
            stroke="var(--surface-3)"
            strokeWidth={10}
            strokeLinecap="round"
          />
          <motion.path
            d="M 16 80 A 64 64 0 0 1 144 80"
            fill="none"
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={arcLen}
            initial={{ strokeDashoffset: reduced ? offset : arcLen }}
            animate={{ strokeDashoffset: offset, stroke: color }}
            transition={{
              strokeDashoffset: { duration: reduced ? 0 : DURATION.hero, ease: EASE.emphasized },
              stroke: { duration: reduced ? 0 : DURATION.base },
            }}
          />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-1 flex flex-col items-center">
          <span className="text-2xl font-semibold tracking-tight text-text-1 tabular-nums">
            {Math.round(count)}%
          </span>
          <span className="text-[11px] font-medium text-text-3">{label}</span>
        </div>
      </div>
    </div>
  );
}
