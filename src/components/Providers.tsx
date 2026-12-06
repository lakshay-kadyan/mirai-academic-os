"use client";
import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { StoreProvider } from "@/lib/store";
import { ThemeProvider } from "@/lib/theme";
import { ToastProvider } from "@/components/ui";

export const Providers = ({ children }: { children: ReactNode }) => (
  <ThemeProvider>
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <StoreProvider>{children}</StoreProvider>
      </ToastProvider>
    </MotionConfig>
  </ThemeProvider>
);
