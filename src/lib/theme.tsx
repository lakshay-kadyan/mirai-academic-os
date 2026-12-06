"use client";
import { createContext, useCallback, useContext, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";

export type ThemePreference = "system" | "dark" | "light";
export type ResolvedTheme = "dark" | "light";

const STORAGE_KEY = "mirai-theme";

interface ThemeCtx {
  preference: ThemePreference;
  theme: ResolvedTheme;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

const Ctx = createContext<ThemeCtx>({
  preference: "system",
  theme: "dark",
  setPreference: () => {},
  toggleTheme: () => {},
});

const listeners = new Set<() => void>();
function emitThemeChange() {
  listeners.forEach((l) => l());
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "dark" || v === "light" || v === "system") return v;
  } catch {
    /* ignore storage error */
  }
  return "system";
}

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === "dark" || pref === "light") return pref;
  if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches) {
    return "light";
  }
  return "dark";
}

function getResolvedSnapshot(): ResolvedTheme {
  return resolveTheme(readStoredPreference());
}

function subscribeTheme(cb: () => void) {
  listeners.add(cb);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(cb);
    };
  }
  const mq = window.matchMedia("(prefers-color-scheme: light)");
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  mq.addEventListener("change", cb);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", cb);
    window.removeEventListener("storage", onStorage);
  };
}

function applyThemeToDom(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore<ThemePreference>(
    subscribeTheme,
    readStoredPreference,
    () => "system"
  );
  const theme = useSyncExternalStore<ResolvedTheme>(
    subscribeTheme,
    getResolvedSnapshot,
    () => "dark"
  );

  useLayoutEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setPreference = useCallback((pref: ThemePreference) => {
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      /* ignore */
    }
    applyThemeToDom(resolveTheme(pref));
    emitThemeChange();
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemePreference = getResolvedSnapshot() === "dark" ? "light" : "dark";
    setPreference(next);
  }, [setPreference]);

  return (
    <Ctx.Provider value={{ preference, theme, setPreference, toggleTheme }}>
      {children}
    </Ctx.Provider>
  );
}

export const useTheme = () => useContext(Ctx);
