"use client";

import { useRef, type ReactNode } from "react";
import { usePageEntrance } from "@/hooks/useMotion";

interface MotionPageShellProps {
  children: ReactNode;
  /** Changing this key (e.g. current route pathname) triggers a fresh entrance choreography. */
  routeKey?: string | number | null;
  className?: string;
}

/**
 * Reusable GSAP page-transition wrapper that choreographs header, KPI cards,
 * and main content containers on mount / route switch.
 */
export function MotionPageShell({
  children,
  routeKey,
  className,
}: MotionPageShellProps) {
  const scopeRef = useRef<HTMLDivElement | null>(null);
  usePageEntrance(scopeRef, { triggerKey: routeKey });

  return (
    <div ref={scopeRef} className={className}>
      {children}
    </div>
  );
}
