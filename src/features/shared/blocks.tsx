"use client";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowRight,
  CalendarX2,
  Clock,
  Gauge,
  Hourglass,
  ShieldAlert,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { Card, Pill } from "@/components/ui";
import { subjectHref } from "@/components/shell/nav";
import { Stagger, StaggerItem } from "@/lib/motion";
import type { Role } from "@/lib/types";
import { WARNING_LABEL, type Warning, type WeeklyReport } from "./insights";
import { cn } from "@/lib/utils";

const ICON = {
  overdue: Clock,
  missed: CalendarX2,
  pace: Gauge,
  hours: Hourglass,
  exam: AlertOctagon,
  pending: TriangleAlert,
};

export function WarningFeed({
  warnings,
  role,
  limit,
  more,
}: {
  warnings: Warning[];
  role: Role;
  limit?: number;
  more?: string;
}) {
  const list = limit ? warnings.slice(0, limit) : warnings;
  if (!list.length) {
    return (
      <div className="flex items-center gap-2 px-4 py-8 text-sm text-text-3">
        <ShieldAlert className="h-4 w-4 text-[var(--health-on-track)]" strokeWidth={1.75} />
        No active warnings in scope.
      </div>
    );
  }
  return (
    <Stagger>
      <ul className="divide-y divide-line">
        {list.map((w, idx) => {
          const I = ICON[w.kind];
          return (
            <li key={w.id}>
              <StaggerItem index={idx}>
                <Link
                  href={subjectHref(role, w.subjectId)}
                  className="flex items-start gap-3 px-4 py-3 transition-colors duration-[var(--dur-instant)] hover:bg-panel-2/60"
                >
                  <span
                    className={cn(
                      "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-[var(--radius-md)]",
                      w.severity === "high"
                        ? "bg-[var(--health-danger-bg)] text-[var(--health-danger-text)]"
                        : "bg-[var(--health-tight-bg)] text-[var(--health-tight-text)]"
                    )}
                  >
                    <I className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-text-1">{w.title}</span>
                    <span className="mt-0.5 block text-xs text-text-3">{w.detail}</span>
                  </span>
                  <Pill tone={w.severity === "high" ? "red" : "amber"}>
                    {WARNING_LABEL[w.kind]}
                  </Pill>
                </Link>
              </StaggerItem>
            </li>
          );
        })}
        {more && warnings.length > (limit ?? 0) && (
          <li>
            <Link
              href={more}
              className="flex items-center justify-center gap-1 px-4 py-2.5 text-xs font-medium text-accent-text hover:underline"
            >
              View all {warnings.length} warnings
              <ArrowRight className="h-3 w-3" strokeWidth={1.75} />
            </Link>
          </li>
        )}
      </ul>
    </Stagger>
  );
}

export function ReportWidget({ report, href }: { report: WeeklyReport; href?: string }) {
  return (
    <Card
      className="border-[var(--accent-ring)] bg-panel"
      title={
        <span className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
          Weekly Academic Report
        </span>
      }
      subtitle="Deterministic summary derived from syllabus, timetable, and session telemetry."
      action={
        href ? (
          <Link href={href} className="text-xs font-medium text-accent-text hover:underline">
            Full report
          </Link>
        ) : undefined
      }
    >
      <p className="text-sm leading-relaxed text-text-1">{report.headline}</p>
      {report.recommendations.length > 0 && (
        <ul className="mt-4 space-y-2">
          {report.recommendations.slice(0, 3).map((r) => (
            <li
              key={r.subjectId}
              className="rounded-[var(--radius-md)] border border-line bg-panel-2 p-2.5 text-xs leading-relaxed text-text-2"
            >
              <b className="font-semibold text-text-1">{r.subject}.</b> {r.text}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
