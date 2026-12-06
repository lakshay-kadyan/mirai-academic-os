"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Inbox,
  Info,
  Loader2,
  RefreshCw,
  WifiOff,
  X,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { HEALTH_UI } from "@/lib/health-ui";
import { DURATION, EASE, SPRING, exitDuration, useCountUp, usePrefersReducedMotion } from "@/lib/motion";
import type { Health } from "@/lib/types";

export function Card({
  title,
  subtitle,
  action,
  children,
  className,
  pad = true,
  hoverable = false,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  pad?: boolean;
  hoverable?: boolean;
}) {
  return (
    <section
      className={cn(
        "rounded-[var(--radius-lg)] border border-line bg-panel shadow-[var(--shadow-sm)]",
        hoverable &&
          "transition-[transform,border-color,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-md)]",
        className
      )}
    >
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-text-1">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-text-3">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn(pad && "p-4")}>{children}</div>
    </section>
  );
}

export { HealthRing } from "./health-ring";
export function HealthBadge({ health, className }: { health: Health; className?: string }) {
  const ui = HEALTH_UI[health];
  return (
    <span
      style={ui.badgeStyle}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        className
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", ui.dotStyle, health === "DANGER" && "danger-pulse")}
        aria-hidden
      />
      {ui.label}
    </span>
  );
}

export function Pill({
  children,
  tone = "slate",
  className,
}: {
  children: ReactNode;
  tone?: "slate" | "indigo" | "green" | "amber" | "red" | "teal";
  className?: string;
}) {
  const t = {
    slate: "bg-panel-2 text-text-2 ring-line-strong",
    indigo: "bg-accent-soft text-accent-text ring-[var(--accent-ring)]",
    green: "bg-[var(--health-on-track-bg)] text-[var(--health-on-track-text)] ring-[var(--health-on-track-ring)]",
    amber: "bg-[var(--health-tight-bg)] text-[var(--health-tight-text)] ring-[var(--health-tight-ring)]",
    red: "bg-[var(--health-danger-bg)] text-[var(--health-danger-text)] ring-[var(--health-danger-ring)]",
    teal: "bg-[var(--health-complete-bg)] text-[var(--health-complete-text)] ring-[var(--health-complete-ring)]",
  }[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        t,
        className
      )}
    >
      {children}
    </span>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  loading?: boolean;
};

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  className,
  children,
  disabled,
  ...p
}: BtnProps) {
  const v = {
    primary:
      "bg-accent text-accent-fg shadow-[var(--shadow-sm)] hover:bg-accent-hover",
    secondary:
      "border border-line bg-panel-2 text-text-1 hover:border-line-strong hover:bg-panel-3",
    ghost: "text-text-2 hover:bg-panel-2 hover:text-text-1",
    danger:
      "border border-[var(--health-danger-ring)] bg-[var(--health-danger-bg)] text-[var(--health-danger-text)] hover:opacity-90",
  }[variant];

  return (
    <button
      type="button"
      disabled={disabled || loading}
      {...p}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-md)] font-medium transition-[background-color,border-color,color,transform,opacity] duration-[var(--dur-instant)] ease-[var(--ease-standard)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3.5 text-sm",
        v,
        className
      )}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} aria-hidden />}
      {children}
    </button>
  );
}

export function Progress({
  value,
  planned,
  color = "var(--accent)",
  label,
  className,
}: {
  value: number;
  planned?: number;
  color?: string;
  label?: string;
  className?: string;
}) {
  const v = Math.min(100, Math.max(0, value || 0));
  const reduced = usePrefersReducedMotion();

  return (
    <div
      className={cn("relative h-1.5 w-full overflow-visible rounded-full bg-panel-3", className)}
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? "Progress"}
    >
      <div className="h-full w-full overflow-hidden rounded-full">
        <motion.div
          className="h-full w-full origin-left rounded-full"
          initial={{ scaleX: reduced ? v / 100 : 0 }}
          animate={{ scaleX: v / 100 }}
          transition={{
            duration: reduced ? 0 : DURATION.slow,
            ease: EASE.emphasized,
          }}
          style={{ background: color }}
        />
      </div>
      {planned !== undefined && (
        <div
          className="absolute -top-0.5 h-2.5 w-0.5 rounded-full bg-text-1/80"
          style={{ left: `${Math.min(100, Math.max(0, planned))}%` }}
          title={`Planned ${Math.round(planned)}%`}
        />
      )}
    </div>
  );
}

