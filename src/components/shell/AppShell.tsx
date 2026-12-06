"use client";
import { Footer } from "@/components/Footer";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  Bell,
  CalendarRange,
  ChevronRight,
  CornerDownLeft,
  LogOut,
  Menu as MenuIcon,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { usePersona, useScopedSubjects, useStore } from "@/lib/store";
import { SEMESTER_LABEL } from "@/lib/data";
import { healthCounts } from "@/lib/engine";
import { HEALTH_UI } from "@/lib/health-ui";
import {
  DURATION,
  EASE,
  PageTransition,
  SPRING,
  exitDuration,
  usePrefersReducedMotion,
} from "@/lib/motion";
import { useTheme } from "@/lib/theme";
import type { Health, Role } from "@/lib/types";
import {
  Button,
  Checkbox,
  ConfirmDialog,
  Field,
  Input,
  Menu,
  MenuItem,
  Modal,
  OfflineBanner,
  PageSkeleton,
  useToast,
} from "@/components/ui";
import { NAV, ROLE_META, subjectHref } from "./nav";

export interface Crumb {
  label: string;
  href?: string;
}

export function AppShell({
  role,
  slug,
  title,
  crumbs,
  children,
}: {
  role: Role;
  slug: string;
  title: string;
  crumbs: Crumb[];
  children: ReactNode;
}) {
  const { state, ready, cloud, setRole, logout, reset: resetData } = useStore();
  const persona = usePersona();
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [settings, setSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (ready && !state.loggedIn) router.replace("/login");
  }, [ready, state.loggedIn, router]);

  useEffect(() => {
    if (!ready || !state.loggedIn || state.role === role) return;
    if (cloud) router.replace(`/app/${state.role}`);
    else setRole(role);
  }, [ready, cloud, state.loggedIn, state.role, role, setRole, router]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const switchRole = (r: Role) => {
    setRole(r);
    router.push(`/app/${r}`);
    toast("info", `Demo view: ${ROLE_META[r].label}`);
  };

  if (!ready || !state.loggedIn || state.role !== role) {
    return (
      <div className="min-h-screen bg-app p-6">
        <PageSkeleton />
      </div>
    );
  }

  const campusLabel =
    role === "admin"
      ? "All campuses"
      : state.campuses.find((c) => c.id === persona.campusId)?.name ?? "Campus";

  return (
    <div className="flex min-h-screen bg-app text-text-2">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-[var(--radius-md)] focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-fg"
      >
        Skip to content
      </a>

      <AnimatePresence>
        {drawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: exitDuration(DURATION.fast), ease: EASE.exit } }}
            transition={{ duration: reduced ? DURATION.instant : DURATION.fast, ease: EASE.standard }}
            className="fixed inset-0 z-40 bg-[var(--surface-overlay)] backdrop-blur-[4px] lg:hidden"
            onClick={() => setDrawer(false)}
            aria-hidden
          />
        )}
      </AnimatePresence>

      <aside
        aria-label="Primary"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-line bg-rail transition-transform duration-[var(--dur-fast)] ease-[var(--ease-standard)] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0",
          drawer ? "translate-x-0" : "-translate-x-full",
          collapsed ? "w-64 lg:w-[68px]" : "w-64"
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-line px-4">
          <Link
            href={`/app/${role}`}
            onClick={() => setDrawer(false)}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[var(--radius-md)] bg-accent text-sm font-bold text-accent-fg shadow-[var(--shadow-sm)]">
              M
            </span>
            <span
              className={cn(
                "leading-tight transition-opacity duration-[var(--dur-fast)]",
                collapsed && "lg:pointer-events-none lg:hidden"
              )}
            >
              <span className="block text-sm font-semibold tracking-tight text-text-1">Mirai</span>
              <span className="block text-[10px] font-medium uppercase tracking-widest text-text-3">
                Academic OS
              </span>
            </span>
          </Link>
          <button
            type="button"
            className="rounded-[var(--radius-sm)] p-1 text-text-3 hover:bg-panel-2 hover:text-text-1 lg:hidden"
            onClick={() => setDrawer(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto p-2.5">
          <p
            className={cn(
              "px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-widest text-text-3",
              collapsed && "lg:hidden"
            )}
          >
            {ROLE_META[role].short} workspace
          </p>
          <LayoutGroup id={`sidebar-nav-${role}`}>
            {NAV[role].map((n) => {
              const active = slug === n.slug || (n.slug !== "" && slug.startsWith(n.slug + "/"));
              return (
                <Link
                  key={n.slug}
                  href={`/app/${role}${n.slug ? "/" + n.slug : ""}`}
                  onClick={() => setDrawer(false)}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? n.label : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-[var(--radius-md)] px-2.5 py-2 text-sm font-medium transition-colors duration-[var(--dur-instant)]",
                    active ? "text-text-1" : "text-text-3 hover:bg-panel-2/60 hover:text-text-1"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="sidebar-active-indicator"
                      transition={reduced ? { duration: 0 } : SPRING}
                      className="absolute inset-0 rounded-[var(--radius-md)] bg-accent-soft ring-1 ring-inset ring-[var(--accent-ring)]"
                      aria-hidden
                    />
                  )}
                  <n.icon
                    className={cn(
                      "relative z-10 h-4 w-4 shrink-0 transition-colors duration-[var(--dur-instant)]",
                      active ? "text-accent-text" : "text-text-3 group-hover:text-text-1"
                    )}
                    strokeWidth={1.75}
                  />
                  <span className={cn("relative z-10 truncate", collapsed && "lg:hidden")}>
                    {n.label}
                  </span>
                </Link>
              );
            })}
          </LayoutGroup>
        </nav>

        <div
          className={cn(
            "m-2.5 rounded-[var(--radius-md)] border border-[var(--health-tight-ring)] bg-[var(--health-tight-bg)] p-2.5 text-[11px] leading-snug text-[var(--health-tight-text)]",
            collapsed && "lg:hidden"
          )}
        >
          <p className="mb-0.5 flex items-center gap-1 font-semibold">
            <ShieldAlert className="h-3 w-3 shrink-0" strokeWidth={1.75} />
            {cloud ? "Connected to Supabase" : "Prototype mode"}
          </p>
          {cloud
            ? "Signed in. What you see and change is limited by your role in the database."
            : "Demo data in your browser only. Roles are switchable views, not real access control."}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden items-center gap-2 border-t border-line px-4 py-3 text-xs font-medium text-text-3 transition-colors duration-[var(--dur-instant)] hover:bg-panel-2/50 hover:text-text-1 lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
              Collapse
            </>
          )}
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={cn(
            "sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-3 backdrop-blur-[8px] transition-[border-color,background-color,box-shadow] duration-[var(--dur-fast)] sm:gap-3 sm:px-5",
            scrolled
              ? "border-line bg-app/90 shadow-[var(--shadow-sm)]"
              : "border-transparent bg-app/75"
          )}
        >
          <button
            type="button"
            className="rounded-[var(--radius-md)] p-2 text-text-2 transition-colors hover:bg-panel-2 hover:text-text-1 lg:hidden"
            onClick={() => setDrawer(true)}
            aria-label="Open navigation"
          >
            <MenuIcon className="h-5 w-5" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command search"
            className="flex h-9 max-w-sm flex-1 items-center gap-2 rounded-[var(--radius-md)] border border-line bg-panel px-3 text-left text-sm text-text-3 transition-[border-color,background-color] duration-[var(--dur-instant)] hover:border-line-strong hover:bg-panel-2"
          >
            <Search className="h-4 w-4 shrink-0 text-text-3" strokeWidth={1.75} />
            <span className="min-w-0 flex-1 truncate">Search subjects, pages, topics…</span>
            <kbd className="hidden rounded-[var(--radius-sm)] border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-[10px] font-medium text-text-3 sm:inline-block">
              ⌘K
            </kbd>
          </button>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-[var(--radius-md)] border border-line bg-panel px-2.5 py-1.5 text-xs text-text-3 xl:flex">
              <CalendarRange className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="font-medium text-text-1">{ROLE_META[role].short}</span>
              <span aria-hidden>·</span>
              <span>{campusLabel}</span>
              <span aria-hidden>·</span>
              <span>{SEMESTER_LABEL}</span>
            </span>

            {!cloud && <RoleSwitcher role={role} onSwitch={switchRole} />}

            <ThemeToggleButton />

            <Notifications role={role} />

            <Menu
              label="Profile menu"
              trigger={
                <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-fg shadow-[var(--shadow-sm)]">
                  {state.profiles[role].name
                    .split(" ")
                    .map((w) => w[0])
                    .slice(-2)
                    .join("")}
                </span>
              }
            >
              {(close) => (
                <>
                  <div className="px-2.5 py-2">
                    <p className="text-sm font-medium text-text-1">{state.profiles[role].name}</p>
                    <p className="text-xs text-text-3">{persona.title}</p>
                  </div>
                  <div className="my-1 border-t border-line" />
                  <MenuItem
                    icon={<Settings className="h-4 w-4" strokeWidth={1.75} />}
                    onClick={() => {
                      close();
                      setSettings(true);
                    }}
                  >
                    Profile settings
                  </MenuItem>
                  {!cloud && (
                    <MenuItem
                      icon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
                      onClick={() => {
                        close();
                        setConfirmReset(true);
                      }}
                    >
                      Reset demo data
                    </MenuItem>
                  )}
                  <MenuItem
                    icon={<LogOut className="h-4 w-4" strokeWidth={1.75} />}
                    danger
                    onClick={() => {
                      close();
                      logout();
                      router.push("/login");
                    }}
                  >
                    {cloud ? "Sign out" : "Sign out of demo"}
                  </MenuItem>
                </>
              )}
            </Menu>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-3 py-3 sm:px-5">
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-text-3">
              {crumbs.map((c, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="h-3 w-3" strokeWidth={1.75} />}
                  {c.href ? (
                    <Link href={c.href} className="transition-colors hover:text-text-1">
                      {c.label}
                    </Link>
                  ) : (
                    <span className={i === crumbs.length - 1 ? "font-medium text-text-2" : ""}>
                      {c.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
            <h1 className="mt-0.5 truncate text-xl font-semibold tracking-tight text-text-1">
              {title}
            </h1>
          </div>
          <HealthTicker />
        </div>

        <OfflineBanner />

        <main id="main" className="min-w-0 flex-1 px-3 py-5 sm:px-5">
          <PageTransition routeKey={`${role}/${slug}`}>{children}</PageTransition>
        </main>
        <Footer className="px-3 pb-4 sm:px-5" />
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} role={role} />
      <SettingsDialog open={settings} onClose={() => setSettings(false)} role={role} />
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset demo data?"
        confirmLabel="Reset"
        danger
        message="This discards all changes you made in this browser and restores the original sample dataset."
        onConfirm={() => {
          resetData();
          toast("success", "Demo data restored");
        }}
      />
    </div>
  );
}

function ThemeToggleButton() {
  const { theme, toggleTheme } = useTheme();
  const reduced = usePrefersReducedMotion();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
      title={`Theme: ${theme}`}
      className="grid h-8 w-8 place-items-center rounded-[var(--radius-md)] border border-line bg-panel text-text-2 transition-[color,border-color,background-color,transform] duration-[var(--dur-instant)] hover:border-line-strong hover:bg-panel-2 hover:text-text-1 active:scale-[0.98]"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          initial={reduced ? { opacity: 0 } : { opacity: 0, rotate: -25, scale: 0.85 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 25, scale: 0.85 }}
          transition={{ duration: reduced ? DURATION.instant : DURATION.fast, ease: EASE.standard }}
          className="grid place-items-center"
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" strokeWidth={1.75} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.75} />
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function HealthTicker() {
  const items = useScopedSubjects();
  const counts = healthCounts(items.map((i) => i.m));
  return (
    <div className="flex items-center gap-1.5" role="status" aria-label="Academic system health">
      <span className="mr-1 hidden text-[10px] font-semibold uppercase tracking-widest text-text-3 sm:inline">
        Health
      </span>
      {(Object.keys(counts) as Health[]).map((h) => {
        const ui = HEALTH_UI[h];
        return (
          <span
            key={h}
            title={`${counts[h]} subject(s) ${ui.label}`}
            style={ui.badgeStyle}
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] px-2 py-1 text-[11px] font-semibold tabular-nums"
          >
            <span
              className={cn("h-1.5 w-1.5 rounded-full", ui.dotStyle, h === "DANGER" && "danger-pulse")}
              aria-hidden
            />
            {counts[h]}
            <span className="hidden font-medium opacity-85 md:inline">{ui.label}</span>
          </span>
        );
      })}
    </div>
  );
}

function RoleSwitcher({ role, onSwitch }: { role: Role; onSwitch: (r: Role) => void }) {
  return (
    <>
      <div
        className="hidden items-center gap-1 rounded-[var(--radius-md)] border border-line bg-panel p-1 md:flex"
        role="group"
        aria-label="Demo role switcher"
      >
        <span className="pl-2 pr-1 text-[10px] font-semibold uppercase tracking-wider text-text-3">
          View
        </span>
        {(Object.keys(ROLE_META) as Role[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => onSwitch(r)}
            aria-pressed={r === role}
            className={cn(
              "rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors duration-[var(--dur-instant)]",
              r === role
                ? "bg-accent text-accent-fg shadow-[var(--shadow-sm)]"
                : "text-text-2 hover:bg-panel-2 hover:text-text-1"
            )}
          >
            {ROLE_META[r].short}
          </button>
        ))}
      </div>
      <div className="md:hidden">
        <Menu
          label="Switch demo role"
          trigger={
            <span className="flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-[var(--accent-ring)] bg-accent-soft px-2 text-xs font-medium text-accent-text">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
              {ROLE_META[role].short}
            </span>
          }
        >
          {(close) => (
            <>
              <p className="px-2.5 py-1.5 text-[11px] text-text-3">
                Demo view only. Not real access control.
              </p>
              {(Object.keys(ROLE_META) as Role[]).map((r) => (
                <MenuItem
                  key={r}
                  onClick={() => {
                    close();
                    onSwitch(r);
                  }}
                >
                  {ROLE_META[r].label}
                  {r === role && " ✓"}
                </MenuItem>
              ))}
            </>
          )}
        </Menu>
      </div>
    </>
  );
}

function Notifications({ role }: { role: Role }) {
  const { state, markRead } = useStore();
  const list = state.notifications.filter((n) => n.roles.includes(role));
  const unread = list.filter((n) => !n.read).length;
  const newestId = list[0]?.id ?? "";

  return (
    <Menu
      label={`Notifications, ${unread} unread`}
      trigger={
        <span className="relative grid h-8 w-8 place-items-center rounded-[var(--radius-md)] border border-line bg-panel text-text-2 transition-colors hover:border-line-strong hover:bg-panel-2 hover:text-text-1">
          <Bell className="h-4 w-4" strokeWidth={1.75} />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center">
              <span
                key={newestId}
                className="bell-pulse-once pointer-events-none absolute inset-0 rounded-full bg-accent"
                aria-hidden
              />
              <span className="relative grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-fg tabular-nums">
                {unread}
              </span>
            </span>
          )}
        </span>
      }
    >
      {() => (
        <div className="w-80 max-w-[85vw]">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <p className="text-sm font-medium text-text-1">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => markRead()}
                className="text-xs font-medium text-accent-text hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-80 overflow-y-auto">
            {list.length === 0 && (
              <li className="px-3 py-6 text-center text-xs text-text-3">You&apos;re all caught up.</li>
            )}
            {list.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="flex w-full gap-2 rounded-[var(--radius-md)] px-2.5 py-2 text-left transition-colors hover:bg-panel-2"
                >
                  <span
                    className={cn(
                      "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
                      n.read ? "bg-transparent" : "bg-accent"
                    )}
                  />
                  <span>
                    <span className="block text-sm font-medium text-text-1">{n.title}</span>
                    <span className="block text-xs text-text-2">{n.body}</span>
                    <span className="text-[10px] text-text-3">{n.time}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Menu>
  );
}

interface PaletteEntry {
  key: string;
  label: string;
  sub: string;
  group: "Pages" | "Subjects" | "Topics" | "Faculty" | "Actions";
  action: () => void;
}

function CommandPalette({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: Role;
}) {
  const items = useScopedSubjects();
  const { state } = useStore();
  const persona = usePersona();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  const entries = useMemo<PaletteEntry[]>(() => {
    const t = q.trim().toLowerCase();
    const out: PaletteEntry[] = [];

    NAV[role].forEach((n) => {
      const href = `/app/${role}${n.slug ? "/" + n.slug : ""}`;
      if (!t || n.label.toLowerCase().includes(t)) {
        out.push({
          key: `nav-${n.slug}`,
          label: n.label,
          sub: `${ROLE_META[role].short} workspace`,
          group: "Pages",
          action: () => router.push(href),
        });
      }
    });

    items.forEach(({ subject: s }) => {
      if (!t || `${s.name} ${s.code}`.toLowerCase().includes(t)) {
        out.push({
          key: `subj-${s.id}`,
          label: `${s.name} (${s.code})`,
          sub: "Subject",
          group: "Subjects",
          action: () => router.push(subjectHref(role, s.id)),
        });
      }
      if (t.length >= 2) {
        s.topics.forEach((tp) => {
          if (tp.name.toLowerCase().includes(t)) {
            out.push({
              key: `topic-${s.id}-${tp.id}`,
              label: tp.name,
              sub: `${s.name} · ${tp.unit}`,
              group: "Topics",
              action: () => router.push(subjectHref(role, s.id)),
            });
          }
        });
      }
    });

    if (role === "admin" || role === "manager") {
      state.faculty
        .filter(
          (f) =>
            (role === "admin" || f.campusId === persona.campusId) &&
            (!t || f.name.toLowerCase().includes(t))
        )
        .forEach((f) => {
          out.push({
            key: `fac-${f.id}`,
            label: f.name,
            sub: `Faculty · ${f.specialty}`,
            group: "Faculty",
            action: () => router.push(`/app/${role}/faculty`),
          });
        });
    }

    const themeLabel = `Switch to ${theme === "dark" ? "light" : "dark"} theme`;
    if (!t || themeLabel.toLowerCase().includes(t) || "theme".includes(t)) {
      out.push({
        key: "act-theme",
        label: themeLabel,
        sub: "Appearance",
        group: "Actions",
        action: toggleTheme,
      });
    }

    return out.slice(0, 12);
  }, [q, items, role, state.faculty, persona.campusId, router, theme, toggleTheme]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const activeIdx = entries.length ? Math.min(idx, entries.length - 1) : 0;

  const run = useCallback(
    (entry: PaletteEntry) => {
      entry.action();
      setQ("");
      setIdx(0);
      onClose();
    },
    [onClose]
  );

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{
              opacity: 0,
              transition: { duration: exitDuration(DURATION.fast), ease: EASE.exit },
            }}
            transition={{ duration: reduced ? DURATION.instant : DURATION.fast, ease: EASE.standard }}
            className="fixed inset-0 bg-[var(--surface-overlay)] backdrop-blur-[8px]"
            onClick={() => {
              setQ("");
              onClose();
            }}
            aria-hidden
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reduced
                ? { opacity: 0 }
                : {
                    opacity: 0,
                    scale: 0.96,
                    transition: { duration: exitDuration(DURATION.fast), ease: EASE.exit },
                  }
            }
            transition={{
              duration: reduced ? DURATION.instant : DURATION.fast,
              ease: EASE.emphasized,
            }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-[var(--radius-lg)] border border-line-strong bg-panel shadow-[var(--shadow-lg)]"
          >
            <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-text-3" strokeWidth={1.75} />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setIdx((i) => (entries.length ? (i + 1) % entries.length : 0));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setIdx((i) => (entries.length ? (i - 1 + entries.length) % entries.length : 0));
                  } else if (e.key === "Enter" && entries[activeIdx]) {
                    e.preventDefault();
                    run(entries[activeIdx]);
                  }
                }}
                placeholder="Jump to a page, subject, topic, or faculty…"
                className="h-8 flex-1 bg-transparent text-sm text-text-1 placeholder:text-text-3 focus:outline-none"
                aria-label="Command palette search"
              />
              <kbd className="rounded-[var(--radius-sm)] border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-[10px] text-text-3">
                ESC
              </kbd>
            </div>

            <ul className="max-h-80 overflow-y-auto p-1.5" role="listbox">
              {entries.length === 0 ? (
                <li className="px-3 py-6 text-center text-xs text-text-3">
                  No matching navigation or academic items.
                </li>
              ) : (
                entries.map((entry, i) => {
                  const selected = i === activeIdx;
                  return (
                    <li key={entry.key} role="option" aria-selected={selected}>
                      <button
                        type="button"
                        onMouseEnter={() => setIdx(i)}
                        onClick={() => run(entry)}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] px-3 py-2 text-left transition-colors duration-[var(--dur-instant)]",
                          selected ? "bg-accent-soft text-text-1" : "text-text-2 hover:bg-panel-2"
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-text-1">
                            {entry.label}
                          </span>
                          <span className="block truncate text-[11px] text-text-3">
                            {entry.group} · {entry.sub}
                          </span>
                        </span>
                        {selected && (
                          <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-accent-text" strokeWidth={1.75} />
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

function SettingsDialog({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: Role;
}) {
  const { state } = useStore();
  return (
    <SettingsDialogInner
      key={`${role}-${open ? "open" : "closed"}`}
      open={open}
      onClose={onClose}
      role={role}
      initialProfile={state.profiles[role]}
    />
  );
}

function SettingsDialogInner({
  open,
  onClose,
  role,
  initialProfile,
}: {
  open: boolean;
  onClose: () => void;
  role: Role;
  initialProfile: { name: string; email: string; emailAlerts: boolean; weeklyDigest: boolean };
}) {
  const { saveProfile, cloud } = useStore();
  const toast = useToast();
  const [p, setP] = useState(initialProfile);
  const [err, setErr] = useState<{ name?: string; email?: string }>({});

  const save = () => {
    const e: typeof err = {};
    if (p.name.trim().length < 2) e.name = "Enter your name";
    if (!/^\S+@\S+\.\S+$/.test(p.email)) e.email = "Enter a valid email";
    setErr(e);
    if (Object.keys(e).length) return;
    saveProfile(role, p);
    toast("success", cloud ? "Profile saved" : "Profile saved (stored locally)");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Profile settings"
      description={cloud ? "Profile preferences." : "Saved only in this browser."}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Display name" error={err.name}>
          {(a) => (
            <Input
              {...a}
              value={p.name}
              onChange={(e) => setP({ ...p, name: e.target.value })}
            />
          )}
        </Field>
        <Field label="Email" error={err.email}>
          {(a) => (
            <Input
              {...a}
              type="email"
              value={p.email}
              onChange={(e) => setP({ ...p, email: e.target.value })}
            />
          )}
        </Field>
        <div className="space-y-2.5 pt-1">
          <Checkbox
            checked={p.emailAlerts}
            onChange={(emailAlerts) => setP({ ...p, emailAlerts })}
            label="Email me alerts (demo preference)"
          />
          <Checkbox
            checked={p.weeklyDigest}
            onChange={(weeklyDigest) => setP({ ...p, weeklyDigest })}
            label="Weekly digest (demo preference)"
          />
        </div>
      </div>
    </Modal>
  );
}
