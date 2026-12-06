"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { Mic } from "lucide-react";
import { Button, Card, HealthBadge, HealthRing, Pill, Progress, Stat, Tabs } from "@/components/ui";
import { HEALTH_UI } from "@/lib/health-ui";
import { SPRING, usePrefersReducedMotion } from "@/lib/motion";
import { lessonPlanDates, unitsOf } from "@/lib/engine";
import { useScopedSubjects, useStore } from "@/lib/store";
import { cn, diffDays, fmtDate } from "@/lib/utils";
import { todayISO } from "@/lib/clock";

export function MySubjectsPage() {
  const items = useScopedSubjects();
  const { state } = useStore();
  const reduced = usePrefersReducedMotion();
  const params = useSearchParams();
  const [id, setId] = useState(params.get("subject") ?? items[0]?.subject.id ?? "");
  const [tab, setTab] = useState<"topics" | "plan">("topics");
  const cur = items.find((i) => i.subject.id === id) ?? items[0];
  const plan = useMemo(
    () => (cur ? lessonPlanDates(cur.subject, state.holidays) : {}),
    [cur, state.holidays]
  );

  if (!cur) {
    return (
      <Card>
        <p className="text-sm text-text-3">No subjects assigned.</p>
      </Card>
    );
  }
  const { subject: s, m } = cur;

  return (
    <div className="space-y-5">
      <LayoutGroup id="faculty-subjects-tabs">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Subjects">
          {items.map((i) => {
            const active = i.subject.id === s.id;
            return (
              <button
                key={i.subject.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setId(i.subject.id)}
                className={cn(
                  "relative flex items-center gap-2 rounded-[var(--radius-md)] border px-3 py-1.5 text-sm font-medium transition-colors duration-[var(--dur-instant)]",
                  active
                    ? "border-transparent text-text-1"
                    : "border-line bg-panel text-text-3 hover:border-line-strong hover:text-text-1"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="faculty-subject-pill"
                    transition={reduced ? { duration: 0 } : SPRING}
                    className="absolute inset-0 rounded-[var(--radius-md)] border border-[var(--accent-ring)] bg-accent-soft"
                    aria-hidden
                  />
                )}
                <span
                  className={cn("relative z-10 h-2 w-2 rounded-full", HEALTH_UI[i.m.health].dotStyle)}
                  aria-hidden
                />
                <span className="relative z-10">
                  {i.subject.name} <span className="text-xs text-text-3">{i.subject.code}</span>
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Completion" value={`${m.completionPct}%`} hint={`Plan ${m.plannedProgressPct}%`} />
        <Stat
          label="Remaining hours"
          value={`${m.remainingHours}h`}
          hint={`${m.availableHours}h scheduled`}
        />
        <Stat label="Buffer ratio" value={m.bufferRatio?.toFixed(2) ?? "—"} />
        <div className="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-line bg-panel p-4 shadow-[var(--shadow-sm)]">
          <div className="flex items-center gap-3">
            <HealthRing value={m.completionPct} health={m.health} size={48} strokeWidth={5} />
            <div>
              <p className="text-xs font-medium text-text-3">Health</p>
              <div className="mt-1">
                <HealthBadge health={m.health} />
              </div>
            </div>
          </div>
          <Link href={`/app/faculty/log?subject=${s.id}`}>
            <Button variant="primary" size="sm">
              <Mic className="h-3.5 w-3.5" strokeWidth={1.75} />
              Log
            </Button>
          </Link>
        </div>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "topics", label: "Topic list" },
          { id: "plan", label: "Lesson plan" },
        ]}
      />

      {tab === "topics" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {unitsOf(s.topics).map((u) => (
            <Card key={u.unit} title={u.unit} subtitle={`${u.covered}/${u.planned}h · ${u.pct}%`}>
              <ul className="space-y-3">
                {u.topics.map((t) => (
                  <li key={t.id}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium text-text-1">{t.name}</span>
                      <span className="text-xs tabular-nums text-text-3">
                        {t.pct}% · {t.plannedHours}h
                      </span>
                    </div>
                    <Progress value={t.pct} color={HEALTH_UI[m.health].color} label={t.name} />
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      ) : (
        <Card
          pad={false}
          title="Lesson plan"
          subtitle="Planned date comes from your timetable slots and holidays, in syllabus order."
        >
          <ul className="divide-y divide-line">
            {s.topics.map((t) => {
              const late = t.pct < 100 && (diffDays(plan[t.id], todayISO()) ?? 0) > 0;
              return (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <span className="min-w-0">
                    <span className="font-medium text-text-1">{t.name}</span>
                    <span className="block text-[11px] text-text-3">
                      {t.unit} · {t.plannedHours}h
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      className={cn(
                        "text-xs tabular-nums",
                        late ? "font-medium text-[var(--health-danger-text)]" : "text-text-3"
                      )}
                    >
                      {fmtDate(plan[t.id])}
                    </span>
                    {t.pct >= 100 ? (
                      <Pill tone="green">Done</Pill>
                    ) : late ? (
                      <Pill tone="red">Overdue</Pill>
                    ) : t.pct > 0 ? (
                      <Pill tone="indigo">{t.pct}%</Pill>
                    ) : (
                      <Pill>Planned</Pill>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
