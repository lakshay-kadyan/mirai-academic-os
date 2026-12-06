"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { motion } from "motion/react";
import { HEALTH_UI } from "@/lib/health-ui";
import { DURATION, SPRING, useCountUp, usePrefersReducedMotion } from "@/lib/motion";
import type { Health } from "@/lib/types";

const axis = {
  stroke: "var(--chart-axis)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

function ChartTooltip({
  active,
  payload,
  label,
  unit = "",
}: {
  active?: boolean;
  payload?: { name?: string; value?: number | string; color?: string }[];
  label?: string;
  unit?: string;
}) {
  const reduced = usePrefersReducedMotion();
  if (!active || !payload?.length) return null;
  return (
    <motion.div
      initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0 } : SPRING}
      className="rounded-[var(--radius-md)] border border-line-strong bg-panel px-3 py-2 text-xs shadow-[var(--shadow-md)]"
    >
      {label && <p className="mb-1 font-semibold text-text-1">{label}</p>}
      <ul className="space-y-1">
        {payload.map((entry, idx) => (
          <li key={idx} className="flex items-center justify-between gap-4 text-text-2">
            <span className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color ?? "var(--accent)" }}
                aria-hidden
              />
              {entry.name}
            </span>
            <span className="font-semibold text-text-1 tabular-nums">
              {entry.value}
              {unit}
            </span>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

const tooltipWrapperStyle = (reduced: boolean) => ({
  transition: reduced ? "none" : "transform 180ms cubic-bezier(0.2, 0, 0, 1)",
  outline: "none",
});

export function HealthDonutInner({ counts }: { counts: Record<Health, number> }) {
  const reduced = usePrefersReducedMotion();
  const data = (Object.keys(counts) as Health[]).map((h) => ({
    health: h,
    name: HEALTH_UI[h].label,
    value: counts[h],
    color: HEALTH_UI[h].color,
  }));
  const total = data.reduce((s, d) => s + d.value, 0);
  const animatedTotal = useCountUp(total, { durationMs: DURATION.hero * 1000 });

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative h-36 w-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              innerRadius={44}
              outerRadius={64}
              paddingAngle={2.5}
              stroke="none"
              isAnimationActive={!reduced}
              animationDuration={Math.round(DURATION.hero * 1000)}
              animationEasing="ease-out"
            >
              {data.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              wrapperStyle={tooltipWrapperStyle(reduced)}
              content={<ChartTooltip />}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tracking-tight text-text-1 tabular-nums">
            {Math.round(animatedTotal)}
          </span>
          <span className="text-[10px] font-medium uppercase tracking-wider text-text-3">
            subjects
          </span>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-2 text-text-2">
            <span className="h-2 w-2 rounded-full" style={{ background: d.color }} aria-hidden />
            <span className="w-22 text-xs font-medium text-text-3">{d.name}</span>
            <span className="font-semibold text-text-1 tabular-nums">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface ProgressDatum {
  name: string;
  planned: number;
  actual: number;
  scope?: number;
}

export function PlannedVsActualInner({
  data,
  height = 260,
}: {
  data: ProgressDatum[];
  height?: number;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <div style={{ height }} role="img" aria-label="Planned versus actual syllabus completion by subject">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: -18, right: 6, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="name"
            {...axis}
            interval={0}
            tick={{ fontSize: 10, fill: "var(--chart-axis)" }}
          />
          <YAxis {...axis} domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} />
          <Tooltip
            cursor={{ fill: "var(--accent-soft)" }}
            wrapperStyle={tooltipWrapperStyle(reduced)}
            content={<ChartTooltip unit="%" />}
          />
          <Legend
            wrapperStyle={{ fontSize: 11, color: "var(--chart-axis)" }}
            iconType="circle"
          />
          <Bar
            dataKey="planned"
            name="Planned"
            fill="var(--chart-planned)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={!reduced}
            animationDuration={Math.round(DURATION.slow * 1000)}
            animationEasing="ease-out"
          />
          <Bar
            dataKey="actual"
            name="Actual"
            fill="var(--accent)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={!reduced}
            animationDuration={Math.round(DURATION.slow * 1000)}
            animationEasing="ease-out"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HorizontalBarsInner({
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
  const reduced = usePrefersReducedMotion();
  return (
    <div style={{ height }} role="img" aria-label="Bar chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
          <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
          <XAxis
            type="number"
            {...axis}
            domain={[0, 100]}
            unit={unit}
            tick={{ fontSize: 11, fill: "var(--chart-axis)" }}
          />
          <YAxis
            type="category"
            dataKey="name"
            {...axis}
            width={115}
            tick={{ fontSize: 11, fill: "var(--text-2)" }}
          />
          <Tooltip
            cursor={{ fill: "var(--accent-soft)" }}
            wrapperStyle={tooltipWrapperStyle(reduced)}
            content={<ChartTooltip unit={unit} />}
          />
          <Bar
            dataKey="value"
            name="Value"
            radius={[0, 4, 4, 0]}
            barSize={14}
            isAnimationActive={!reduced}
            animationDuration={Math.round(DURATION.slow * 1000)}
            animationEasing="ease-out"
          >
            {data.map((d, i) => (
              <Cell key={i} fill={d.color ?? color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PaceChartInner({
  data,
  height = 220,
}: {
  data: { week: string; actual: number; required: number }[];
  height?: number;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <div style={{ height }} role="img" aria-label="Weekly teaching hours versus required pace">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ left: -18, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="week" {...axis} tick={{ fontSize: 11, fill: "var(--chart-axis)" }} />
          <YAxis {...axis} unit="h" tick={{ fontSize: 11, fill: "var(--chart-axis)" }} />
          <Tooltip
            wrapperStyle={tooltipWrapperStyle(reduced)}
            content={<ChartTooltip unit="h" />}
          />
          <Legend
            wrapperStyle={{ fontSize: 11, color: "var(--chart-axis)" }}
            iconType="circle"
          />
          <Line
            dataKey="actual"
            name="Delivered h/wk"
            stroke="var(--accent)"
            strokeWidth={2}
            dot={{ r: 3, fill: "var(--accent)" }}
            activeDot={{ r: 5 }}
            isAnimationActive={!reduced}
            animationDuration={Math.round(DURATION.hero * 1000)}
            animationEasing="ease-out"
          />
          <Line
            dataKey="required"
            name="Required h/wk"
            stroke="var(--health-danger)"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            dot={false}
            isAnimationActive={!reduced}
            animationDuration={Math.round(DURATION.hero * 1000)}
            animationEasing="ease-out"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
