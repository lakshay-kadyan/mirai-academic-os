"use client";
import { useMemo, useState, type DragEvent } from "react";
import { CheckCircle2, Download, FileUp, RotateCcw, Upload, XCircle } from "lucide-react";
import { motion } from "motion/react";
import { Button, Card, Checkbox, ConfirmDialog, Pill, Select, Textarea, useToast } from "@/components/ui";
import { DURATION, EASE, useCountUp, usePrefersReducedMotion } from "@/lib/motion";
import { useStore } from "@/lib/store";
import type { Collection } from "@/lib/types";
import { cn, downloadCSV, parseCSV, parseISO, uid } from "@/lib/utils";

type Kind = "campuses" | "batches" | "faculty" | "holidays";
interface Spec {
  label: string;
  cols: string[];
  sample: string;
  build: (r: Record<string, string>, ctx: Ctx) => { rec?: Record<string, unknown>; error?: string };
}
interface Ctx {
  campuses: { id: string; name: string }[];
}
const num = (s: string) => (s.trim() !== "" && Number.isFinite(Number(s)) ? Number(s) : null);
const campusId = (v: string, c: Ctx) =>
  c.campuses.find((x) => x.id === v || x.name.toLowerCase() === v.toLowerCase())?.id;

const SPECS: Record<Kind, Spec> = {
  campuses: {
    label: "Campuses",
    cols: ["name", "city", "head", "students"],
    sample: "name,city,head,students\nChennai Campus,Chennai,Anita Rao,60",
    build: (r) => {
      const s = num(r.students);
      return !r.name || !r.city
        ? { error: "name and city are required" }
        : s === null || s < 0
          ? { error: "students must be a number ≥ 0" }
          : { rec: { name: r.name, city: r.city, head: r.head, students: s } };
    },
  },
  batches: {
    label: "Batches",
    cols: ["name", "campus", "semester", "students", "startDate", "endDate"],
    sample: "name,campus,semester,students,startDate,endDate\nBLR-CS-2026 B,blr,Semester 1,65,2026-08-03,2026-12-18",
    build: (r, c) => {
      const cid = campusId(r.campus, c);
      const s = num(r.students);
      if (!r.name) return { error: "name is required" };
      if (!cid) return { error: `unknown campus “${r.campus}”` };
      if (s === null) return { error: "students must be a number" };
      if (parseISO(r.startDate) === null || parseISO(r.endDate) === null)
        return { error: "dates must be YYYY-MM-DD" };
      if (r.endDate <= r.startDate) return { error: "endDate must be after startDate" };
      return {
        rec: {
          name: r.name,
          campusId: cid,
          semester: r.semester,
          students: s,
          startDate: r.startDate,
          endDate: r.endDate,
        },
      };
    },
  },
  faculty: {
    label: "Faculty",
    cols: ["name", "email", "campus", "weeklyCapacity", "specialty"],
    sample:
      "name,email,campus,weeklyCapacity,specialty\nDr. Meera Das,meera.das@mirai.demo,blr,12,Biology",
    build: (r, c) => {
      const cid = campusId(r.campus, c);
      const w = num(r.weeklyCapacity);
      if (!r.name) return { error: "name is required" };
      if (!/^\S+@\S+\.\S+$/.test(r.email)) return { error: "invalid email" };
      if (!cid) return { error: `unknown campus “${r.campus}”` };
      if (w === null || w < 1 || w > 40) return { error: "weeklyCapacity must be 1–40" };
      return {
        rec: {
          name: r.name,
          email: r.email,
          campusId: cid,
          weeklyCapacity: w,
          specialty: r.specialty,
        },
      };
    },
  },
  holidays: {
    label: "Holidays",
    cols: ["name", "date", "campus"],
    sample: "name,date,campus\nFoundation Day,2026-11-20,all",
    build: (r, c) => {
      const cid = r.campus === "all" ? "all" : campusId(r.campus, c);
      if (!r.name) return { error: "name is required" };
      if (parseISO(r.date) === null) return { error: "date must be YYYY-MM-DD" };
      if (!cid) return { error: `unknown campus “${r.campus}”` };
      return { rec: { name: r.name, date: r.date, campusId: cid } };
    },
  },
};

function ValidationSummary({
  total,
  validCount,
  errorCount,
}: {
  total: number;
  validCount: number;
  errorCount: number;
}) {
  const animTotal = useCountUp(total, { durationMs: 360 });
  const animValid = useCountUp(validCount, { durationMs: 420 });
  const animError = useCountUp(errorCount, { durationMs: 420 });

  return (
    <div
      className="mt-4 grid grid-cols-3 gap-2.5 rounded-[var(--radius-md)] border border-line bg-panel-2 p-3"
      role="status"
      aria-live="polite"
    >
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-3">Parsed rows</p>
        <p className="mt-0.5 text-lg font-semibold text-text-1 tabular-nums">
          {Math.round(animTotal)}
        </p>
      </div>
      <div>
        <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[var(--health-on-track-text)]">
          <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
          Valid
        </p>
        <p className="mt-0.5 text-lg font-semibold text-[var(--health-on-track-text)] tabular-nums">
          {Math.round(animValid)}
        </p>
      </div>
      <div>
        <p className="flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[var(--health-danger-text)]">
          <XCircle className="h-3 w-3" strokeWidth={2} />
          Errors
        </p>
        <p className="mt-0.5 text-lg font-semibold text-[var(--health-danger-text)] tabular-nums">
          {Math.round(animError)}
        </p>
      </div>
    </div>
  );
}