function AnimatedStatValue({ value }: { value: ReactNode }) {
  const str = typeof value === "number" ? String(value) : typeof value === "string" ? value : null;
  const match = str ? str.trim().match(/^(-?\d+(?:\.\d+)?)(%|h|d)?$/) : null;
  const target = match ? Number(match[1]) : 0;
  const suffix = match?.[2] ?? "";
  const decimals = match?.[1].includes(".") ? match[1].split(".")[1].length : 0;
  const animated = useCountUp(target, { decimals, enabled: !!match, durationMs: 560 });

  if (!match) return <>{value}</>;
  const formatted = decimals > 0 ? animated.toFixed(decimals) : Math.round(animated).toString();
  return (
    <>
      {formatted}
      {suffix}
    </>
  );
}

function MiniSparkline({ data, color = "var(--accent)" }: { data: number[]; color?: string }) {
  const reduced = usePrefersReducedMotion();
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const w = 64;
  const h = 22;
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="shrink-0 overflow-visible" aria-hidden>
      <motion.polyline
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
        initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: reduced ? 0 : DURATION.hero, ease: EASE.emphasized }}
      />
    </svg>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon,
  tone,
  delta,
  sparkline,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: string;
  delta?: { label: string; tone?: "positive" | "negative" | "neutral" };
  sparkline?: number[];
}) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-line bg-panel p-4 shadow-[var(--shadow-sm)] transition-[transform,border-color,box-shadow] duration-[var(--dur-fast)] ease-[var(--ease-standard)] hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-md)]">
      <div className="flex items-center justify-between gap-2 text-xs font-medium text-text-3">
        <span className="truncate">{label}</span>
        {icon && <span className={cn("shrink-0 text-text-3", tone)}>{icon}</span>}
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="text-2xl font-semibold tracking-tight text-text-1 tabular-nums">
          <AnimatedStatValue value={value} />
        </div>
        {sparkline && sparkline.length >= 2 && <MiniSparkline data={sparkline} />}
      </div>
      {(hint || delta) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-text-3">
          {delta && (
            <Pill
              tone={
                delta.tone === "positive"
                  ? "green"
                  : delta.tone === "negative"
                    ? "red"
                    : "slate"
              }
            >
              {delta.label}
            </Pill>
          )}
          {hint && <span>{hint}</span>}
        </div>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

export function ChartSkeleton({ height = 240 }: { height?: number }) {
  return (
    <div
      style={{ height }}
      className="flex flex-col justify-between rounded-[var(--radius-md)] border border-line bg-panel-2/40 p-4"
      aria-hidden
    >
      <div className="flex items-end gap-3 h-full pt-4 pb-2">
        {[48, 72, 58, 86, 64, 78].map((pct, i) => (
          <div key={i} className="flex flex-1 flex-col justify-end h-full">
            <div style={{ height: `${pct}%` }} className="skeleton w-full" />
          </div>
        ))}
      </div>
      <div className="flex justify-between pt-2">
        <Skeleton className="h-2.5 w-10" />
        <Skeleton className="h-2.5 w-10" />
        <Skeleton className="h-2.5 w-10" />
        <Skeleton className="h-2.5 w-10" />
      </div>
    </div>
  );
}

const subscribeOnline = (cb: () => void) => {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
const getOnlineSnapshot = () => (typeof navigator === "undefined" ? true : navigator.onLine);

export function OfflineBanner() {
  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, () => true);
  const reduced = usePrefersReducedMotion();

  return (
    <AnimatePresence>
      {!online && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={
            reduced
              ? { opacity: 0 }
              : {
                  opacity: 0,
                  y: -4,
                  transition: { duration: exitDuration(DURATION.fast), ease: EASE.exit },
                }
          }
          transition={{ duration: reduced ? DURATION.instant : DURATION.fast, ease: EASE.standard }}
          className="flex items-center justify-center gap-2 border-b border-[var(--health-tight-ring)] bg-[var(--health-tight-bg)] px-4 py-2 text-xs font-medium text-[var(--health-tight-text)]"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>You are offline. Changes are kept locally until your connection returns.</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading workspace">
      <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-7 w-52" />
        </div>
        <div className="hidden gap-2 sm:flex">
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-6 w-20" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-[var(--radius-lg)] border border-line bg-panel p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-7 w-16" />
            <Skeleton className="mt-2 h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-5">
        <Skeleton className="h-72 lg:col-span-3" />
        <Skeleton className="h-72 lg:col-span-2" />
      </div>
    </div>
  );
}

export function ErrorBanner({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--health-danger-ring)] bg-[var(--health-danger-bg)] p-4 text-sm text-[var(--health-danger-text)]"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
        <div>
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-xs opacity-90">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="danger" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  action,
  icon,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-10 text-center">
      <div className="grid h-10 w-10 place-items-center rounded-[var(--radius-md)] border border-line bg-panel-2 text-text-3">
        {icon ?? <Inbox className="h-5 w-5" strokeWidth={1.75} aria-hidden />}
      </div>
      <p className="text-sm font-semibold text-text-1">{title}</p>
      {hint && <p className="max-w-xs text-xs leading-relaxed text-text-3">{hint}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function Tooltip({
  text,
  children,
  className,
}: {
  text: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("group relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-1.5 w-max max-w-[230px] -translate-x-1/2 rounded-[var(--radius-sm)] border border-line-strong bg-panel-3 px-2.5 py-1.5 text-[11px] leading-snug text-text-1 opacity-0 shadow-[var(--shadow-md)] transition-opacity duration-[var(--dur-instant)] group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {text}
      </span>
    </span>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const groupId = useId();
  const reduced = usePrefersReducedMotion();

  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => {
        const selected = value === t.id;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(t.id)}
            className={cn(
              "relative whitespace-nowrap px-3 py-2 text-sm font-medium transition-colors duration-[var(--dur-instant)]",
              selected ? "text-text-1" : "text-text-3 hover:text-text-1"
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className="ml-1.5 rounded-[var(--radius-sm)] bg-panel-2 px-1.5 py-0.5 text-[10px] font-semibold text-text-3 tabular-nums">
                {t.count}
              </span>
            )}
            {selected && (
              <motion.span
                layoutId={`tab-underline-${groupId}`}
                transition={reduced ? { duration: 0 } : SPRING}
                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-accent"
                aria-hidden
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>(
          "button,input,select,textarea,a[href],[tabindex]:not([tabindex='-1'])"
        );
        if (!f.length) return;
        const first = f[0],
          last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    const t = setTimeout(
      () =>
        ref.current
          ?.querySelector<HTMLElement>("input,select,textarea,button:not([data-close])")
          ?.focus(),
      30
    );
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reduced ? DURATION.instant : DURATION.fast,
              ease: EASE.standard,
            }}
            className="fixed inset-0 bg-[var(--surface-overlay)] backdrop-blur-[8px]"
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={id}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reduced
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    scale: 0.96,
                    y: 4,
                    transition: { duration: exitDuration(DURATION.fast), ease: EASE.exit },
                  }
            }
            transition={{
              duration: reduced ? DURATION.instant : DURATION.fast,
              ease: EASE.emphasized,
            }}
            className={cn(
              "relative z-10 flex max-h-[92vh] w-full flex-col rounded-t-[var(--radius-lg)] border border-line-strong bg-panel shadow-[var(--shadow-lg)] sm:rounded-[var(--radius-lg)]",
              wide ? "sm:max-w-2xl" : "sm:max-w-md"
            )}
          >
            <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 id={id} className="text-base font-semibold tracking-tight text-text-1">
                  {title}
                </h2>
                {description && <p className="mt-0.5 text-xs text-text-3">{description}</p>}
              </div>
              <button
                type="button"
                data-close
                onClick={onClose}
                aria-label="Close dialog"
                className="rounded-[var(--radius-sm)] p-1 text-text-3 transition-colors hover:bg-panel-2 hover:text-text-1"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-4">{children}</div>
            {footer && (
              <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3">
                {footer}
              </footer>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  danger,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-text-2">{message}</p>
    </Modal>
  );
}

const fieldCls =
  "w-full rounded-[var(--radius-md)] border border-line bg-panel-2 px-3 py-2 text-sm text-text-1 placeholder:text-text-3 transition-[border-color,box-shadow,background-color] duration-[var(--dur-instant)] hover:border-line-strong focus:border-accent focus:bg-panel focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)]";

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: (p: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="group space-y-1.5">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-text-2 transition-colors duration-[var(--dur-instant)] group-focus-within:text-accent-text"
      >
        {label}
      </label>
      {children({
        id,
        "aria-invalid": !!error,
        "aria-describedby": error ? `${id}-e` : undefined,
      })}
      {hint && !error && <p className="text-[11px] text-text-3">{hint}</p>}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-[var(--dur-fast)] ease-[var(--ease-standard)]",
          error ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          {error && (
            <p
              id={`${id}-e`}
              role="alert"
              className="flex items-center gap-1 pt-0.5 text-[11px] font-medium text-[var(--health-danger-text)]"
            >
              <XCircle className="h-3 w-3 shrink-0" strokeWidth={1.75} />
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export const Input = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => (
  <input
    {...p}
    className={cn(fieldCls, "aria-[invalid=true]:border-[var(--health-danger)]", className)}
  />
);

export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...p} className={cn(fieldCls, "pr-8", className)} />
);

export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...p} className={cn(fieldCls, "min-h-[84px] resize-y", className)} />
);

export function Checkbox({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <label className={cn("inline-flex cursor-pointer items-center gap-2 text-sm text-text-2", className)}>
      <span className="relative grid h-4 w-4 shrink-0 place-items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          className={cn(
            "grid h-4 w-4 place-items-center rounded-[4px] border transition-colors duration-[var(--dur-instant)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent-ring)]",
            checked ? "border-accent bg-accent text-accent-fg" : "border-line-strong bg-panel-2"
          )}
        >
          <motion.span
            initial={false}
            animate={{ scale: checked ? 1 : 0.6, opacity: checked ? 1 : 0 }}
            transition={{ duration: reduced ? 0 : DURATION.instant, ease: EASE.standard }}
          >
            <Check className="h-3 w-3" strokeWidth={2.5} />
          </motion.span>
        </span>
      </span>
      <span>{label}</span>
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn("inline-flex items-center gap-2.5 text-sm text-text-2", className)}
    >
      <span
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-[var(--dur-instant)]",
          checked ? "border-accent bg-accent" : "border-line-strong bg-panel-3"
        )}
      >
        <motion.span
          animate={{ x: checked ? 16 : 0 }}
          transition={reduced ? { duration: 0 } : SPRING}
          className="h-3.5 w-3.5 rounded-full bg-white shadow-[var(--shadow-sm)]"
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

