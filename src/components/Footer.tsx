"use client";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const getYear = () => new Date().getFullYear();

/** Copyright line shown at the bottom of every page. The year is set in the browser so the build never freezes it. */
export function Footer({ className = "" }: { className?: string }) {
  const year = useSyncExternalStore(subscribe, getYear, () => 2026);
  return (
    <footer className={`text-center text-xs text-text-3 ${className}`}>
      © {year} Mirai Academic OS. This website was created by{" "}
      <span className="font-medium text-text-2">Lakshay Kadyan</span>. All rights reserved.
    </footer>
  );
}
