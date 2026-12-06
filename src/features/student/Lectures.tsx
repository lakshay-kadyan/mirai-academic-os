"use client";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { BookOpenText, Info, Search } from "lucide-react";
import { Card, EmptyState, Input, Pill, Select } from "@/components/ui";
import { Reveal, SPRING, usePrefersReducedMotion } from "@/lib/motion";
import { todayISO } from "@/lib/clock";
import { useScopedSubjects, useStore } from "@/lib/store";
import { cn, fmtDate } from "@/lib/utils";
import { topicName } from "./helpers";

export function LecturesPage() {
  const items = useScopedSubjects();
  const { state } = useStore();
  const reduced = usePrefersReducedMotion();
  const params = useSearchParams();
  const [subject, setSubject] = useState(params.get("subject") ?? "all");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const ids = useMemo(() => new Set(items.map((i) => i.subject.id)), [items]);

  const feed = useMemo(() => {
    const subjLookup = (id: string) => state.subjects.find((s) => s.id === id);
    return state.sessions
      .filter(
        (s) =>
          ids.has(s.subjectId) &&
          s.status === "verified" &&
          (subject === "all" || s.subjectId === subject) &&
          (!from || s.date >= from) &&
          (!q ||
            `${s.summary} ${s.topics
              .map((t) => topicName(subjLookup(s.subjectId), t.topicId))
              .join(" ")} ${s.notes?.keyConcepts.join(" ") ?? ""}`
              .toLowerCase()
              .includes(q.toLowerCase()))
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.sessions, state.subjects, subject, q, from, ids]);

  const subj = (id: string) => state.subjects.find((s) => s.id === id);
  const activeId =
    selected && feed.some((f) => f.id === selected) ? selected : (feed[0]?.id ?? null);
  const cur = feed.find((f) => f.id === activeId);
  const curSub = cur ? subj(cur.subjectId) : undefined;
  const today = feed.find((f) => f.date === todayISO());

  return (
    <div className="space-y-5">
      <p className="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--health-tight-ring)] bg-[var(--health-tight-bg)] px-3 py-2 text-xs text-[var(--health-tight-text)]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        Demonstration content. Notes are generated from faculty-verified session records and sample
        material. Check them against your textbook.
      </p>

      {today && (
        <Card
          className="border-[var(--accent-ring)] bg-accent-soft"
          title="Today's lecture summary"
          subtitle={`${subj(today.subjectId)?.name} · ${fmtDate(today.date)}`}
        >
          <p className="text-sm leading-relaxed text-text-1">{today.summary}</p>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <span className="sr-only">Search lectures</span>
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-text-3"
            strokeWidth={1.75}
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search topics or notes…"
            className="pl-8"
          />
        </label>
        <Select
          aria-label="Filter by subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-auto"
        >
          <option value="all">All subjects</option>
          {items.map((i) => (
            <option key={i.subject.id} value={i.subject.id}>
              {i.subject.name}
            </option>
          ))}
        </Select>
        <label className="flex items-center gap-2 text-xs font-medium text-text-3">
          From
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-auto"
            aria-label="From date"
          />
        </label>
      </div>

      {feed.length === 0 ? (
        <Card>
          <EmptyState title="No lectures match" hint="Adjust filters or search." />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-5">
          <Card pad={false} className="lg:col-span-2" title="Lecture timeline">
            <LayoutGroup id="student-lecture-timeline">
              <ul className="max-h-[560px] divide-y divide-line overflow-y-auto">
                {feed.map((f) => {
                  const isActive = f.id === activeId;
                  return (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(f.id)}
                        className={cn(
                          "relative flex w-full gap-3 px-4 py-3 text-left transition-colors duration-[var(--dur-instant)] hover:bg-panel-2/70",
                          isActive && "bg-accent-soft"
                        )}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="student-lecture-active-bar"
                            transition={reduced ? { duration: 0 } : SPRING}
                            className="absolute inset-y-1.5 left-0 w-0.5 rounded-r-full bg-accent"
                            aria-hidden
                          />
                        )}
                      <span
                        className={cn(
                          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                          isActive ? "bg-accent" : "bg-line-strong"
                        )}
                        aria-hidden
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-text-1">
                            {subj(f.subjectId)?.name}
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-text-3">
                            {fmtDate(f.date)}
                          </span>
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-xs text-text-3">
                          {f.summary}
                        </span>
                        {f.notes && (
                          <span className="mt-1.5 inline-block">
                            <Pill tone="indigo">Notes</Pill>
                          </span>
                        )}
                      </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </LayoutGroup>
          </Card>

          {cur && (
            <div className="lg:col-span-3">
              <Reveal key={cur.id} y={6}>
                <Card
                  title={
                    <span className="flex items-center gap-2">
                      <BookOpenText className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
                      {curSub?.name} · {fmtDate(cur.date, true)}
                    </span>
                  }
                  subtitle={cur.topics.map((t) => topicName(curSub, t.topicId)).join(" · ")}
                >
                  <div className="space-y-5 text-sm">
                    <section>
                      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-3">
                        Summary
                      </h3>
                      <p className="leading-relaxed text-text-1">{cur.summary}</p>
                    </section>
                    {cur.notes ? (
                      <>
                        <section>
                          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-3">
                            Key concepts
                          </h3>
                          <div className="flex flex-wrap gap-1.5">
                            {cur.notes.keyConcepts.map((k) => (
                              <Pill key={k} tone="indigo">
                                {k}
                              </Pill>
                            ))}
                          </div>
                        </section>
                        <section>
                          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-3">
                            Detailed notes
                          </h3>
                          <ul className="list-disc space-y-1.5 pl-5 leading-relaxed text-text-2">
                            {cur.notes.detail.map((d) => (
                              <li key={d}>{d}</li>
                            ))}
                          </ul>
                        </section>
                        {cur.notes.examples.length > 0 && (
                          <section>
                            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-3">
                              Examples
                            </h3>
                            <ul className="space-y-1.5">
                              {cur.notes.examples.map((e) => (
                                <li
                                  key={e}
                                  className="rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2 text-text-2"
                                >
                                  {e}
                                </li>
                              ))}
                            </ul>
                          </section>
                        )}
                      </>
                    ) : (
                      <p className="rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2.5 text-xs text-text-3">
                        Detailed notes have not been published for this lecture.
                      </p>
                    )}
                    {cur.homework && (
                      <section>
                        <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-3">
                          Homework
                        </h3>
                        <p className="rounded-[var(--radius-md)] border border-[var(--health-tight-ring)] bg-[var(--health-tight-bg)] px-3 py-2 text-[var(--health-tight-text)]">
                          {cur.homework}
                        </p>
                      </section>
                    )}
                    <section>
                      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-text-3">
                        Sources
                      </h3>
                      <ul className="space-y-0.5 text-xs text-text-3">
                        {(cur.notes?.sources ?? ["Faculty session record"]).map((s) => (
                          <li key={s}>• {s}</li>
                        ))}
                      </ul>
                    </section>
                  </div>
                </Card>
              </Reveal>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