export function Menu({
  trigger,
  children,
  align = "right",
  label,
}: {
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", click);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="rounded-[var(--radius-md)] transition-transform duration-[var(--dur-instant)] active:scale-[0.98]"
      >
        {trigger}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reduced
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    scale: 0.97,
                    transition: { duration: exitDuration(DURATION.instant), ease: EASE.exit },
                  }
            }
            transition={{
              duration: reduced ? DURATION.instant : DURATION.instant,
              ease: EASE.standard,
            }}
            className={cn(
              "absolute z-40 mt-2 min-w-56 origin-top rounded-[var(--radius-lg)] border border-line-strong bg-panel p-1.5 shadow-[var(--shadow-lg)]",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const MenuItem = ({
  icon,
  children,
  onClick,
  danger,
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) => (
  <button
    type="button"
    role="menuitem"
    onClick={onClick}
    className={cn(
      "flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-left text-sm transition-colors duration-[var(--dur-instant)] hover:bg-panel-2",
      danger ? "text-[var(--health-danger-text)]" : "text-text-1"
    )}
  >
    {icon}
    {children}
  </button>
);

type Toast = { id: number; kind: "success" | "error" | "info"; text: string };
const ToastCtx = createContext<(kind: Toast["kind"], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: Toast;
  onDismiss: (id: number) => void;
}) {
  const reduced = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(4000);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    if (paused) return;
    startedAtRef.current = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remainingRef.current);
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(
        400,
        remainingRef.current - (Date.now() - startedAtRef.current)
      );
    };
  }, [paused, toast.id, onDismiss]);

  return (
    <motion.div
      layout={!reduced}
      drag={reduced ? false : "x"}
      dragConstraints={{ left: 0, right: 200 }}
      dragElastic={0.25}
      onDragEnd={(_, info) => {
        if (info.offset.x > 72 || info.velocity.x > 350) onDismiss(toast.id);
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={
        reduced
          ? { opacity: 0 }
          : {
              opacity: 0,
              x: 32,
              scale: 0.96,
              transition: { duration: exitDuration(DURATION.fast), ease: EASE.exit },
            }
      }
      transition={{ duration: reduced ? DURATION.instant : DURATION.fast, ease: EASE.standard }}
      className="pointer-events-auto flex items-start gap-2.5 rounded-[var(--radius-lg)] border border-line-strong bg-panel p-3 text-sm shadow-[var(--shadow-lg)]"
    >
      {toast.kind === "success" ? (
        <CheckCircle2
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--health-on-track)]"
          strokeWidth={1.75}
        />
      ) : toast.kind === "error" ? (
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--health-danger)]"
          strokeWidth={1.75}
        />
      ) : (
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" strokeWidth={1.75} />
      )}
      <span className="flex-1 text-text-1">{toast.text}</span>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="rounded-[var(--radius-sm)] p-0.5 text-text-3 hover:bg-panel-2 hover:text-text-1"
      >
        <X className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
    </motion.div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => {
    setItems((s) => s.filter((x) => x.id !== id));
  }, []);
  const push = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-3), { id, kind, text }]);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
        aria-live="polite"
      >
        <AnimatePresence initial={false}>
          {items.map((t) => (
            <ToastItem key={t.id} toast={t} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}
