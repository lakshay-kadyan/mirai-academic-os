import { supabaseConfigured } from "@/lib/supabase/client";

/** The local demo (no Supabase) uses this fixed day and time, so the sample data stays predictable. */
export const DEMO_TODAY = "2026-10-12";
export const DEMO_NOW = "14:10";

/** Campus time zone. Class times in the timetable are campus time, so "today" is the campus's today, wherever the browser is. */
const TZ = process.env.NEXT_PUBLIC_TIMEZONE?.trim() || "Asia/Kolkata";

function campusParts(d: Date): { date: string; time: string } {
  try {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    const o = Object.fromEntries(f.formatToParts(d).map((p) => [p.type, p.value]));
    return { date: `${o.year}-${o.month}-${o.day}`, time: `${o.hour}:${o.minute}` };
  } catch {
    // Unknown time zone name in NEXT_PUBLIC_TIMEZONE: fall back to the browser's own clock.
    const p = (n: number) => String(n).padStart(2, "0");
    return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
  }
}

/** Today as YYYY-MM-DD. Real date in the signed-in app, fixed date in the local demo. */
export const todayISO = (): string => (supabaseConfigured ? campusParts(new Date()).date : DEMO_TODAY);
/** Current time as HH:MM (24 hour). Real time in the signed-in app, fixed time in the local demo. */
export const nowHHMM = (): string => (supabaseConfigured ? campusParts(new Date()).time : DEMO_NOW);
