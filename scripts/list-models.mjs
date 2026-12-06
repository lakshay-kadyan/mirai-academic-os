#!/usr/bin/env node
// Lists the Gemini models your key can use for generateContent. Prints model names only, never the key.
// Run:  node --env-file=.env.local scripts/list-models.mjs
import { GoogleGenAI } from "@google/genai";
const key = process.env.GEMINI_API_KEY;
if (!key) { console.error("GEMINI_API_KEY is missing in .env.local"); process.exit(2); }
const ai = new GoogleGenAI({ apiKey: key });
const names = [];
for await (const m of await ai.models.list({ config: { pageSize: 100 } })) {
  if ((m.supportedActions ?? []).includes("generateContent")) names.push(String(m.name).replace(/^models\//, ""));
}
console.log(names.sort().join("\n"));
