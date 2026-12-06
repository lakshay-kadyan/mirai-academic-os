"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Lock, RotateCcw, XCircle } from "lucide-react";
import { Button, Card, EmptyState, Pill, Select, useToast } from "@/components/ui";
import { ExamReadinessGauge } from "@/components/ui/charts";
import { questions } from "@/lib/questions";
import { Reveal, SPRING, useCountUp, usePrefersReducedMotion } from "@/lib/motion";
import { useScopedSubjects, useStore } from "@/lib/store";
import { cn, fmtDate, uid } from "@/lib/utils";
import type { Question } from "@/lib/types";
import { taughtOn, topicName } from "./helpers";
import { todayISO } from "@/lib/clock";

const TONE = { Easy: "green", Medium: "amber", Hard: "red" } as const;

function ScoreBanner({
  score,
  total,
  onRetry,
}: {
  score: number;
  total: number;
  onRetry: () => void;
}) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  const animPct = useCountUp(pct, { durationMs: 650 });
  const health = pct >= 75 ? "ON_TRACK" : pct >= 50 ? "TIGHT" : "DANGER";

  return (
    <Reveal y={8}>
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--accent-ring)] bg-accent-soft p-4"
      >
        <div className="flex items-center gap-4">
          <ExamReadinessGauge value={pct} health={health} label="Quiz mastery" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-text">
              Attempt recorded
            </p>
            <p className="mt-0.5 text-lg font-semibold text-text-1 tabular-nums">
              {score} of {total} correct ({Math.round(animPct)}%)
            </p>
          </div>
        </div>
        <Button size="sm" onClick={onRetry}>
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Try again
        </Button>
      </div>
    </Reveal>
  );
}

