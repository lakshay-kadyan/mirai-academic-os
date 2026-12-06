"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarClock, CircleDot, ClipboardList, Mic, Timer } from "lucide-react";
import { Button, Card, EmptyState, HealthBadge, HealthRing, Pill, useToast } from "@/components/ui";
import { useScopedSubjects, useStore } from "@/lib/store";
import { addDays, cn, fmtDate, weekday, DAY_NAMES } from "@/lib/utils";
import type { Session } from "@/lib/types";
import type { Draft } from "./proposal";
import { VerificationModal } from "./SessionDialogs";
import { todayISO, nowHHMM } from "@/lib/clock";
import { useNow } from "@/lib/use-now";

const end = (start: string, h: number) => {
  const [hh, mm] = start.split(":").map(Number);
  const t = hh * 60 + mm + h * 60;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

export function FacultyDashboard() {
  useNow();
  const items = useScopedSubjects();
  const { state, discardSession } = useStore();
  const toast = useToast();
  const [fix, setFix] = useState<Session | null>(null);
  const todayWd = weekday(todayISO());
  const holidayToday = state.holidays.some(
    (h) => h.date === todayISO() && (h.campusId === "all" || h.campusId === "blr")
  );

  const today = useMemo(
    () =>
      items
        .flatMap(({ subject: s }) =>
          s.slots
            .filter((x) => x.day % 7 === todayWd && !holidayToday)
            .map((x) => {
              const e = end(x.start, x.hours);
              const next = s.topics.find((t) => t.pct < 100);
              return {
                id: s.id + x.id,
                s,
                start: x.start,
                end: e,
                topic: next?.name ?? "Revision",
                status: nowHHMM() >= e ? "done" : nowHHMM() >= x.start ? "live" : "next",
              };
            })
        )
        .sort((a, b) => a.start.localeCompare(b.start)),
    [items, todayWd, holidayToday]
  );
  const live = today.find((t) => t.status === "live");

  const upcoming = useMemo(() => {
    const out: { key: string; date: string; s: string; start: string; hours: number }[] = [];
    for (let i = 1; i <= 14 && out.length < 6; i++) {
      const d = addDays(todayISO(), i);
      if (state.holidays.some((h) => h.date === d && (h.campusId === "all" || h.campusId === "blr")))
        continue;
      items.forEach(({ subject: s }) =>
        s.slots
          .filter((x) => x.day % 7 === weekday(d))
          .forEach((x) => out.push({ key: d + s.id + x.id, date: d, s: s.name, start: x.start, hours: x.hours }))
      );
    }
    return out.slice(0, 6);
  }, [items, state.holidays]);

  const exams = [...items].sort((a, b) => a.subject.examDate.localeCompare(b.subject.examDate));
  const mine = new Set(items.map((i) => i.subject.id));
  const pending = state.sessions.filter((s) => mine.has(s.subjectId) && s.status === "pending");
  const recent = state.sessions
    .filter((s) => mine.has(s.subjectId) && s.status !== "pending")
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);

  const fixDraft: Draft | null = fix
    ? {
        id: fix.id,
        subjectId: fix.subjectId,
        date: fix.date,
        hours: fix.hours || 1,
        topics: [
          {
            topicId: (
              state.subjects.find((s) => s.id === fix.subjectId)?.topics.find((t) => t.pct < 100) ??
              state.subjects.find((s) => s.id === fix.subjectId)!.topics[0]
            ).id,
            pct: 100,
          },
        ],
        activities: "",
        homework: "",
        source: "manual",
        transcript: "",
        explained: [],
      }
    : null;

  return (
    <div className="space-y-5">
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border p-5 shadow-[var(--shadow-sm)]",
          live ? "border-[var(--accent-ring)] bg-accent-soft" : "border-line bg-panel"
        )}
      >
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-text-3">
            {live ? (
              <>
                <span className="h-2 w-2 rounded-full bg-[var(--health-on-track)]" aria-hidden />
                Active class · {nowHHMM()}
              </>
            ) : (
              "No class in progress"
            )}
          </p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-text-1">
            {live ? `${live.s.name} — ${live.topic}` : "You're clear right now"}
          </p>
          {live && (
            <p className="mt-0.5 text-sm text-text-3">
              {live.start}–{live.end} · {live.s.code}
            </p>
          )}
        </div>
        <Link href={`/app/faculty/log${live ? `?subject=${live.s.id}` : ""}`}>
          <Button variant="primary" className="h-11 px-5">
            <Mic className="h-4 w-4" strokeWidth={1.75} />
            Log Class
          </Button>
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="Today's timetable"
          subtitle={`${DAY_NAMES[todayWd]}, ${fmtDate(todayISO(), true)}`}
        >
          {today.length === 0 ? (
            <EmptyState title={holidayToday ? "Holiday today" : "No classes today"} />
          ) : (
            <ul className="space-y-2">
              {today.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-3 rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2.5"
                >
                  <span className="w-24 text-xs tabular-nums text-text-3">
                    {t.start}–{t.end}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-text-1">{t.s.name}</span>
                    <span className="block truncate text-xs text-text-3">
                      Next topic: {t.topic}
                    </span>
                  </span>
                  <Pill tone={t.status === "live" ? "green" : t.status === "done" ? "slate" : "indigo"}>
                    {t.status === "live" ? "In progress" : t.status === "done" ? "Completed" : "Upcoming"}
                  </Pill>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Upcoming exams" subtitle="Your subjects">
          <ul className="space-y-2.5">
            {exams.map(({ subject: s, m }) => (
              <li key={s.id} className="flex items-center justify-between text-sm">
                <span className="font-medium text-text-1">
                  {s.name}
                  <span className="block text-[11px] font-normal text-text-3">
                    {s.code} · {s.campusId.toUpperCase()}
                  </span>
                </span>
                <span className="text-right text-xs text-text-2 tabular-nums">
                  {fmtDate(s.examDate)}
                  <span className="block text-text-3">{m.daysToExam}d</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card
        title="Subject progression"
        subtitle="Remaining hours are teaching hours still required for the full syllabus."
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(({ subject: s, m }) => (
            <Link
              key={s.id}
              href={`/app/faculty/subjects?subject=${s.id}`}
              className="flex items-center gap-3.5 rounded-[var(--radius-md)] border border-line bg-panel-2 p-3.5 transition-[transform,border-color] duration-[var(--dur-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:border-line-strong"
            >
              <HealthRing
                value={m.completionPct}
                planned={m.plannedProgressPct}
                health={m.health}
                size={56}
                strokeWidth={5}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-text-1">{s.name}</span>
                  <HealthBadge health={m.health} />
                </div>
                <p className="mt-1.5 text-xs tabular-nums text-text-3">
                  {m.remainingHours}h left · buffer {m.bufferRatio?.toFixed(2) ?? "—"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          pad={false}
          title={
            <span className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-[var(--health-tight)]" strokeWidth={1.75} />
              Pending session records
            </span>
          }
          subtitle="Held classes without a verified record"
        >
          {pending.length === 0 ? (
            <EmptyState title="All records are verified" />
          ) : (
            <ul className="divide-y divide-line">
              {pending.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <span className="text-sm font-medium text-text-1">
                    {state.subjects.find((s) => s.id === p.subjectId)?.name}
                    <span className="block text-xs font-normal text-text-3">
                      {fmtDate(p.date, true)}
                    </span>
                  </span>
                  <Button size="sm" variant="primary" onClick={() => setFix(p)}>
                    Complete
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          pad={false}
          title={
            <span className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
              Upcoming classes
            </span>
          }
        >
          <ul className="divide-y divide-line">
            {upcoming.map((u) => (
              <li key={u.key} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="font-medium text-text-1">{u.s}</span>
                <span className="text-xs tabular-nums text-text-3">
                  {DAY_NAMES[weekday(u.date)]} {fmtDate(u.date)} · {u.start}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          pad={false}
          title={
            <span className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-text-3" strokeWidth={1.75} />
              Recent class history
            </span>
          }
          action={
            <Link href="/app/faculty/history" className="text-xs font-medium text-accent-text hover:underline">
              All
            </Link>
          }
        >
          <ul className="divide-y divide-line">
            {recent.map((r) => (
              <li key={r.id} className="px-4 py-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-text-1">
                    {state.subjects.find((s) => s.id === r.subjectId)?.name}
                  </span>
                  <Pill tone={r.status === "verified" ? "green" : "red"}>{r.status}</Pill>
                </div>
                <p className="mt-0.5 flex items-start gap-1 text-xs text-text-3">
                  <CircleDot className="mt-0.5 h-3 w-3 shrink-0" strokeWidth={1.75} />
                  {fmtDate(r.date)} · {r.summary}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <VerificationModal
        open={!!fix}
        startEdit
        title="Complete session record"
        draft={fixDraft}
        onClose={() => setFix(null)}
        onSaved={() => setFix(null)}
        onRejected={() => {
          if (fix) discardSession(fix.id);
          toast("info", "Pending record removed");
          setFix(null);
        }}
        rejectLabel="The pending record will be removed from your list."
      />
    </div>
  );
}
