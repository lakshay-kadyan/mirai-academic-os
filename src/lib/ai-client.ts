"use client";
import { getSupabase } from "@/lib/supabase/client";
import type { Subject } from "@/lib/types";

/** Spoken-word quality, small files: 16 kHz, mono, 16-bit WAV. */
const RATE = 16_000;
/** Each part is about 1.9 MB (shorter parts are transcribed faster), under the ~4.5 MB request limit of the hosting platform. */
const PART_SECONDS = 30;
const PART_MAX_BYTES = 4_000_000;

export class AiClientError extends Error {}

async function authHeaders(): Promise<HeadersInit> {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AiClientError("You are signed out. Please sign in again.");
  return { Authorization: `Bearer ${token}` };
}

async function readError(res: Response): Promise<string> {
  try {
    const j = await res.json();
    if (j?.error?.message) return String(j.error.message) + (j.error.detail ? ` (${j.error.detail})` : "");
  } catch { /* not JSON */ }
  if (res.status === 413) return "The recording part was too large to upload. Try a shorter recording.";
  if (res.status === 504) return "The speech service took too long. Try again.";
  return `The AI service returned an error (${res.status}).`;
}

function wavBlob(samples: Float32Array): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) { const x = Math.max(-1, Math.min(1, samples[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return new Blob([buf], { type: "audio/wav" });
}

/** Decodes the browser recording and cuts it into short mono WAV parts. Also reports whether the audio is basically silent. */
export async function toWavParts(recording: Blob): Promise<{ parts: Blob[]; silent: boolean; seconds: number }> {
  const AC: typeof AudioContext = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  let decoded: AudioBuffer;
  try { decoded = await ctx.decodeAudioData(await recording.arrayBuffer()); }
  catch { throw new AiClientError("This browser could not read the recording. Try Chrome, or type your update instead."); }
  finally { void ctx.close(); }

  const frames = Math.max(1, Math.ceil(decoded.duration * RATE));
  const off = new OfflineAudioContext(1, frames, RATE); // mixes all channels down to mono while resampling
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
  const mono = (await off.startRendering()).getChannelData(0);

  let peak = 0; for (let i = 0; i < mono.length; i += 16) peak = Math.max(peak, Math.abs(mono[i]));
  const size = PART_SECONDS * RATE, parts: Blob[] = [];
  for (let i = 0; i < mono.length; i += size) parts.push(wavBlob(mono.subarray(i, i + size)));
  if (parts.some((p) => p.size > PART_MAX_BYTES)) throw new AiClientError("Internal error: audio part too large.");
  return { parts, silent: peak < 0.01, seconds: Math.round(decoded.duration) };
}

/** Turns a recording into text, part by part. Calls onProgress(done, total) after each part. */
export async function transcribeRecording(recording: Blob, onProgress?: (done: number, total: number) => void): Promise<{ text: string; silent: boolean; seconds: number }> {
  const { parts, silent, seconds } = await toWavParts(recording);
  if (silent) return { text: "", silent: true, seconds };
  const headers = await authHeaders();
  const texts: string[] = new Array(parts.length).fill("");
  let done = 0, next = 0, failure: AiClientError | null = null;
  onProgress?.(0, parts.length);
  const worker = async () => {
    while (!failure) {
      const i = next++;
      if (i >= parts.length) return;
      const form = new FormData();
      form.append("audio", parts[i], `part-${i + 1}.wav`);
      let res: Response | null = null;
      for (let tryNo = 0; tryNo < 2 && !res?.ok; tryNo++) { // one retry per part, so a single slow or rate-limited part does not lose the whole recording
        try { res = await fetch("/api/ai/transcribe", { method: "POST", headers, body: form }); }
        catch { res = null; }
        if (res && !res.ok && res.status < 500 && res.status !== 429) break; // bad request or sign-in problems will not improve
        if (!res?.ok && tryNo === 0) await new Promise((r) => setTimeout(r, 2_000));
      }
      if (!res) { failure = new AiClientError("Could not reach the server. Check your internet connection and try again."); return; }
      if (!res.ok) { failure = new AiClientError(await readError(res)); return; }
      texts[i] = String((await res.json())?.transcript?.text ?? "").trim();
      onProgress?.(++done, parts.length);
    }
  };
  await Promise.all([worker(), worker()]); // two parts at a time; results stay in speaking order
  if (failure) throw failure;
  return { text: texts.filter(Boolean).join(" "), silent: false, seconds };
}

export interface AiReview {
  summary: string;
  /** Things discussed in the lecture that are not syllabus topics. */
  otherTopics: string[];
  conceptsExplained: string[];
  updates: { topicId: string; topicName: string; suggestedPct: number; rationale: string; confidence: number; lowConfidence: boolean }[];
  needsVerification: { topic: string; reason: string }[];
  uncertainties: string[];
}

/** Sends the transcript and this subject's syllabus to Gemini and returns a SUGGESTION. Nothing is saved by this call. */
export async function analyzeLecture(transcript: string, subject: Subject): Promise<AiReview> {
  const headers = { ...(await authHeaders()), "Content-Type": "application/json" };
  let res: Response;
  try {
    res = await fetch("/api/ai/analyze", {
      method: "POST", headers,
      body: JSON.stringify({ transcript, subjectName: subject.name, syllabusTopics: subject.topics.map((t) => ({ id: t.id, name: t.name, unit: t.unit, currentPct: t.pct })) }),
    });
  } catch { throw new AiClientError("Could not reach the server. Check your internet connection and try again."); }
  if (!res.ok) throw new AiClientError(await readError(res));
  const a = (await res.json()).analysis;
  const known = subject.topics.map((t) => t.name.toLowerCase());
  const otherTopics = ((a.topicsIdentified ?? []) as { name?: string }[]).map((t) => String(t.name ?? "").trim())
    .filter((n) => n && !known.some((k) => k.includes(n.toLowerCase()) || n.toLowerCase().includes(k)));
  return {
    summary: String(a.summary ?? ""),
    otherTopics: [...new Set(otherTopics)].slice(0, 12),
    conceptsExplained: (a.conceptsExplained ?? []) as string[],
    updates: (a.proposedProgressUpdates ?? []) as AiReview["updates"],
    needsVerification: (a.needsFacultyVerification ?? []) as AiReview["needsVerification"],
    uncertainties: (a.uncertainties ?? []) as string[],
  };
}
