"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, BookCheck, CalendarDays, FlaskConical } from "lucide-react";
import {
  Card,
  EmptyState,
  HealthBadge,
  HealthRing,
  Pill,
  useToast,
} from "@/components/ui";
import { lessonPlanDates } from "@/lib/engine";
import { DURATION, EASE, Stagger, StaggerItem, usePrefersReducedMotion } from "@/lib/motion";
import { useScopedSubjects, useStore } from "@/lib/store";
import { cn, DAY_NAMES, fmtDate, weekday } from "@/lib/utils";
import { topicName } from "./helpers";
import { todayISO, nowHHMM } from "@/lib/clock";
import { useNow } from "@/lib/use-now";

const endT = (start: string, h: number) => {
  const [a, b] = start.split(":").map(Number);
  const t = a * 60 + b + h * 60;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

export function StudentOverview() {
  useNow();
  const items = useScopedSubjects();
  const { state } = useStore();
  const reduced = usePrefersReducedMotion();
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);

  const ids = useMemo(() => new Set(items.map((i) => i.subject.id)), [items]);
  const todayDate = todayISO();
  const wd = weekday(todayDate);
  const holiday = state.holidays.some(
    (h) => h.date === todayDate && (h.campusId === "all" || h.campusId === "blr")
  );

  const today = items
    .flatMap(({ subject: s }) =>
      s.slots
        .filter((x) => x.day % 7 === wd && !holiday)
        .map((x) => ({
          id: s.id + x.id,
          s,
          start: x.start,
          end: endT(x.start, x.hours),
        }))
    )
    .sort((a, b) => a.start.localeCompare(b.start));

  const verifiedSessions = useMemo(
    () =>
      state.sessions
        .filter((s) => ids.has(s.subjectId) && s.status === "verified")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.sessions, ids]
  );

  const recent = verifiedSessions.slice(0, 5);

  // Detect live Realtime / local session confirmations to highlight the updated subject ring + show topic toast
  const seenSessionsRef = useRef<Set<string> | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  useEffect(() => {
    const currentIds = new Set(verifiedSessions.map((s) => s.id));
    if (seenSessionsRef.current === null) {
      seenSessionsRef.current = currentIds;
      return;
    }
    const newlyVerified = verifiedSessions.find((s) => !seenSessionsRef.current!.has(s.id));
    seenSessionsRef.current = currentIds;
    if (!newlyVerified) return;

    const subj = state.subjects.find((s) => s.id === newlyVerified.subjectId);
    const topicNames = newlyVerified.topics
      .map((t) => topicName(subj, t.topicId))
      .filter(Boolean)
      .join(", ");

    const rafId = requestAnimationFrame(() => setHighlightedId(newlyVerified.subjectId));
    toastRef.current(
      "success",
      `${subj?.name ?? "Subject"} updated${topicNames ? `: ${topicNames}` : ""}`
    );
    const clearTimer = setTimeout(() => setHighlightedId(null), 1200);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(clearTimer);
    };
  }, [verifiedSessions, state.subjects]);

  const upcoming = useMemo(
    () =>
      items
        .filter((i) => i.m.health !== "COMPLETE")
        .map(({ subject: s }) => {
          const t = s.topics.find((x) => x.pct < 100);
          return t ? { s, t, date: lessonPlanDates(s, state.holidays)[t.id] } : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x),
    [items, state.holidays]
  );

  const exams = [...items].sort((a, b) => a.subject.examDate.localeCompare(b.subject.examDate));
  const homework = recent.filter((r) => r.homework).slice(0, 3);
  const activity = [
    ...state.attempts.slice(0, 3).map((a) => ({
      k: a.id,
      d: a.date,
      t: `Practice: ${a.score}/${a.total} in ${
        state.subjects.find((s) => s.id === a.subjectId)?.name
      }`,
    })),
    ...recent.slice(0, 4).map((r) => ({
      k: r.id,
      d: r.date,
      t: `Lecture: ${state.subjects.find((s) => s.id === r.subjectId)?.name} · ${r.summary}`,
    })),
  ]
    .sort((a, b) => b.d.localeCompare(a.d))
    .slice(0, 5);

  return (
    <div className="space-y-5">
      {/* Today strip */}
      <section
        aria-label="Today strip"
        className="rounded-[var(--radius-lg)] border border-line bg-panel p-4 shadow-[var(--shadow-sm)]"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold text-text-1">Today&apos;s strip</h2>
            <span className="text-xs text-text-3">
              {DAY_NAMES[wd]}, {fmtDate(todayDate, true)}
            </span>
          </div>
          {exams[0] && (
            <Pill tone="indigo">
              Next exam: {exams[0].subject.name} in {exams[0].m.daysToExam ?? "—"}d
            </Pill>
          )}
        </div>

        {today.length === 0 ? (
          <p className="text-xs text-text-3">No classes scheduled today.</p>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {today.map((t) => {
              const st =
                nowHHMM() >= t.end ? "done" : nowHHMM() >= t.start ? "live" : "next";
              return (
                <Link
                  key={t.id}
                  href={`/app/student/lectures?subject=${t.s.id}`}
                  className={cn(
                    "flex min-w-[205px] shrink-0 flex-col justify-between rounded-[var(--radius-md)] border p-3 transition-[border-color,transform] duration-[var(--dur-fast)] hover:-translate-y-0.5",
                    st === "live"
                      ? "border-[var(--health-on-track-ring)] bg-[var(--health-on-track-bg)]"
                      : "border-line bg-panel-2 hover:border-line-strong"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-text-3">
                      {t.start}–{t.end}
                    </span>
                    <Pill tone={st === "live" ? "green" : st === "done" ? "slate" : "indigo"}>
                      {st === "live" ? "Live now" : st === "done" ? "Done" : "Later"}
                    </Pill>
                  </div>
                  <p className="mt-2 truncate text-sm font-semibold text-text-1">{t.s.name}</p>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Subject progress rings */}
      <Card
        title="My subjects"
        subtitle="Progress rings show syllabus completion vs the lesson-plan marker. Updates live when faculty confirm a class."
      >
        <Stagger className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(({ subject: s, m }, idx) => {
            const isHighlighted = highlightedId === s.id;
            return (
              <StaggerItem key={s.id} index={idx}>
                <Link
                  href={`/app/student/lectures?subject=${s.id}`}
                  className={cn(
                    "flex items-center gap-3.5 rounded-[var(--radius-md)] border border-line bg-panel-2 p-3.5 transition-[transform,border-color,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-sm)]",
                    isHighlighted && "border-accent live-ring-glow"
                  )}
                >
                  <HealthRing
                    value={m.completionPct}
                    planned={m.plannedProgressPct}
                    health={m.health}
                    size={62}
                    strokeWidth={5.5}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-text-1">{s.name}</span>
                      <HealthBadge health={m.health} />
                    </div>
                    <p className="mt-1 text-xs tabular-nums text-text-3">
                      {m.remainingHours}h of teaching left · plan {m.plannedProgressPct}%
                    </p>
                  </div>
                </Link>
              </StaggerItem>
            );
          })}
        </Stagger>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Lecture feed timeline */}
        <Card
          className="lg:col-span-2"
          title={
            <span className="flex items-center gap-2">
              <BookCheck className="h-4 w-4 text-[var(--health-on-track)]" strokeWidth={1.75} />
              Lecture timeline
            </span>
          }
          subtitle="Confirmed classroom sessions delivered across your subjects"
          action={
            <Link href="/app/student/lectures" className="text-xs font-medium text-accent-text hover:underline">
              All notes
            </Link>
          }
        >
          {recent.length === 0 ? (
            <EmptyState title="No verified lectures yet" />
          ) : (
            <ol className="relative ml-2 space-y-4 border-l border-line pl-5">
              <AnimatePresence initial={false}>
                {recent.map((r) => {
                  const s = state.subjects.find((x) => x.id === r.subjectId);
                  return (
                    <motion.li
                      key={r.id}
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: reduced ? DURATION.instant : DURATION.fast,
                        ease: EASE.standard,
                      }}
                      className="relative"
                    >
                      <span
                        className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-panel bg-accent"
                        aria-hidden
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-text-1">
                          {r.topics.map((t) => topicName(s, t.topicId)).join(", ") || s?.name}
                        </p>
                        <span className="font-mono text-xs text-text-3">{fmtDate(r.date, true)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-text-3">{s?.name}</p>
                      <p className="mt-1 text-xs leading-relaxed text-text-2">{r.summary}</p>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
          )}
        </Card>

        <div className="space-y-5">
          <Card title="Upcoming exams & deadlines">
            <ul className="space-y-2.5">
              {exams.slice(0, 4).map(({ subject: s, m }) => (
                <li key={s.id} className="flex justify-between text-sm">
                  <span className="font-medium text-text-1">{s.name} exam</span>
                  <span className="text-xs tabular-nums text-text-3">
                    {fmtDate(s.examDate)} · {m.daysToExam}d
                  </span>
                </li>
              ))}
              {homework.map((h) => (
                <li
                  key={h.id}
                  className="flex justify-between gap-2 border-t border-line pt-2.5 text-sm"
                >
                  <span className="text-text-2">{h.homework}</span>
                  <span className="shrink-0 text-xs text-text-3">HW · {fmtDate(h.date)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card
            pad={false}
            title={
              <span className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
                Upcoming lessons
              </span>
            }
            subtitle="Next planned topic per subject"
          >
            <ul className="divide-y divide-line">
              {upcoming.map(({ s, t, date }) => (
                <li key={s.id} className="flex items-center justify-between px-4 py-2.5">
                  <span>
                    <span className="text-sm font-medium text-text-1">{t.name}</span>
                    <span className="block text-xs text-text-3">{s.name}</span>
                  </span>
                  <span className="text-xs tabular-nums text-text-3">{fmtDate(date)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card
            pad={false}
            title={
              <span className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-text-3" strokeWidth={1.75} />
                Recent activity
              </span>
            }
          >
            {activity.length === 0 ? (
              <EmptyState title="No activity yet" hint="Take a practice quiz to get started." />
            ) : (
              <ul className="divide-y divide-line">
                {activity.map((a) => (
                  <li key={a.k} className="px-4 py-2.5 text-sm text-text-2">
                    {a.t}
                    <span className="block text-xs text-text-3">{fmtDate(a.d)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