export function PracticePage() {
  const items = useScopedSubjects();
  const { state, addAttempt } = useStore();
  const toast = useToast();
  const reduced = usePrefersReducedMotion();
  const params = useSearchParams();
  const [subjectId, setSubjectId] = useState(
    params.get("subject") ??
      items.find((i) => questions.some((q) => q.subjectId === i.subject.id))?.subject.id ??
      ""
  );
  const [diff, setDiff] = useState("all");
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const curItem = items.find((i) => i.subject.id === subjectId);
  const subject = curItem?.subject;
  const all = questions.filter((q) => q.subjectId === subjectId);
  const unlocked = all.filter((q) => (subject?.topics.find((t) => t.id === q.topicId)?.pct ?? 0) > 0);
  const locked = all.length - unlocked.length;
  const list = unlocked.filter((q) => diff === "all" || q.difficulty === diff);
  const answered = list.filter((q) => choices[q.id] !== undefined).length;
  const score = list.filter((q) => choices[q.id] === q.answer).length;
  const history = state.attempts.filter((a) => a.subjectId === subjectId);

  const submit = () => {
    if (answered < list.length) {
      toast("error", `Answer all ${list.length} questions before submitting`);
      return;
    }
    addAttempt({
      id: uid("at"),
      date: todayISO(),
      subjectId,
      score,
      total: list.length,
      answers: list.map((q) => ({
        qid: q.id,
        choice: choices[q.id],
        correct: choices[q.id] === q.answer,
      })),
    });
    setSubmitted(true);
    toast("success", `Scored ${score}/${list.length}. Saved to practice history.`);
  };

  const retry = () => {
    setChoices({});
    setSubmitted(false);
  };
  const lecture = (q: Question) => taughtOn(state.sessions, q.subjectId, q.topicId);
  const pick = (id: string, v: number) => {
    if (!submitted) setChoices((c) => ({ ...c, [id]: v }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label="Subject"
          value={subjectId}
          onChange={(e) => {
            setSubjectId(e.target.value);
            retry();
          }}
          className="w-auto"
        >
          {items.map((i) => (
            <option key={i.subject.id} value={i.subject.id}>
              {i.subject.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Difficulty"
          value={diff}
          onChange={(e) => {
            setDiff(e.target.value);
            retry();
          }}
          className="w-auto"
        >
          <option value="all">All difficulties</option>
          <option>Easy</option>
          <option>Medium</option>
          <option>Hard</option>
        </Select>
        <span className="text-xs text-text-3">
          Questions unlock automatically once a related topic has been taught.
        </span>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {all.length === 0 ? (
            <Card>
              <EmptyState
                title="No questions for this subject yet"
                hint="The demo bank covers Chemistry, Mathematics, Physics and Programming."
              />
            </Card>
          ) : list.length === 0 ? (
            <Card>
              <EmptyState
                title="No unlocked questions match"
                hint={
                  locked
                    ? `${locked} question(s) unlock as more topics are taught.`
                    : "Try another difficulty."
                }
              />
            </Card>
          ) : (
            <>
              {submitted && <ScoreBanner score={score} total={list.length} onRetry={retry} />}
              {list.map((q) => {
                const c = choices[q.id];
                return (
                  <Card key={q.id}>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-text-3">{q.id}</span>
                      <Pill tone={TONE[q.difficulty]}>{q.difficulty}</Pill>
                      <Pill>{topicName(subject, q.topicId)}</Pill>
                      {lecture(q) && (
                        <span className="text-[11px] text-text-3">
                          Taught {fmtDate(lecture(q))}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium leading-relaxed text-text-1">{q.stem}</p>
                    <div
                      role="radiogroup"
                      aria-label={`${q.id} options`}
                      className="mt-3 grid gap-2"
                    >
                      {q.options.map((o, i) => {
                        const selected = c === i;
                        const right = submitted && i === q.answer;
                        const wrong = submitted && selected && i !== q.answer;
                        return (
                          <motion.button
                            key={i}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            whileTap={reduced || submitted ? undefined : { scale: 0.985 }}
                            animate={
                              selected && !submitted && !reduced ? { scale: 1.005 } : { scale: 1 }
                            }
                            transition={reduced ? { duration: 0 } : SPRING}
                            onClick={() => pick(q.id, i)}
                            onKeyDown={(e) => {
                              if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                                e.preventDefault();
                                const next = (i + 1) % q.options.length;
                                pick(q.id, next);
                                (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
                              } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                                e.preventDefault();
                                const prev = (i - 1 + q.options.length) % q.options.length;
                                pick(q.id, prev);
                                (e.currentTarget.parentElement?.children[prev] as HTMLElement | undefined)?.focus();
                              }
                            }}
                            className={cn(
                              "flex items-center gap-3 rounded-[var(--radius-md)] border px-3 py-2.5 text-left text-sm transition-colors duration-[var(--dur-instant)]",
                              right
                                ? "border-[var(--health-on-track)] bg-[var(--health-on-track-bg)] text-text-1"
                                : wrong
                                  ? "border-[var(--health-danger)] bg-[var(--health-danger-bg)] text-text-1"
                                  : selected
                                    ? "border-accent bg-accent-soft text-text-1 ring-1 ring-inset ring-[var(--accent-ring)]"
                                    : "border-line bg-panel-2/40 text-text-2 hover:border-line-strong hover:text-text-1"
                            )}
                          >
                            <span
                              className={cn(
                                "grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-semibold",
                                selected || right || wrong
                                  ? "border-current"
                                  : "border-line-strong text-text-3"
                              )}
                            >
                              {String.fromCharCode(65 + i)}
                            </span>
                            <span className="flex-1">{o}</span>
                            {right && (
                              <CheckCircle2
                                className="ml-auto h-4 w-4 shrink-0 text-[var(--health-on-track)]"
                                strokeWidth={2}
                              />
                            )}
                            {wrong && (
                              <XCircle
                                className="ml-auto h-4 w-4 shrink-0 text-[var(--health-danger)]"
                                strokeWidth={2}
                              />
                            )}
                          </motion.button>
                        );
                      })}
                    </div>
                    {submitted && (
                      <Reveal y={4}>
                        <p className="mt-3 rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2 text-xs leading-relaxed text-text-2">
                          <b
                            className={
                              c === q.answer
                                ? "text-[var(--health-on-track-text)]"
                                : "text-[var(--health-danger-text)]"
                            }
                          >
                            {c === q.answer ? "Correct." : "Not quite."}
                          </b>{" "}
                          {q.explanation}
                        </p>
                      </Reveal>
                    )}
                  </Card>
                );
              })}
              {!submitted && (
                <div className="flex items-center gap-3">
                  <Button variant="primary" onClick={submit}>
                    Submit answers
                  </Button>
                  <span className="text-xs tabular-nums text-text-3">
                    {answered}/{list.length} answered
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="space-y-5">
          {curItem && (
            <Card title="Exam readiness">
              <ExamReadinessGauge
                value={curItem.m.scopeCoveragePct}
                health={curItem.m.health}
                label="Exam scope covered"
              />
            </Card>
          )}
          {locked > 0 && (
            <Card>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-text-3">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                {locked} question{locked > 1 ? "s are" : " is"} locked until the related topic is
                taught.
              </p>
            </Card>
          )}
          <Card pad={false} title="Practice history" subtitle={subject?.name}>
            {history.length === 0 ? (
              <EmptyState title="No attempts yet" hint="Submit a quiz to start your history." />
            ) : (
              <ul className="divide-y divide-line">
                {history.map((a) => (
                  <li key={a.id} className="px-4 py-2.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-text-1 tabular-nums">
                        {a.score}/{a.total}
                      </span>
                      <span className="text-xs text-text-3">{fmtDate(a.date)}</span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-text-3">
                      {a.answers.map((x) => `${x.qid}${x.correct ? "✓" : "✗"}`).join("  ")}
                    </p>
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
