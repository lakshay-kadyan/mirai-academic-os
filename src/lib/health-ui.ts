import { HEALTH_META } from "@/lib/engine";
import type { Health } from "@/lib/types";

export interface HealthStyle {
  label: string;
  cssVar: string;
  color: string;
  textStyle: string;
  bgStyle: string;
  ringStyle: string;
  dotStyle: string;
  badgeStyle: {
    color: string;
    backgroundColor: string;
    boxShadow: string;
  };
}

/**
 * Token-backed presentation layer for Health statuses.
 * Leaves `src/lib/engine.ts` untouched while providing WCAG AA dark/light theme parity
 * and preserving the exact semantic meanings:
 * ON TRACK (green), TIGHT (amber), DANGER (red), COMPLETE (indigo/teal).
 */
export const HEALTH_UI: Record<Health, HealthStyle> = {
  ON_TRACK: {
    label: HEALTH_META.ON_TRACK.label,
    cssVar: "var(--health-on-track)",
    color: "var(--health-on-track)",
    textStyle: "text-[var(--health-on-track-text)]",
    bgStyle: "bg-[var(--health-on-track-bg)]",
    ringStyle: "ring-[var(--health-on-track-ring)]",
    dotStyle: "bg-[var(--health-on-track)]",
    badgeStyle: {
      color: "var(--health-on-track-text)",
      backgroundColor: "var(--health-on-track-bg)",
      boxShadow: "inset 0 0 0 1px var(--health-on-track-ring)",
    },
  },
  TIGHT: {
    label: HEALTH_META.TIGHT.label,
    cssVar: "var(--health-tight)",
    color: "var(--health-tight)",
    textStyle: "text-[var(--health-tight-text)]",
    bgStyle: "bg-[var(--health-tight-bg)]",
    ringStyle: "ring-[var(--health-tight-ring)]",
    dotStyle: "bg-[var(--health-tight)]",
    badgeStyle: {
      color: "var(--health-tight-text)",
      backgroundColor: "var(--health-tight-bg)",
      boxShadow: "inset 0 0 0 1px var(--health-tight-ring)",
    },
  },
  DANGER: {
    label: HEALTH_META.DANGER.label,
    cssVar: "var(--health-danger)",
    color: "var(--health-danger)",
    textStyle: "text-[var(--health-danger-text)]",
    bgStyle: "bg-[var(--health-danger-bg)]",
    ringStyle: "ring-[var(--health-danger-ring)]",
    dotStyle: "bg-[var(--health-danger)]",
    badgeStyle: {
      color: "var(--health-danger-text)",
      backgroundColor: "var(--health-danger-bg)",
      boxShadow: "inset 0 0 0 1px var(--health-danger-ring)",
    },
  },
  COMPLETE: {
    label: HEALTH_META.COMPLETE.label,
    cssVar: "var(--health-complete)",
    color: "var(--health-complete)",
    textStyle: "text-[var(--health-complete-text)]",
    bgStyle: "bg-[var(--health-complete-bg)]",
    ringStyle: "ring-[var(--health-complete-ring)]",
    dotStyle: "bg-[var(--health-complete)]",
    badgeStyle: {
      color: "var(--health-complete-text)",
      backgroundColor: "var(--health-complete-bg)",
      boxShadow: "inset 0 0 0 1px var(--health-complete-ring)",
    },
  },
};
