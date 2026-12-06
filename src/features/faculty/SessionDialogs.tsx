"use client";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { Reveal } from "@/lib/motion";
import {
  Button,
  ConfirmDialog,
  Field,
  HealthBadge,
  Input,
  Modal,
  Pill,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { usePersona, useStore } from "@/lib/store";
import type { Subject } from "@/lib/types";
import { parseISO } from "@/lib/utils";
import { draftToSession, previewImpact, type Draft } from "./proposal";

/** Editable record form, used for "Edit before saving" and for manual entry. */
export function SessionForm({
  subject,
  draft,
  onChange,
  errors,
}: {
  subject: Subject;
  draft: Draft;
  onChange: (d: Draft) => void;
  errors: Record<string, string>;
}) {
  const used = new Set(draft.topics.map((t) => t.topicId));
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Class date" error={errors.date}>
          {(a) => (
            <Input
              {...a}
              type="date"
              value={draft.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          )}
        </Field>
        <Field label="Hours taught" error={errors.hours}>
          {(a) => (
            <Input
              {...a}
              type="number"
              step="0.5"
              min="0.5"
              max="8"
              value={draft.hours}
              onChange={(e) => set({ hours: Number(e.target.value) })}
            />
          )}
        </Field>
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-xs font-medium text-text-2">Topics covered</legend>
        {draft.topics.map((t, i) => (
          <div key={i} className="flex items-center gap-2">
            <Select
              aria-label={`Topic ${i + 1}`}
              value={t.topicId}
              onChange={(e) =>
                set({
                  topics: draft.topics.map((x, j) =>
                    j === i ? { ...x, topicId: e.target.value } : x
                  ),
                })
              }
            >
              {subject.topics
                .filter((x) => x.id === t.topicId || !used.has(x.id))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </Select>
            <div className="flex items-center gap-1">
              <Input
                aria-label={`Completion percent for topic ${i + 1}`}
                type="number"
                min={0}
                max={100}
                className="w-20 tabular-nums"
                value={t.pct}
                onChange={(e) =>
                  set({
                    topics: draft.topics.map((x, j) =>
                      j === i ? { ...x, pct: Number(e.target.value) } : x
                    ),
                  })
                }
              />
              <span className="text-xs text-text-3">%</span>
            </div>
            <button
              type="button"
              aria-label={`Remove topic ${i + 1}`}
              onClick={() => set({ topics: draft.topics.filter((_, j) => j !== i) })}
              className="rounded-[var(--radius-sm)] p-1.5 text-text-3 transition-colors hover:bg-[var(--health-danger-bg)] hover:text-[var(--health-danger-text)]"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        ))}
        {errors.topics && (
          <p role="alert" className="text-xs font-medium text-[var(--health-danger-text)]">
            {errors.topics}
          </p>
        )}
        <Button
          size="sm"
          disabled={used.size >= subject.topics.length}
          onClick={() => {
            const n = subject.topics.find((x) => !used.has(x.id));
            if (n) set({ topics: [...draft.topics, { topicId: n.id, pct: 100 }] });
          }}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
          Add topic
        </Button>
      </fieldset>
      <Field label="Activities">
        {(a) => (
          <Input
            {...a}
            value={draft.activities}
            onChange={(e) => set({ activities: e.target.value })}
            placeholder="e.g. Three examples solved"
          />
        )}
      </Field>
      <Field label="Homework">
        {(a) => (
          <Textarea
            {...a}
            value={draft.homework}
            onChange={(e) => set({ homework: e.target.value, homeworkSuggested: false })}
            placeholder="Optional"
          />
        )}
      </Field>
    </div>
  );
}

export function validateDraft(d: Draft): Record<string, string> {
  const e: Record<string, string> = {};
  if (parseISO(d.date) === null) e.date = "Enter a valid date";
  if (!(d.hours > 0 && d.hours <= 8)) e.hours = "Between 0.5 and 8 hours";
  if (d.topics.length === 0) e.topics = "Add at least one topic";
  else if (d.topics.some((t) => !(t.pct >= 0 && t.pct <= 100) || Number.isNaN(t.pct)))
    e.topics = "Percentages must be between 0 and 100";
  return e;
}

function VerificationModalBody({
  draft,
  subject,
  startEdit,
  title,
  rejectLabel,
  onClose,
  onSaved,
  onRejected,
}: {
  draft: Draft;
  subject: Subject;
  startEdit?: boolean;
  title?: string;
  rejectLabel?: string;
  onClose: () => void;
  onSaved: () => void;
  onRejected: () => void;
}) {
  const { state, saveSession } = useStore();
  const persona = usePersona();
  const toast = useToast();
  const [mode, setMode] = useState<"review" | "edit">(startEdit ? "edit" : "review");
  const [work, setWork] = useState<Draft>(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [rejecting, setRejecting] = useState(false);

  const impact = useMemo(
    () => previewImpact(subject, work, state.holidays),
    [subject, work, state.holidays]
  );
  const name = (id: string) => subject.topics.find((t) => t.id === id)?.name ?? id;

  const confirm = () => {
    const e = validateDraft(work);
    setErrors(e);
    if (Object.keys(e).length) {
      setMode("edit");
      return;
    }
    saveSession(draftToSession(work, persona.facultyId ?? subject.facultyId, subject, persona.name));
    toast("success", `Session saved. ${subject.name} progress updated across dashboards.`);
    onSaved();
  };

  return (
    <>
      <Modal
        open
        onClose={onClose}
        wide
        title={title ?? "Verify proposed session record"}
        description={
          title
            ? `${subject.name}. Saved to the local demo dataset on confirm.`
            : `${subject.name} · ${work.date}. ${
                work.ai
                  ? "Suggested by AI from the transcript, so check every topic and percentage before saving."
                  : "Generated by a demo rule-based parser. Review before saving."
              }`
        }
        footer={
          mode === "review" ? (
            <>
              <Button variant="danger" onClick={() => setRejecting(true)}>
                <X className="h-4 w-4" strokeWidth={1.75} />
                Reject
              </Button>
              <Button onClick={() => setMode("edit")}>
                <Pencil className="h-4 w-4" strokeWidth={1.75} />
                Edit
              </Button>
              <Button variant="primary" onClick={confirm}>
                <Check className="h-4 w-4" strokeWidth={1.75} />
                Confirm
              </Button>
            </>
          ) : (
            <>
              <Button
                onClick={() => {
                  setWork(draft);
                  setMode("review");
                  setErrors({});
                }}
              >
                Cancel edits
              </Button>
              <Button variant="primary" onClick={confirm}>
                <Check className="h-4 w-4" strokeWidth={1.75} />
                Save &amp; confirm
              </Button>
            </>
          )
        }
      >
        {mode === "edit" ? (
          <Reveal key="edit" y={4}>
            <SessionForm subject={subject} draft={work} onChange={setWork} errors={errors} />
          </Reveal>
        ) : (
          <Reveal key="review" y={4} className="space-y-4">
            {work.ai && (work.ai.summary || work.ai.flags.length > 0) && (
              <div className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--accent-ring)] bg-accent-soft p-3 text-xs text-text-2">
                {work.ai.summary && (
                  <p>
                    <span className="font-semibold text-text-1">AI summary: </span>
                    {work.ai.summary}
                  </p>
                )}
                {(work.ai.otherTopics?.length ?? 0) > 0 && (
                  <p>
                    <span className="font-semibold text-text-1">Also discussed: </span>
                    {work.ai.otherTopics!.join(", ")}
                  </p>
                )}
                {work.ai.flags.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-[var(--health-tight-text)]">
                    {work.ai.flags.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {work.topics.length === 0 && (
              <p
                role="alert"
                className="rounded-[var(--radius-md)] border border-[var(--health-tight-ring)] bg-[var(--health-tight-bg)] p-2.5 text-xs text-[var(--health-tight-text)]"
              >
                No syllabus topics were recognised as taught. Choose Edit to add them manually.
              </p>
            )}
            <ul className="space-y-2">
              {work.topics.map((t) => (
                <li
                  key={t.topicId}
                  className="flex items-center justify-between rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2 text-sm"
                >
                  <span className="font-medium text-text-1">{name(t.topicId)}</span>
                  <Pill tone={t.pct >= 100 ? "green" : "indigo"}>{t.pct}% completed</Pill>
                </li>
              ))}
            </ul>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div className="rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2">
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-text-3">
                  Activities
                </dt>
                <dd className="mt-0.5 text-text-1">{work.activities || "—"}</dd>
              </div>
              <div className="rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2">
                <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-3">
                  Homework{work.homeworkSuggested && <Pill tone="amber">suggested</Pill>}
                </dt>
                <dd className="mt-0.5 text-text-1">{work.homework || "—"}</dd>
              </div>
            </dl>
            {impact && work.topics.length > 0 && (
              <div className="rounded-[var(--radius-md)] border border-[var(--accent-ring)] bg-accent-soft p-3 text-xs text-text-2">
                <p className="mb-1.5 font-semibold text-text-1">
                  Effect on {subject.name} if confirmed
                </p>
                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  Completion {impact.before.completionPct}%{" "}
                  <ArrowRight className="h-3 w-3" strokeWidth={1.75} />{" "}
                  <b className="text-text-1">{impact.after.completionPct}%</b>
                  <span className="text-text-3">·</span>
                  Buffer {impact.before.bufferRatio?.toFixed(2) ?? "—"}{" "}
                  <ArrowRight className="h-3 w-3" strokeWidth={1.75} />{" "}
                  <b className="text-text-1">{impact.after.bufferRatio?.toFixed(2) ?? "—"}</b>
                  <HealthBadge health={impact.after.health} />
                </div>
              </div>
            )}
          </Reveal>
        )}
      </Modal>
      <ConfirmDialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        danger
        confirmLabel="Reject record"
        title="Reject this proposed record?"
        message={rejectLabel ?? "The proposal will be discarded and nothing will be saved."}
        onConfirm={() => {
          toast("info", "Proposed record discarded");
          onRejected();
        }}
      />
    </>
  );
}

/** AI Verification Modal: Confirm / Edit / Reject. */
export function VerificationModal({
  open,
  draft,
  onClose,
  onSaved,
  onRejected,
  startEdit,
  rejectLabel,
  title,
}: {
  open: boolean;
  draft: Draft | null;
  onClose: () => void;
  onSaved: () => void;
  onRejected: () => void;
  startEdit?: boolean;
  rejectLabel?: string;
  title?: string;
}) {
  const { state } = useStore();
  const subject = state.subjects.find((s) => s.id === draft?.subjectId);
  if (!open || !draft || !subject) return null;

  return (
    <VerificationModalBody
      key={`${draft.subjectId}-${draft.date}-${draft.source}-${startEdit ? "e" : "r"}`}
      draft={draft}
      subject={subject}
      startEdit={startEdit}
      title={title}
      rejectLabel={rejectLabel}
      onClose={onClose}
      onSaved={onSaved}
      onRejected={onRejected}
    />
  );
}
