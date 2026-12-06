#!/usr/bin/env node
// Times speech-to-text on YOUR audio clip for several Gemini models, so you can pick the fastest one that works.
// Run:  node --env-file=.env.local scripts/bench-transcribe.mjs path/to/clip.wav [model1 model2 ...]
// Use a clip of 20 to 60 seconds (wav, mp3, m4a, ogg, flac or webm, under about 10 MB). Prints model, seconds and the start of the text. Never prints your key.
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { GoogleGenAI } from "@google/genai";

const [file, ...custom] = process.argv.slice(2);
const key = process.env.GEMINI_API_KEY;
if (!file) { console.error("Usage: node --env-file=.env.local scripts/bench-transcribe.mjs path/to/clip.wav [models...]"); process.exit(2); }
if (!key) { console.error("GEMINI_API_KEY is missing in .env.local"); process.exit(2); }
const MIME = { ".wav": "audio/wav", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "audio/mp4", ".ogg": "audio/ogg", ".flac": "audio/flac", ".webm": "audio/webm" };
const mime = MIME[extname(file).toLowerCase()];
if (!mime) { console.error("Unsupported file type. Use wav, mp3, m4a, ogg, flac or webm."); process.exit(2); }
const data = readFileSync(file).toString("base64");
const models = custom.length ? custom : ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest", "gemini-3.5-transcribe"];
const ai = new GoogleGenAI({ apiKey: key });
const PROMPT = "Transcribe this lecture recording exactly as spoken. Return only the transcript text, with no commentary, headings or timestamps. If there is no speech, return nothing.";
const call = (model, thinkingOff) => ai.models.generateContent({
  model, contents: [{ role: "user", parts: [{ text: PROMPT }, { inlineData: { mimeType: mime, data } }] }],
  config: { temperature: 0, httpOptions: { timeout: 60_000 }, ...(thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
});

console.log(`File: ${file} (${Math.round(data.length * 0.75 / 1024)} KB). Testing ${models.length} models, one at a time...\n`);
for (const model of models) {
  const t0 = Date.now();
  try {
    const r = await call(model, true).catch((e) => { if (e?.status === 400) return call(model, false); throw e; });
    const text = (r.text ?? "").trim();
    console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${model.padEnd(28)} ${text ? "OK    " + text.slice(0, 70).replace(/\s+/g, " ") + "..." : "EMPTY (no text returned)"}`);
  } catch (e) {
    console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${model.padEnd(28)} FAIL  status=${e?.status ?? "none"} ${e?.name ?? ""}`);
  }
}
console.log("\nPick the fastest model that shows OK and sensible text. Put it in .env.local as GEMINI_TRANSCRIBE_MODEL=<model>.");
