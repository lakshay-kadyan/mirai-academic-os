"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Mic, Square } from "lucide-react";
import { DURATION, EASE, usePrefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { motion } from "motion/react";

type SpeechLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type Props = {
  /** `liveText` is the browser's own live captions (Chrome), when available. It is a backup if server transcription fails. */
  onRecordingReady: (audio: Blob, liveText?: string) => void;
  /** Fires when a new recording starts, so the parent can discard stale audio. */
  onRecordingStart?: () => void;
  /** Replaces the default privacy line. Use it when the recording will be sent for transcription. */
  notice?: string;
  /** Optional external pipeline status to reflect processing/done inside the control. */
  pipelineState?: "idle" | "processing" | "done" | "error";
};

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function LiveLectureRecorder({
  onRecordingReady,
  onRecordingStart,
  notice,
  pipelineState,
}: Props) {
  const reduced = usePrefersReducedMotion();
  const [phase, setPhase] = useState<"idle" | "recording" | "done">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("Ready to record");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const captionsRef = useRef<{ stop: () => void } | null>(null);
  const liveTextRef = useRef("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const recording = phase === "recording";

  const [canvasSize, setCanvasSize] = useState({ width: 320, height: 48 });

  // Track responsive canvas container size
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const updateSize = () => {
      const w = Math.max(160, Math.floor(canvas.clientWidth));
      const h = Math.max(40, Math.floor(canvas.clientHeight));
      setCanvasSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  // Elapsed recording timer
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  // Live Web Audio AnalyserNode waveform renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvasSize;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const drawStatic = () => {
      ctx.clearRect(0, 0, width, height);
      const bars = Math.max(24, Math.floor(width / 7));
      const gap = width / bars;
      const styles = getComputedStyle(document.documentElement);
      const idleColor = styles.getPropertyValue("--border-strong").trim() || "rgba(148,163,184,0.3)";
      const activeColor = styles.getPropertyValue("--accent").trim() || "#6366f1";
      ctx.fillStyle = recording ? activeColor : idleColor;
      for (let i = 0; i < bars; i++) {
        const barH = recording ? 14 + ((i * 7) % 16) : 4;
        const x = i * gap + gap * 0.25;
        const y = (height - barH) / 2;
        ctx.beginPath();
        ctx.roundRect(x, y, Math.max(2, gap * 0.5), barH, 2);
        ctx.fill();
      }
    };

    if (!recording || !streamRef.current || reduced) {
      drawStatic();
      return;
    }

    const AC: typeof AudioContext =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) {
      drawStatic();
      return;
    }

    const audioCtx = new AC();
    audioCtxRef.current = audioCtx;
    const source = audioCtx.createMediaStreamSource(streamRef.current);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    source.connect(analyser);

    const bins = new Uint8Array(analyser.frequencyBinCount);

    const render = () => {
      analyser.getByteFrequencyData(bins);
      ctx.clearRect(0, 0, width, height);
      const styles = getComputedStyle(document.documentElement);
      const barColor = styles.getPropertyValue("--accent").trim() || "#6366f1";
      const barCount = Math.max(28, Math.floor(width / 7));
      const step = width / barCount;
      ctx.fillStyle = barColor;

      for (let i = 0; i < barCount; i++) {
        const binIdx = Math.min(bins.length - 1, Math.floor((i / barCount) * (bins.length * 0.7)));
        const amp = bins[binIdx] / 255;
        const barH = Math.max(4, amp * (height - 10));
        const x = i * step + step * 0.25;
        const y = (height - barH) / 2;
        ctx.globalAlpha = 0.45 + amp * 0.55;
        ctx.beginPath();
        ctx.roundRect(x, y, Math.max(2, step * 0.52), barH, 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafRef.current);
      source.disconnect();
      void audioCtx.close();
      audioCtxRef.current = null;
    };
  }, [recording, reduced, canvasSize]);

  function startCaptions() {
    liveTextRef.current = "";
    try {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechLike;
        webkitSpeechRecognition?: new () => SpeechLike;
      };
      const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
      if (!SR) return;
      let active = true;
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = navigator.language || "en-US";
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) liveTextRef.current += ` ${e.results[i][0].transcript}`;
        }
      };
      rec.onerror = () => {};
      rec.onend = () => {
        if (active) {
          try {
            rec.start();
          } catch {
            /* already running */
          }
        }
      };
      rec.start();
      captionsRef.current = {
        stop: () => {
          active = false;
          try {
            rec.stop();
          } catch {
            /* ignore */
          }
        },
      };
    } catch {
      captionsRef.current = null;
    }
  }

  async function startRecording() {
    setError("");
    setMessage("");
    setElapsed(0);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access requires HTTPS or localhost.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onerror = () => {
        setError("Recording failed. Please try again.");
      };

      recorder.onstop = () => {
        captionsRef.current?.stop();
        captionsRef.current = null;
        const audio = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        chunksRef.current = [];
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;

        if (audio.size > 0) {
          setPhase("done");
          setMessage("Recording captured.");
          onRecordingReady(audio, liveTextRef.current.trim() || undefined);
        } else {
          setPhase("idle");
          setError("No audio was captured.");
        }
      };

      recorder.start();
      startCaptions();
      onRecordingStart?.();
      setPhase("recording");
      setMessage("Microphone active — listening to lecture");
    } catch (err) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setPhase("idle");
      setError(err instanceof Error ? err.message : "Could not access the microphone.");
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      void audioCtxRef.current?.close();
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      captionsRef.current?.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      chunksRef.current = [];
    };
  }, []);

  const effectiveState = recording
    ? "recording"
    : pipelineState === "processing"
      ? "processing"
      : pipelineState === "done" || phase === "done"
        ? "done"
        : "idle";

  return (
    <section
      className={cn(
        "space-y-4 rounded-[var(--radius-lg)] border p-5 transition-colors duration-[var(--dur-fast)]",
        recording
          ? "border-[var(--health-danger-ring)] bg-[var(--health-danger-bg)]"
          : "border-dashed border-line-strong bg-panel-2/60"
      )}
      aria-label="Lecture voice capture"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-text-3">
          {notice ??
            "Record only with the required consent. Audio is held temporarily in browser memory and is not saved or uploaded by this component."}
        </p>
      </div>

      {/* Live audio waveform canvas */}
      <div className="rounded-[var(--radius-md)] border border-line bg-panel px-3 py-2">
        <canvas
          ref={canvasRef}
          className="block h-12 w-full"
          aria-label={recording ? "Live microphone audio waveform" : "Audio waveform standby"}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative grid h-9 w-9 shrink-0 place-items-center">
            {recording && (
              <span
                className="rec-ring pointer-events-none absolute inset-0 rounded-full bg-[var(--health-danger)]"
                aria-hidden
              />
            )}
            <span
              className={cn(
                "relative grid h-9 w-9 place-items-center rounded-full border transition-colors duration-[var(--dur-fast)]",
                recording
                  ? "border-[var(--health-danger)] bg-[var(--health-danger)] text-white"
                  : effectiveState === "processing"
                    ? "border-accent bg-accent-soft text-accent-text"
                    : effectiveState === "done"
                      ? "border-[var(--health-on-track-ring)] bg-[var(--health-on-track-bg)] text-[var(--health-on-track)]"
                      : "border-line-strong bg-panel text-text-2"
              )}
            >
              {effectiveState === "processing" ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              ) : effectiveState === "done" ? (
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Mic className="h-4 w-4" strokeWidth={1.75} />
              )}
            </span>
          </div>

          <div>
            <p aria-live="polite" className="text-sm font-medium text-text-1">
              {effectiveState === "processing"
                ? "Processing lecture audio…"
                : effectiveState === "done"
                  ? "Recording ready"
                  : message}
            </p>
            <p className="font-mono text-xs text-text-3 tabular-nums">
              {recording
                ? `${formatElapsed(elapsed)} elapsed`
                : phase === "done" && elapsed > 0
                  ? `Duration ${formatElapsed(elapsed)}`
                  : "State: idle"}
            </p>
          </div>
        </div>

        <motion.div
          whileTap={reduced ? undefined : { scale: 0.98 }}
          transition={{ duration: DURATION.instant, ease: EASE.standard }}
        >
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={pipelineState === "processing"}
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-accent px-4 text-sm font-medium text-accent-fg shadow-[var(--shadow-sm)] transition-colors duration-[var(--dur-instant)] hover:bg-accent-hover disabled:pointer-events-none disabled:opacity-50"
            >
              <Mic className="h-4 w-4" strokeWidth={1.75} />
              {phase === "done" ? "Record again" : "Start Listening"}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-md)] bg-[var(--health-danger)] px-4 text-sm font-medium text-white shadow-[var(--shadow-sm)] transition-opacity hover:opacity-90"
            >
              <Square className="h-4 w-4" strokeWidth={1.75} />
              Stop Recording
            </button>
          )}
        </motion.div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-[var(--health-danger-text)]">
          {error}
        </p>
      )}
    </section>
  );
}
