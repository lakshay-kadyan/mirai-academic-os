"use client";
import { createElement, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { motion, type HTMLMotionProps } from "motion/react";

export const DURATION = {
  instant: 0.09,
  fast: 0.16,
  base: 0.24,
  slow: 0.42,
  hero: 0.7,
} as const;

export const EASE = {
  standard: [0.2, 0, 0, 1] as const,
  emphasized: [0.3, 0, 0, 1] as const,
  exit: [0.4, 0, 1, 1] as const,
};

export const SPRING = {
  type: "spring" as const,
  stiffness: 380,
  damping: 32,
};

export const STAGGER_STEP = 0.036;
export const STAGGER_CAP = 8;

export const exitDuration = (enterDuration: number) =>
  Math.round(enterDuration * 0.7 * 1000) / 1000;

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia(REDUCED_QUERY).matches;
}

/** React 19 SSR-safe hook for `prefers-reduced-motion: reduce`. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, getReducedMotionSnapshot, () => false);
}

function cubicBezierY(t: number, p1x: number, p1y: number, p2x: number, p2y: number): number {
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;
  let u = t;
  for (let i = 0; i < 4; i++) {
    const x = ((ax * u + bx) * u + cx) * u - t;
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(dx) < 1e-5) break;
    u -= x / dx;
  }
  u = Math.max(0, Math.min(1, u));
  return ((ay * u + by) * u + cy) * u;
}

/** Animates a numeric value using emphasized easing; returns target immediately when reduced motion is enabled. */
export function useCountUp(
  target: number,
  options?: { durationMs?: number; decimals?: number; enabled?: boolean }
): number {
  const reduced = usePrefersReducedMotion();
  const durationMs = options?.durationMs ?? DURATION.hero * 1000;
  const decimals = options?.decimals ?? 0;
  const enabled = options?.enabled ?? true;

  const [display, setDisplay] = useState<number>(target);
  const fromRef = useRef<number>(0);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!enabled || reduced || !Number.isFinite(target)) {
      fromRef.current = target;
      initializedRef.current = true;
      return;
    }

    const startVal = initializedRef.current ? fromRef.current : 0;
    initializedRef.current = true;
    if (startVal === target) return;

    let raf = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / Math.max(1, durationMs));
      const eased = cubicBezierY(t, 0.3, 0, 0, 1);
      const next = startVal + (target - startVal) * eased;
      const factor = 10 ** decimals;
      const rounded = Math.round(next * factor) / factor;
      fromRef.current = rounded;
      setDisplay(rounded);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        fromRef.current = target;
        setDisplay(target);
      }
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, decimals, enabled, reduced]);

  if (reduced || !enabled) return target;
  return display;
}

export interface RevealProps extends Omit<HTMLMotionProps<"div">, "children"> {
  children: ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
  emphasized?: boolean;
}

/** Entrance reveal using opacity + transform only; opacity-only when reduced motion is enabled. */
export function Reveal({
  children,
  delay = 0,
  duration = DURATION.fast,
  y = 8,
  emphasized = false,
  ...rest
}: RevealProps) {
  const reduced = usePrefersReducedMotion();
  return createElement(
    motion.div,
    {
      initial: reduced ? { opacity: 0 } : { opacity: 0, y },
      animate: { opacity: 1, y: 0 },
      exit: reduced
        ? { opacity: 0, transition: { duration: DURATION.instant, ease: EASE.exit } }
        : {
            opacity: 0,
            y: Math.round(y * 0.5),
            transition: { duration: exitDuration(duration), ease: EASE.exit },
          },
      transition: {
        duration: reduced ? DURATION.instant : duration,
        delay: reduced ? 0 : delay,
        ease: emphasized ? EASE.emphasized : EASE.standard,
      },
      ...rest,
    },
    children
  );
}

/** Route/screen transition wrapper: 160ms fade and 8px rise (opacity-only with reduced motion). */
export function PageTransition({
  children,
  routeKey,
  className,
}: {
  children: ReactNode;
  routeKey: string;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  return createElement(
    motion.div,
    {
      key: routeKey,
      initial: reduced ? { opacity: 0 } : { opacity: 0, y: 8 },
      animate: { opacity: 1, y: 0 },
      transition: {
        duration: reduced ? DURATION.instant : DURATION.fast,
        ease: EASE.standard,
      },
      className,
    },
    children
  );
}

export interface StaggerProps extends Omit<HTMLMotionProps<"div">, "children"> {
  children: ReactNode;
  step?: number;
  delayChildren?: number;
}

/** Staggers direct StaggerItem children at 30-45ms intervals. */
export function Stagger({
  children,
  step = STAGGER_STEP,
  delayChildren = 0,
  ...rest
}: StaggerProps) {
  const reduced = usePrefersReducedMotion();
  return createElement(
    motion.div,
    {
      initial: "hidden",
      animate: "visible",
      variants: {
        hidden: {},
        visible: {
          transition: {
            staggerChildren: reduced ? 0 : step,
            delayChildren: reduced ? 0 : delayChildren,
          },
        },
      },
      ...rest,
    },
    children
  );
}

export interface StaggerItemProps extends Omit<HTMLMotionProps<"div">, "children"> {
  children: ReactNode;
  index?: number;
  y?: number;
}

/** Item inside Stagger (or standalone capped by index up to 8 items). */
export function StaggerItem({ children, index, y = 8, ...rest }: StaggerItemProps) {
  const reduced = usePrefersReducedMotion();
  const cappedDelay =
    index !== undefined && !reduced ? Math.min(index, STAGGER_CAP) * STAGGER_STEP : undefined;

  return createElement(
    motion.div,
    {
      variants: {
        hidden: reduced ? { opacity: 0 } : { opacity: 0, y },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: reduced ? DURATION.instant : DURATION.base,
            delay: cappedDelay,
            ease: EASE.standard,
          },
        },
      },
      ...rest,
    },
    children
  );
}
