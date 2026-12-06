"use client";
import { useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { AlertCircle } from "lucide-react";
import { Card, EmptyState, HealthBadge, Pill, Progress, Stat } from "@/components/ui";
import { ExamReadinessGauge, HorizontalBars } from "@/components/ui/charts";
import { HEALTH_UI } from "@/lib/health-ui";
import { lessonPlanDates, unitsOf } from "@/lib/engine";
import { SPRING, Stagger, StaggerItem, usePrefersReducedMotion } from "@/lib/motion";
import { useScopedSubjects, useStore } from "@/lib/store";
import { cn, diffDays, fmtDate, round } from "@/lib/utils";
import { topicAccuracy } from "./helpers";
import { todayISO } from "@/lib/clock";

export function ReadinessPage() {
  const items = useScopedSubjects();
  const { state } = useStore();
  const reduced = usePrefersReducedMotion();
  const [id, setId] = useState(
    items.find((i) => i.subject.id === "s-chem")?.subject.id ?? items[0]?.subject.id
  );
  const cur = items.find((i) => i.subject.id === id) ?? items[0];
  if (!cur) {
    return (
      <Card>
        <EmptyState title="No enrolled subjects" />
      </Card>
    );
  }
  const { subject: s, m } = cur;
  const acc = topicAccuracy(state.attempts);
  const plan = lessonPlanDates(s, state.holidays);
  const units = unitsOf(s.topics);
  const attention = s.topics
    .map((t) => {
      const a = acc[`${s.id}:${t.id}`];
      const late = t.pct < 100 && (diffDays(plan[t.id], todayISO()) ?? 0) > 0;
      const weak = t.pct > 0 && a && a.total >= 1 && a.right / a.total < 0.7;
      const untested = t.pct >= 100 && !a;
      const reason = late
        ? `Behind plan (due ${fmtDate(plan[t.id])})`
        : weak
          ? `Practice accuracy ${Math.round((a.right / a.total) * 100)}%`
          : untested
            ? "Taught but not practised yet"
            : null;
      return reason ? { t, reason, tone: late || weak ? ("red" as const) : ("amber" as const) } : null;
    })
    .filter((x): x is NonNullable<typeof x> => !!x);

  const weakCount = attention.filter(
    (a) => a.tone === "red" && a.reason.startsWith("Practice")
  ).length;
  const studyHours = round(
    weakCount * 1.5 + attention.filter((a) => a.reason.startsWith("Taught")).length * 0.5,
    1
  );

  return (
    <div className="space-y-5">
      <LayoutGroup id="student-readiness-tabs">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Subject">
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
                    layoutId="student-readiness-pill"
                    transition={reduced ? { duration: 0 } : SPRING}
                    className="absolute inset-0 rounded-[var(--radius-md)] border border-[var(--accent-ring)] bg-accent-soft"
                    aria-hidden
                  />
                )}
                <span
                  className={cn("relative z-10 h-2 w-2 rounded-full", HEALTH_UI[i.m.health].dotStyle)}
                  aria-hidden
                />
                <span className="relative z-10">{i.subject.name}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Exam-scope completion"
          value={`${m.scopeCoveragePct}%`}
          hint="Of exam topics taught"
        />
        <Stat
          label="Teaching hours remaining"
          value={`${m.remainingHours}h`}
          hint="Class time still needed"
        />
        <Stat
          label="Suggested self-study"
          value={`${studyHours}h`}
          hint="Weak or unpractised topics"
        />
        <Stat
          label="Exam date"
          value={fmtDate(s.examDate)}
          hint={`${m.daysToExam ?? "—"} days to go`}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card
          className="lg:col-span-3"
          title="Unit-by-unit syllabus coverage"
          action={<HealthBadge health={m.health} />}
        >
          <HorizontalBars
            data={units.map((u) => ({
              name: u.unit.length > 16 ? u.unit.slice(0, 15) + "…" : u.unit,
              value: u.pct,
              color: HEALTH_UI[m.health].color,
            }))}
            height={Math.max(160, units.length * 56)}
          />
        </Card>

        <Card className="lg:col-span-2" title="Exam readiness gauge">
          <div className="space-y-5">
            <ExamReadinessGauge
              value={m.scopeCoveragePct}
              health={m.health}
              label="Exam scope taught"
            />
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-text-2">Syllabus taught</span>
                  <span className="font-semibold text-text-1 tabular-nums">{m.completionPct}%</span>
                </div>
                <Progress
                  value={m.completionPct}
                  planned={m.plannedProgressPct}
                  color={HEALTH_UI[m.health].color}
                  label="Syllabus taught"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-text-2">Exam scope covered</span>
                  <span className="font-semibold text-text-1 tabular-nums">
                    {m.scopeCoveragePct}%
                  </span>
                </div>
                <Progress value={m.scopeCoveragePct} label="Exam scope covered" />
              </div>
              <p className="text-[11px] leading-relaxed text-text-3">
                The bar marker shows where the lesson plan expects the class to be today (
                {m.plannedProgressPct}%).
              </p>
            </div>
          </div>
        </Card>
      </div>

      <Card
        pad={false}
        title="Topics requiring attention"
        subtitle="Behind plan, low practice accuracy, or not yet practised"
      >
        {attention.length === 0 ? (
          <EmptyState title="Nothing needs attention" hint="You're on top of this subject." />
        ) : (
          <Stagger>
            <ul className="divide-y divide-line">
              {attention.map(({ t, reason, tone }, idx) => (
                <li key={t.id}>
                  <StaggerItem index={idx} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="flex items-center gap-2 text-sm font-medium text-text-1">
                      <AlertCircle
                        className={cn(
                          "h-4 w-4 shrink-0",
                          tone === "red"
                            ? "text-[var(--health-danger)]"
                            : "text-[var(--health-tight)]"
                        )}
                        strokeWidth={1.75}
                      />
                      <span>
                        {t.name}{" "}
                        <span className="text-[11px] font-normal text-text-3">{t.unit}</span>
                      </span>
                    </span>
                    <Pill tone={tone}>{reason}</Pill>
                  </StaggerItem>
                </li>
              ))}
            </ul>
          </Stagger>
        )}
      </Card>
    </div>
  );
}
