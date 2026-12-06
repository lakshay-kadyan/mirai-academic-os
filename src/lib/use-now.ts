"use client";
import { useEffect, useState } from "react";
import { nowHHMM, todayISO } from "@/lib/clock";

/** Today's date and the time of day. Re-renders every minute so "class in progress" and "today" stay correct while a page is open. */
export function useNow(): { today: string; now: string } {
  const [, setTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setTick((t) => t + 1), 60_000); return () => clearInterval(i); }, []);
  return { today: todayISO(), now: nowHHMM() };
}
