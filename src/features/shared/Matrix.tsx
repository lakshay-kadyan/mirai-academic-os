"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Download, LayoutGrid, Table2 } from "lucide-react";
import { motion } from "motion/react";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Button, HealthBadge, Progress, Select, Tooltip } from "@/components/ui";
import { subjectHref } from "@/components/shell/nav";
import { HEALTH_UI } from "@/lib/health-ui";
import { todayISO } from "@/lib/clock";
import { DURATION, EASE, STAGGER_CAP, STAGGER_STEP, usePrefersReducedMotion } from "@/lib/motion";
import { useStore } from "@/lib/store";
import type { Health, Role } from "@/lib/types";
import { cn, diffDays, downloadCSV, fmtDate } from "@/lib/utils";
import type { Item } from "./insights";

export function CourseHealthMatrix({
  items,
  role,
  pageSize = 8,
}: {
  items: Item[];
  role: Role;
  pageSize?: number;
}) {
  const { state } = useStore();
  const reduced = usePrefersReducedMotion();
  const [batch, setBatch] = useState("all");
  const [health, setHealth] = useState<"all" | Health>("all");
  const [view, setView] = useState<"both" | "table" | "grid">("both");

  const batches = useMemo(
    () => state.batches.filter((b) => items.some((i) => i.subject.batchId === b.id)),
    [state.batches, items]
  );

  const rows = useMemo(
    () =>
      items
        .filter(
          (i) =>
            (batch === "all" || i.subject.batchId === batch) &&
            (health === "all" || i.m.health === health)
        )
        .map((i) => ({ ...i, id: i.subject.id })),
    [items, batch, health]
  );

  const fac = (id: string) => state.faculty.find((f) => f.id === id)?.name ?? "Unassigned";
  const bat = (id: string) => state.batches.find((b) => b.id === id)?.name ?? "";
  const today = todayISO();

  const cols: Column<(typeof rows)[number]>[] = [
    {
      key: "subject",
      header: "Subject",
      sort: (r) => r.subject.name,
      render: (r) => (
        <Link href={subjectHref(role, r.subject.id)} className="group block">
          <span className="font-semibold text-text-1 transition-colors group-hover:text-accent-text">
            {r.subject.name}
          </span>
          <span className="block text-[11px] text-text-3">
            {r.subject.code} · {bat(r.subject.batchId)}
          </span>
        </Link>
      ),
    },
    {
      key: "faculty",
      header: "Faculty",
      sort: (r) => fac(r.subject.facultyId),
      render: (r) => <span className="text-text-2">{fac(r.subject.facultyId)}</span>,
    },
    {
      key: "progress",
      header: "Planned vs actual",
      sort: (r) => r.m.completionPct,
      className: "min-w-[155px]",
      render: (r) => (
        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] tabular-nums">
            <span className="font-semibold text-text-1">{r.m.completionPct}%</span>
            <span className="text-text-3">plan {r.m.plannedProgressPct}%</span>
          </div>
          <Progress
            value={r.m.completionPct}
            planned={r.m.plannedProgressPct}
            color={HEALTH_UI[r.m.health].color}
            label={`${r.subject.name} completion`}
          />
        </div>
      ),
    },
    {
      key: "hours",
      header: "Hours P / C / R / A",
      className: "whitespace-nowrap tabular-nums",
      render: (r) => (
        <Tooltip text="Planned / Covered / Remaining / Available before target date">
          <span className="text-text-3">
            {r.m.plannedHours} / {r.m.coveredHours} /{" "}
            <b className="font-semibold text-text-1">{r.m.remainingHours}</b> / {r.m.availableHours}
          </span>
        </Tooltip>
      ),
    },
    {
      key: "buffer",
      header: "Buffer",
      align: "right",
      sort: (r) => r.m.bufferRatio ?? 99,
      render: (r) => (
        <span
          className={cn(
            "tabular-nums",
            r.m.health === "COMPLETE" ? "text-text-3" : "font-semibold text-text-1"
          )}
        >
          {r.m.bufferRatio === null ? "—" : r.m.bufferRatio.toFixed(2)}
        </span>
      ),
    },
    {
      key: "predicted",
      header: "Predicted finish",
      sort: (r) => r.m.predictedCompletion ?? "9999",
      className: "whitespace-nowrap",
      render: (r) =>
        r.m.health === "COMPLETE" ? (
          <span className="text-text-3">Done</span>
        ) : (
          <Tooltip text={`Target ${fmtDate(r.subject.targetDate)}`}>
            <span
              className={cn(
                "tabular-nums",
                r.m.predictedLate ? "font-medium text-[var(--health-danger-text)]" : "text-text-2"
              )}
            >
              {fmtDate(r.m.predictedCompletion)}
            </span>
          </Tooltip>
        ),
    },
    {
      key: "status",
      header: "Status",
      sort: (r) => r.m.health,
      render: (r) => <HealthBadge health={r.m.health} />,
    },
  ];

  const colsCount = 4;

  return (
    <div>
      {view !== "table" && rows.length > 0 && (
        <div className="border-b border-line p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-text-3">
              Runway heatmap — hover any course to inspect days left vs days needed at current pace
            </p>
            <div className="flex items-center gap-1 rounded-[var(--radius-md)] border border-line bg-panel-2 p-0.5 text-xs">
              {(
                [
                  ["both", "Split"],
                  ["grid", "Heatmap"],
                  ["table", "Table"],
                ] as const
              ).map(([mode, lbl]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setView(mode)}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 font-medium transition-colors",
                    view === mode
                      ? "bg-panel text-text-1 shadow-[var(--shadow-sm)]"
                      : "text-text-3 hover:text-text-1"
                  )}
                >
                  {mode === "table" ? (
                    <Table2 className="h-3 w-3" strokeWidth={1.75} />
                  ) : mode === "grid" ? (
                    <LayoutGrid className="h-3 w-3" strokeWidth={1.75} />
                  ) : null}
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {rows.slice(0, 12).map((r, i) => {
              const ui = HEALTH_UI[r.m.health];
              const rowIdx = Math.floor(i / colsCount);
              const colIdx = i % colsCount;
              const diag = Math.min(rowIdx + colIdx, STAGGER_CAP);
              const daysLeft = Math.max(0, diffDays(today, r.subject.targetDate) ?? r.m.daysToExam ?? 0);
              const daysNeeded =
                r.m.health === "COMPLETE"
                  ? 0
                  : r.m.currentPace > 0
                    ? Math.ceil((r.m.remainingHours / r.m.currentPace) * 7)
                    : null;
              const tipText =
                r.m.health === "COMPLETE"
                  ? "Syllabus complete before target date"
                  : `Runway: ${daysLeft}d left vs ${
                      daysNeeded === null ? "no active pace" : `${daysNeeded}d needed`
                    }`;

              return (
                <motion.div
                  key={r.id}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: reduced ? DURATION.instant : DURATION.base,
                    delay: reduced ? 0 : diag * STAGGER_STEP,
                    ease: EASE.standard,
                  }}
                >
                  <Tooltip text={tipText} className="w-full">
                    <Link
                      href={subjectHref(role, r.subject.id)}
                      style={{
                        backgroundColor: ui.badgeStyle.backgroundColor,
                        boxShadow: ui.badgeStyle.boxShadow,
                      }}
                      className="flex w-full flex-col justify-between rounded-[var(--radius-md)] p-3 transition-[transform,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-text-1">
                            {r.subject.name}
                          </p>
                          <p className="truncate text-[10px] text-text-3">
                            {r.subject.code} · {bat(r.subject.batchId)}
                          </p>
                        </div>
                        <span
                          className="shrink-0 text-xs font-semibold tabular-nums"
                          style={{ color: ui.badgeStyle.color }}
                        >
                          {r.m.completionPct}%
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px] text-text-2">
                        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: ui.badgeStyle.color }}>
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              ui.dotStyle,
                              r.m.health === "DANGER" && "danger-pulse"
                            )}
                            aria-hidden
                          />
                          {ui.label}
                        </span>
                        <span className="tabular-nums text-text-3">
                          {daysLeft}d left · {daysNeeded === null ? "—" : `${daysNeeded}d req`}
                        </span>
                      </div>
                    </Link>
                  </Tooltip>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {view !== "grid" && (
        <DataTable
          rows={rows}
          columns={cols}
          pageSize={pageSize}
          searchText={(r) => `${r.subject.name} ${r.subject.code} ${fac(r.subject.facultyId)}`}
          rowLabel={(r) => `Open ${r.subject.name}`}
          toolbar={
            <>
              {view === "table" && (
                <Button size="sm" variant="ghost" onClick={() => setView("both")}>
                  <LayoutGrid className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Heatmap
                </Button>
              )}
              <Select
                aria-label="Filter by batch"
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
                className="h-9 w-auto py-0"
              >
                <option value="all">All batches</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by status"
                value={health}
                onChange={(e) => setHealth(e.target.value as "all" | Health)}
                className="h-9 w-auto py-0"
              >
                <option value="all">All statuses</option>
                {(Object.keys(HEALTH_UI) as Health[]).map((h) => (
                  <option key={h} value={h}>
                    {HEALTH_UI[h].label}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                onClick={() =>
                  downloadCSV(
                    "course-health.csv",
                    rows.map((r) => ({
                      Subject: r.subject.name,
                      Code: r.subject.code,
                      Batch: bat(r.subject.batchId),
                      Faculty: fac(r.subject.facultyId),
                      "Completion %": r.m.completionPct,
                      "Planned h": r.m.plannedHours,
                      "Covered h": r.m.coveredHours,
                      "Remaining h": r.m.remainingHours,
                      "Available h": r.m.availableHours,
                      Buffer: r.m.bufferRatio ?? "",
                      Predicted: r.m.predictedCompletion ?? "",
                      Status: HEALTH_UI[r.m.health].label,
                    }))
                  )
                }
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                Export
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
