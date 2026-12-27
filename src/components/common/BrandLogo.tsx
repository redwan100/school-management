"use client";

import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  logoUrl?: string | null;
  schoolName?: string;
  className?: string;
  iconClassName?: string;
}

/**
 * Displays the configured institution logo image with a clean vector emblem fallback
 * when no logo is uploaded or if an image fails to load.
 */
export function BrandLogo({
  logoUrl,
  schoolName = "School Logo",
  className,
  iconClassName,
}: BrandLogoProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(logoUrl && logoUrl.trim() && failedSrc !== logoUrl);

  if (showImage) {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-xl border border-border/80 bg-white dark:bg-card flex items-center justify-center shrink-0 shadow-xs",
          className
        )}
      >
        <img
          src={logoUrl!}
          alt={schoolName}
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(logoUrl || null)}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold shadow-xs shrink-0",
        className
      )}
    >
      <GraduationCap className={cn("h-4 w-4", iconClassName)} />
    </div>
  );
}