export function DataPage() {
  const { state, metrics, upsert, reset, cloud } = useStore();
  const toast = useToast();
  const reduced = usePrefersReducedMotion();
  const [kind, setKind] = useState<Kind>("faculty");
  const [text, setText] = useState("");
  const [dragging, setDragging] = useState(false);
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const spec = SPECS[kind];

  const preview = useMemo(() => {
    const rows = text.trim() ? parseCSV(text) : [];
    const missing = rows.length ? spec.cols.filter((c) => !(c in rows[0])) : [];
    return {
      missing,
      items: missing.length
        ? []
        : rows.map((r, i) => ({ line: i + 2, row: r, ...spec.build(r, state) })),
    };
  }, [text, spec, state]);

  const valid = preview.items.filter((i) => i.rec);
  const errorCount = preview.items.length - valid.length;
  const visiblePreview = errorsOnly ? preview.items.filter((i) => !i.rec) : preview.items;

  const exports: { label: string; file: string; rows: () => Record<string, string | number>[] }[] =
    [
      {
        label: "Course health",
        file: "course-health.csv",
        rows: () =>
          state.subjects.map((s) => {
            const m = metrics[s.id];
            return {
              subject: s.name,
              code: s.code,
              batch: state.batches.find((b) => b.id === s.batchId)?.name ?? "",
              faculty: state.faculty.find((f) => f.id === s.facultyId)?.name ?? "",
              plannedHours: m.plannedHours,
              coveredHours: m.coveredHours,
              remainingHours: m.remainingHours,
              availableHours: m.availableHours,
              bufferRatio: m.bufferRatio ?? "",
              health: m.health,
              predictedCompletion: m.predictedCompletion ?? "",
            };
          }),
      },
      {
        label: "Faculty",
        file: "faculty.csv",
        rows: () =>
          state.faculty.map((f) => ({
            name: f.name,
            email: f.email,
            campus: f.campusId,
            weeklyCapacity: f.weeklyCapacity,
            specialty: f.specialty,
          })),
      },
      {
        label: "Sessions",
        file: "sessions.csv",
        rows: () =>
          state.sessions.map((s) => ({
            date: s.date,
            subject: state.subjects.find((x) => x.id === s.subjectId)?.name ?? "",
            status: s.status,
            source: s.source,
            hours: s.hours,
            summary: s.summary,
          })),
      },
      {
        label: "Holidays",
        file: "holidays.csv",
        rows: () =>
          state.holidays.map((h) => ({ name: h.name, date: h.date, campus: h.campusId })),
      },
    ];

  const doImport = () => {
    valid.forEach((i) =>
      upsert(kind as Collection, { ...i.rec, id: uid(kind.slice(0, 3)) } as { id: string })
    );
    toast(
      "success",
      `Imported ${valid.length} ${spec.label.toLowerCase()} record${valid.length === 1 ? "" : "s"}`
    );
    setText("");
  };

  const readFile = (f?: File) => {
    if (!f) return;
    if (f.size > 500_000) {
      toast("error", "File is too large for the demo importer (500 KB max)");
      return;
    }
    f.text().then(setText);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    readFile(f);
  };

  return (
    <div className="space-y-5">
      <Card title="Export data" subtitle="Download the current dataset as CSV.">
        <div className="flex flex-wrap gap-2">
          {exports.map((e) => (
            <Button
              key={e.file}
              onClick={() => {
                const r = e.rows();
                if (!r.length) {
                  toast("error", `No ${e.label.toLowerCase()} to export`);
                  return;
                }
                downloadCSV(e.file, r);
                toast("success", `${e.file} downloaded`);
              }}
            >
              <Download className="h-4 w-4" strokeWidth={1.75} />
              {e.label}
            </Button>
          ))}
        </div>
      </Card>

      <Card
        title="Import CSV"
        subtitle="Everything is validated in your browser and saved to local demo data only. Nothing is uploaded."
        action={
          <Select
            aria-label="Record type"
            className="h-9 w-auto"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Kind);
              setText("");
            }}
          >
            {(Object.keys(SPECS) as Kind[]).map((k) => (
              <option key={k} value={k}>
                {SPECS[k].label}
              </option>
            ))}
          </Select>
        }
      >
        <p className="text-xs text-text-3">
          Required columns:{" "}
          <code className="rounded bg-panel-2 px-1.5 py-0.5 font-mono text-text-1">
            {spec.cols.join(", ")}
          </code>
          . Campus can be an id (e.g. <code className="font-mono text-text-2">blr</code>) or exact
          name.
        </p>

        {/* Drag-and-drop CSV zone with animated border */}
        <motion.div
          onDragEnter={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!dragging) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          animate={dragging && !reduced ? { scale: 1.01 } : { scale: 1 }}
          transition={{ duration: DURATION.fast, ease: EASE.standard }}
          className={cn(
            "relative mt-3 flex flex-col items-center justify-center gap-2 overflow-hidden rounded-[var(--radius-lg)] border-2 border-dashed p-5 text-center transition-colors duration-[var(--dur-fast)]",
            dragging
              ? "border-accent bg-accent-soft shadow-[0_0_0_4px_var(--accent-ring)]"
              : "border-line-strong bg-panel-2/60 hover:border-accent/60"
          )}
        >
          <FileUp
            className={cn(
              "h-6 w-6 transition-colors",
              dragging ? "text-accent-text" : "text-text-3"
            )}
            strokeWidth={1.75}
          />
          <p className="text-xs font-medium text-text-1">
            {dragging ? "Drop CSV file to validate" : "Drag and drop a .csv file here"}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-panel px-2.5 text-xs font-medium text-text-1 transition-colors hover:border-line-strong hover:bg-panel-3 focus-within:ring-2 focus-within:ring-[var(--accent-ring)]">
              <FileUp className="h-3.5 w-3.5" strokeWidth={1.75} />
              Choose .csv file
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => {
                  readFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <Button size="sm" onClick={() => setText(spec.sample)}>
              Load sample
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                downloadCSV(`${kind}-template.csv`, [
                  Object.fromEntries(spec.cols.map((c) => [c, ""])),
                ])
              }
            >
              Download template
            </Button>
          </div>
        </motion.div>

        <label className="mt-4 block text-xs font-medium text-text-2" htmlFor="csv-text">
          CSV content
        </label>
        <Textarea
          id="csv-text"
          className="mt-1.5 min-h-32 font-mono text-xs"
          placeholder="Paste CSV with a header row…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        {preview.missing.length > 0 && (
          <p role="alert" className="mt-3 text-xs font-medium text-[var(--health-danger-text)]">
            Missing required column{preview.missing.length > 1 ? "s" : ""}:{" "}
            {preview.missing.join(", ")}
          </p>
        )}

        {preview.items.length > 0 && (
          <>
            <ValidationSummary
              total={preview.items.length}
              validCount={valid.length}
              errorCount={errorCount}
            />
            {errorCount > 0 && (
              <div className="mt-3 flex items-center justify-between">
                <Checkbox
                  checked={errorsOnly}
                  onChange={setErrorsOnly}
                  label={`Show errors only (${errorCount})`}
                />
              </div>
            )}
            <div className="mt-3 max-h-72 overflow-auto rounded-[var(--radius-md)] border border-line">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="sticky top-0 z-10 bg-panel-2/95 backdrop-blur-[4px]">
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wider text-text-3">
                    <th className="px-3 py-2">Line</th>
                    <th className="px-3 py-2">Record</th>
                    <th className="px-3 py-2">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePreview.slice(0, 50).map((i) => (
                    <tr
                      key={i.line}
                      className={cn(
                        "border-b border-line transition-colors last:border-0",
                        !i.rec ? "bg-[var(--health-danger-bg)]" : "hover:bg-panel-2/60"
                      )}
                    >
                      <td className="px-3 py-2 font-mono text-text-3">{i.line}</td>
                      <td className="px-3 py-2 font-medium text-text-1">
                        {i.row[spec.cols[0]] || "—"}
                      </td>
                      <td className="px-3 py-2">
                        {i.rec ? (
                          <Pill tone="green">Valid</Pill>
                        ) : (
                          <Pill tone="red">{i.error}</Pill>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={!valid.length} onClick={doImport}>
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            Import {valid.length || ""} valid row{valid.length === 1 ? "" : "s"}
          </Button>
          {errorCount > 0 && (
            <span className="text-xs font-medium text-[var(--health-tight-text)]">
              {errorCount} row(s) with errors will be skipped
            </span>
          )}
        </div>
      </Card>

      {!cloud && (
        <Card
          title="Reset demo data"
          subtitle="Restores the original sample dataset and clears all local changes, sessions and quiz attempts."
        >
          <Button variant="danger" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
            Reset to sample data
          </Button>
        </Card>
      )}

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        danger
        confirmLabel="Reset"
        title="Reset all demo data?"
        message="Every change you made in this browser will be lost."
        onConfirm={() => {
          reset();
          toast("success", "Demo data restored");
        }}
      />
    </div>
  );
}
