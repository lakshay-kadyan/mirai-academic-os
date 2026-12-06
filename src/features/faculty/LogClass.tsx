"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Check, CheckCircle2, FileText, Mic, PenLine, Sparkles, Wand2 } from "lucide-react";
import LiveLectureRecorder from "@/components/LiveLectureRecorder";
import { Button, Card, ErrorBanner, Field, Pill, Select, Textarea, useToast } from "@/components/ui";
import { todayISO } from "@/lib/clock";
import { AiClientError, analyzeLecture, transcribeRecording } from "@/lib/ai-client";
import { supabaseConfigured } from "@/lib/supabase/client";
import { useScopedSubjects } from "@/lib/store";
import {
  DURATION,
  EASE,
  Reveal,
  STAGGER_CAP,
  STAGGER_STEP,
  useCountUp,
  usePrefersReducedMotion,
} from "@/lib/motion";
import { cn } from "@/lib/utils";
import { proposeFromText, SAMPLE_UPDATE, type Draft } from "./proposal";
import { VerificationModal } from "./SessionDialogs";

const AI = supabaseConfigured;
const STEPS = [
  "Lecture input",
  "Transcript preview",
  "AI session review",
  "Faculty verification",
  "Record saved",
];

type ProcessStage = "transcribing" | "understanding" | "matching";

function formatProcessTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function ProcessingStepper({
  stage,
  partProgress,
  statusText,
}: {
  stage: ProcessStage;
  partProgress: { done: number; total: number } | null;
  statusText: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const stages: { id: ProcessStage; label: string }[] = [
    { id: "transcribing", label: "Transcribing" },
    { id: "understanding", label: "Understanding" },
    { id: "matching", label: "Matching syllabus" },
  ];
  const currentIdx = stages.findIndex((s) => s.id === stage);

  return (
    <div
      className="space-y-4 rounded-[var(--radius-md)] border border-line bg-panel-2 p-4"
      role="status"
      aria-live="polite"
      aria-label="Processing lecture"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-2 font-semibold text-text-1">
          <span
            className={cn(
              "h-2 w-2 rounded-full bg-accent",
              !reduced && "danger-pulse"
            )}
            aria-hidden
          />
          {statusText || "Analysing lecture…"}
        </span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] tabular-nums text-text-3">
            {formatProcessTime(elapsed)}
          </span>
          {partProgress && partProgress.total > 0 && (
            <Pill tone="indigo">
              part {Math.min(partProgress.done + 1, partProgress.total)} of {partProgress.total}
            </Pill>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {stages.map((s, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          return (
            <div key={s.id} className="space-y-1.5">
              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-panel-3">
                {done ? (
                  <div className="h-full w-full rounded-full bg-[var(--health-on-track)]" />
                ) : active ? (
                  <div className={cn("h-full w-full rounded-full bg-accent", !reduced && "processing-bar")} />
                ) : null}
              </div>
              <p
                className={cn(
                  "text-[11px] font-medium",
                  done
                    ? "text-[var(--health-on-track-text)]"
                    : active
                      ? "text-text-1"
                      : "text-text-3"
                )}
              >
                {s.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TopicDeltaRow({
  name,
  oldPct,
  newPct,
  index,
}: {
  name: string;
  oldPct: number;
  newPct: number;
  index: number;
}) {
  const reduced = usePrefersReducedMotion();
  const from = Math.min(100, Math.max(0, oldPct)) / 100;
  const to = Math.min(100, Math.max(0, newPct)) / 100;
  const animatedPct = useCountUp(newPct, { durationMs: DURATION.hero * 1000 });

  return (
    <motion.li
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduced ? 0 : DURATION.fast,
        delay: reduced ? 0 : Math.min(index, STAGGER_CAP) * STAGGER_STEP,
        ease: EASE.standard,
      }}
      className="rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-text-1">{name}</span>
        <span className="shrink-0 font-mono text-xs tabular-nums text-text-2">
          {oldPct}% → <b className="text-text-1">{Math.round(animatedPct)}%</b>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-panel-3">
        <motion.div
          className="h-full w-full origin-left rounded-full"
          style={{
            backgroundColor:
              newPct >= 100 ? "var(--health-on-track)" : "var(--accent)",
          }}
          initial={{ scaleX: reduced ? to : from }}
          animate={{ scaleX: to }}
          transition={{ duration: reduced ? 0 : DURATION.hero, ease: EASE.emphasized }}
        />
      </div>
    </motion.li>
  );
}

export function LogClassPage() {
  const items = useScopedSubjects();
  const params = useSearchParams();
  const reduced = usePrefersReducedMotion();
  const [subjectId, setSubjectId] = useState(params.get("subject") ?? "s-chem");
  const [text, setText] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [sampleTranscript, setSampleTranscript] = useState(false);
  const [busy, setBusy] = useState(false);
  const [analysisStage, setAnalysisStage] = useState<ProcessStage>("understanding");
  const [partProgress, setPartProgress] = useState<{ done: number; total: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fromMic, setFromMic] = useState(false);
  const [stt, setStt] = useState<{ state: "idle" | "working" | "done" | "error"; msg: string }>({
    state: "idle",
    msg: "",
  });
  const [aiError, setAiError] = useState("");
  const [showTranscript, setShowTranscript] = useState(false);
  const toast = useToast();
  const runId = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  const subject = items.find((i) => i.subject.id === subjectId)?.subject ?? items[0]?.subject;
  const step = saved ? 4 : open ? 3 : busy || stt.state === "working" || draft ? 2 : text.trim() ? 1 : 0;
  const date = todayISO();
  const hours = useMemo(
    () => subject?.slots.find((s) => s.day === 1)?.hours ?? subject?.slots[0]?.hours ?? 1,
    [subject]
  );

  const latest = useRef({ subject, hours, date });
  useEffect(() => {
    latest.current = { subject, hours, date };
  });

  const clearAudio = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setAudioUrl(null);
    setSampleTranscript(false);
  };

  const analyse = async (txt: string, mic: boolean, openModal: boolean) => {
    const { subject: subj, hours: hrs, date: dt } = latest.current;
    if (!subj || !txt.trim()) return;
    setSaved(false);

    if (AI) {
      setBusy(true);
      setAiError("");
      setAnalysisStage("understanding");
      const stageTimer = setTimeout(() => setAnalysisStage("matching"), 1200);
      timers.current.push(stageTimer);
      try {
        const r = await analyzeLecture(txt, subj);
        const flags = [
          ...r.needsVerification.map((v) => `${v.topic}: ${v.reason}`),
          ...r.uncertainties,
        ];
        setDraft({
          subjectId: subj.id,
          date: dt,
          hours: hrs,
          topics: r.updates.map((u) => ({
            topicId: u.topicId,
            pct: Math.max(0, Math.min(100, Math.round(u.suggestedPct))),
          })),
          activities: "",
          homework: "",
          source: mic ? "voice" : "text",
          transcript: txt,
          explained: r.conceptsExplained,
          ai: {
            summary: r.summary,
            otherTopics: r.otherTopics,
            flags: r.updates
              .filter((u) => u.lowConfidence)
              .map((u) => `${u.topicName}: low confidence, please check.`)
              .concat(flags),
          },
        });
        if (openModal) setOpen(true);
      } catch (e) {
        const msg =
          e instanceof AiClientError
            ? e.message
            : "The AI review failed. Please try again, or use Manual entry.";
        setAiError(msg);
        toast("error", msg);
      } finally {
        clearTimeout(stageTimer);
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    setAiError("");
    setAnalysisStage("understanding");
    timers.current.push(setTimeout(() => setAnalysisStage("matching"), 450));
    timers.current.push(
      setTimeout(() => {
        setDraft(proposeFromText(txt, subj, dt, hrs, mic ? "voice" : "text"));
        setBusy(false);
        if (openModal) setOpen(true);
      }, 950)
    );
  };

  const generate = () => {
    void analyse(text, fromMic, true);
  };

  const fallBackToCaptions = (liveText: string | undefined, id: number): boolean => {
    const t = liveText?.trim() ?? "";
    if (t.split(/\s+/).filter(Boolean).length < 5) return false;
    setText(t);
    setFromMic(true);
    setPartProgress(null);
    setStt({
      state: "done",
      msg: "The speech service was unavailable, so your browser's live captions were used instead. Please read the transcript and fix any mistakes.",
    });
    setShowTranscript(true);
    void analyse(t, true, false);
    return id === runId.current;
  };

  const onRecording = (blob: Blob, liveText?: string) => {
    clearAudio();
    const u = URL.createObjectURL(blob);
    urlRef.current = u;
    setAudioUrl(u);
    setSaved(false);
    setFromMic(true);
    setDraft(null);
    setShowTranscript(false);
    if (!AI) return;

    const id = ++runId.current;
    setStt({ state: "working", msg: "Preparing audio…" });
    setPartProgress({ done: 0, total: 1 });
    setAiError("");
    transcribeRecording(blob, (done, total) => {
      if (id === runId.current) {
        setPartProgress({ done, total });
        setStt({
          state: "working",
          msg:
            total > 1
              ? `Transcribing part ${Math.min(done + 1, total)} of ${total}…`
              : "Transcribing lecture audio…",
        });
      }
    })
      .then((r) => {
        if (id !== runId.current) return;
        setPartProgress(null);
        if (r.silent) {
          if (fallBackToCaptions(liveText, id)) return;
          setStt({
            state: "error",
            msg: "No sound was captured. Check that the right microphone is selected and try again, or type your update.",
          });
          return;
        }
        if (!r.text.trim()) {
          if (fallBackToCaptions(liveText, id)) return;
          setStt({
            state: "error",
            msg: "No speech was recognised in the recording. Try again closer to the microphone, or type your update.",
          });
          return;
        }
        setText(r.text);
        setFromMic(true);
        setStt({ state: "done", msg: "Recording transcribed. Review summary on the right." });
        void analyse(r.text, true, false);
      })
      .catch((e: unknown) => {
        if (id !== runId.current) return;
        setPartProgress(null);
        if (fallBackToCaptions(liveText, id)) return;
        setStt({
          state: "error",
          msg:
            e instanceof AiClientError
              ? e.message
              : "Transcription failed. You can type your update instead.",
        });
      });
  };

  const reset = () => {
    runId.current++;
    setStt({ state: "idle", msg: "" });
    setPartProgress(null);
    setAiError("");
    setText("");
    clearAudio();
    setDraft(null);
    setOpen(false);
    setSaved(false);
    setFromMic(false);
    setShowTranscript(false);
  };

  if (!subject) {
    return (
      <Card>
        <p className="text-sm text-text-3">No subjects are assigned to you.</p>
      </Card>
    );
  }

  const pipelineStatus =
    stt.state === "working" || busy
      ? "processing"
      : saved || draft
        ? "done"
        : stt.state === "error"
          ? "error"
          : "idle";

  const summaryText = draft?.ai?.summary || (draft ? `${draft.activities || "Session extracted from lecture input."} ${draft.homework ? `Homework: ${draft.homework}` : ""}`.trim() : "");
  const sentences = summaryText
    ? summaryText.split(/(?<=[.!?])\s+/).filter(Boolean)
    : [];

  return (
    <div className="space-y-5">
      <ol className="flex flex-wrap gap-2 text-xs" aria-label="Workflow progress">
        {STEPS.map((s, i) => (
          <li
            key={s}
            className={cn(
              "flex items-center gap-2 rounded-full border px-3 py-1 font-medium transition-colors duration-[var(--dur-fast)]",
              i === step
                ? "border-[var(--accent-ring)] bg-accent-soft text-text-1"
                : i < step
                  ? "border-[var(--health-on-track-ring)] bg-[var(--health-on-track-bg)] text-[var(--health-on-track-text)]"
                  : "border-line text-text-3"
            )}
          >
            <span className="tabular-nums">
              {i < step ? <Check className="h-3 w-3" strokeWidth={2.5} /> : i + 1}
            </span>
            {s}
          </li>
        ))}
      </ol>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card
          className="lg:col-span-3"
          title={
            <span className="flex items-center gap-2">
              <Mic className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
              Voice capture
            </span>
          }
          subtitle={
            AI
              ? "Record with your microphone (with permission). Your recording is turned into text, then the AI suggests what was taught. You always review before anything is saved."
              : "Records with your microphone (with permission). Transcription and AI are not connected in the local demo, so the review below is a rule-based demo."
          }
          action={
            <Select
              aria-label="Subject"
              value={subject.id}
              onChange={(e) => {
                setSubjectId(e.target.value);
                reset();
              }}
              className="h-8 w-auto py-0 text-xs"
            >
              {items.map((i) => (
                <option key={i.subject.id} value={i.subject.id}>
                  {i.subject.name} · {i.subject.code}
                </option>
              ))}
            </Select>
          }
        >
          <LiveLectureRecorder
            onRecordingReady={onRecording}
            onRecordingStart={() => {
              runId.current++;
              setStt({ state: "idle", msg: "" });
              setPartProgress(null);
              clearAudio();
            }}
            pipelineState={pipelineStatus}
            notice={
              AI
                ? "Record only with the required consent. When you stop, the audio is sent securely to the speech service to make a transcript. It is not stored."
                : undefined
            }
          />

          {audioUrl && (
            <div className="mt-3 space-y-2 rounded-[var(--radius-md)] border border-line bg-panel-2 p-3">
              <p className="text-xs font-medium text-text-2">
                Your recording (plays from browser memory only)
              </p>
              <audio controls src={audioUrl} className="w-full" aria-label="Recorded lecture audio" />
              {AI ? (
                stt.state !== "idle" && (
                  <p
                    role={stt.state === "error" ? "alert" : "status"}
                    className={cn(
                      "text-xs font-medium",
                      stt.state === "error"
                        ? "text-[var(--health-danger-text)]"
                        : stt.state === "done"
                          ? "text-[var(--health-on-track-text)]"
                          : "text-accent-text"
                    )}
                  >
                    {stt.msg}
                  </p>
                )
              ) : (
                <>
                  <p className="text-xs text-[var(--health-tight-text)]">
                    Speech-to-text is not connected in the local demo, so this audio is not
                    transcribed. Type your update below, or insert the sample transcript to try the
                    review flow.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => {
                      setText(SAMPLE_UPDATE);
                      setSampleTranscript(true);
                      setFromMic(true);
                    }}
                  >
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Insert sample transcript (demo)
                  </Button>
                </>
              )}
            </div>
          )}

          {AI && fromMic && text.trim() && !showTranscript ? (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2.5 text-xs text-text-2">
              <span>
                Full transcript saved for this session ({text.trim().split(/\s+/).length} words). It
                is hidden to keep this page short.
              </span>
              <button
                type="button"
                onClick={() => setShowTranscript(true)}
                className="shrink-0 font-medium text-accent-text hover:underline"
              >
                Show transcript
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <Field
                label="Transcript preview / text update"
                hint={
                  AI
                    ? "The transcript appears here after you record. You can edit it, or type your update instead."
                    : "Reliable alternative: type or paste your update here."
                }
              >
                {(a) => (
                  <Textarea
                    {...a}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setFromMic(false);
                      setSampleTranscript(false);
                      setSaved(false);
                    }}
                    placeholder="Describe what you taught today…"
                    className="min-h-[120px]"
                  />
                )}
              </Field>
              {sampleTranscript && (
                <p className="mt-1 text-xs text-[var(--health-tight-text)]">
                  This is a sample transcript, not a transcription of your recording. Edit it before
                  generating the review.
                </p>
              )}
              {AI && fromMic && text.trim() && (
                <button
                  type="button"
                  onClick={() => setShowTranscript(false)}
                  className="mt-1 text-xs font-medium text-accent-text hover:underline"
                >
                  Hide transcript
                </button>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={generate}
              loading={busy}
              disabled={!text.trim() || busy || stt.state === "working"}
            >
              <Wand2 className="h-4 w-4" strokeWidth={1.75} />
              {AI && draft ? "Regenerate review" : "Generate session review"}
            </Button>
            {!AI && (
              <Button
                onClick={() => {
                  setText(SAMPLE_UPDATE);
                  setFromMic(false);
                  setSaved(false);
                }}
              >
                <FileText className="h-4 w-4" strokeWidth={1.75} />
                Use sample text
              </Button>
            )}
            <Button variant="ghost" onClick={() => setManual(true)}>
              <PenLine className="h-4 w-4" strokeWidth={1.75} />
              Manual entry
            </Button>
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card
            title={
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent-text" strokeWidth={1.75} />
                AI-generated session review
              </span>
            }
            subtitle={AI ? "AI suggestion (Gemini). Always verify." : "Rule-based demo extraction. Always verify."}
          >
            {stt.state === "working" || busy ? (
              <ProcessingStepper
                stage={stt.state === "working" ? "transcribing" : analysisStage}
                partProgress={stt.state === "working" ? partProgress : null}
                statusText={
                  stt.state === "working"
                    ? stt.msg
                    : analysisStage === "understanding"
                      ? "Understanding concepts taught…"
                      : "Matching against course syllabus…"
                }
              />
            ) : aiError ? (
              <ErrorBanner
                title="AI review failed"
                message={aiError}
                onRetry={text.trim() ? generate : undefined}
              />
            ) : saved ? (
              <Reveal y={6} className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--health-on-track-ring)] bg-[var(--health-on-track-bg)] p-4">
                <svg
                  viewBox="0 0 24 24"
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--health-on-track)]"
                  fill="none"
                  aria-hidden
                >
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.75" strokeOpacity="0.35" />
                  <motion.path
                    d="M8 12.5l2.5 2.5 5.5-5.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: reduced ? 1 : 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: reduced ? 0 : DURATION.base, ease: EASE.emphasized }}
                  />
                </svg>
                <div className="text-sm">
                  <p className="font-semibold text-text-1">
                    {AI ? "Session verified & saved." : "Session saved to local demo."}
                  </p>
                  <p className="mt-1 text-xs text-text-2">
                    Subject progress, manager health views, and the student lecture feed now reflect
                    this update.
                  </p>
                  <div className="mt-3 flex gap-3 text-xs font-medium">
                    <Link href="/app/faculty" className="text-accent-text hover:underline">
                      Back to dashboard
                    </Link>
                    <button
                      type="button"
                      onClick={reset}
                      className="text-accent-text hover:underline"
                    >
                      Log another
                    </button>
                  </div>
                </div>
              </Reveal>
            ) : draft ? (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-text-3">
                    Summary
                  </p>
                  <p className="mt-1 leading-relaxed text-text-1">
                    {sentences.length > 0 ? (
                      sentences.map((sentence, idx) => (
                        <motion.span
                          key={idx}
                          initial={reduced ? { opacity: 1 } : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{
                            duration: reduced ? 0 : DURATION.base,
                            delay: reduced ? 0 : Math.min(idx, STAGGER_CAP) * STAGGER_STEP,
                            ease: EASE.standard,
                          }}
                          className="mr-1"
                        >
                          {sentence}
                        </motion.span>
                      ))
                    ) : (
                      "The AI did not return a summary. You can add details in Edit."
                    )}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-text-3">
                    Topics studied
                  </p>
                  {draft.topics.length === 0 ? (
                    <p className="mt-1 text-xs text-[var(--health-tight-text)]">
                      No syllabus topic was recognised as taught. Use Edit to add one.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {draft.topics.map((t, idx) => {
                        const existing = subject.topics.find((x) => x.id === t.topicId);
                        const oldPct = existing?.pct ?? 0;
                        return (
                          <TopicDeltaRow
                            key={t.topicId}
                            name={existing?.name ?? t.topicId}
                            oldPct={oldPct}
                            newPct={t.pct}
                            index={idx}
                          />
                        );
                      })}
                    </ul>
                  )}
                </div>

                {(draft.ai?.otherTopics?.length ?? 0) > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-text-3">
                      Also discussed (not on the syllabus)
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {draft.ai!.otherTopics!.map((t, idx) => (
                        <motion.span
                          key={t}
                          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: reduced ? 0 : DURATION.fast,
                            delay: reduced ? 0 : 0.24 + Math.min(idx, STAGGER_CAP) * STAGGER_STEP,
                            ease: EASE.standard,
                          }}
                        >
                          <Pill tone="amber">{t}</Pill>
                        </motion.span>
                      ))}
                    </div>
                  </div>
                )}

                {(draft.ai?.flags.length ?? 0) > 0 && (
                  <p className="text-xs font-medium text-[var(--health-tight-text)]">
                    {draft.ai!.flags.length} item{draft.ai!.flags.length !== 1 && "s"} for you to
                    check. Listed in verification.
                  </p>
                )}

                <Button
                  variant="primary"
                  className="w-full ring-2 ring-[var(--accent-ring)] ring-offset-2 ring-offset-panel"
                  onClick={() => setOpen(true)}
                >
                  <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
                  Review &amp; confirm
                </Button>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-text-3">
                {AI
                  ? "Record your class. The summary and the topics studied appear here. Nothing is saved until you confirm it."
                  : "Provide a lecture update and generate a review. Nothing is saved until you confirm it."}
              </p>
            )}
          </Card>

          {!AI && (
            <Card title="Sample update">
              <p className="text-xs italic leading-relaxed text-text-3">
                &ldquo;{SAMPLE_UPDATE}&rdquo;
              </p>
              <div className="mt-2.5 flex gap-1.5">
                <Pill tone="indigo">Chemistry</Pill>
                <Pill>Chemical Bonding</Pill>
              </div>
            </Card>
          )}
        </div>
      </div>

      <VerificationModal
        open={open}
        draft={draft}
        onClose={() => setOpen(false)}
        onSaved={() => {
          setOpen(false);
          setSaved(true);
          setDraft(null);
          setText("");
          clearAudio();
        }}
        onRejected={() => {
          setOpen(false);
          setDraft(null);
        }}
      />
      <VerificationModal
        open={manual}
        startEdit
        title="Manual session entry"
        draft={{
          subjectId: subject.id,
          date,
          hours,
          topics: [
            {
              topicId: (subject.topics.find((t) => t.pct < 100) ?? subject.topics[0]).id,
              pct: 100,
            },
          ],
          activities: "",
          homework: "",
          source: "manual",
          transcript: "",
          explained: [],
        }}
        onClose={() => setManual(false)}
        onSaved={() => {
          setManual(false);
          setSaved(true);
        }}
        onRejected={() => setManual(false)}
        rejectLabel="The manual entry will be discarded."
      />
    </div>
  );
}
