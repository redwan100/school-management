import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";

interface DashboardBannerProps {
  badgeText: string;
  badgeSubtext?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  buttonText?: string;
  onButtonClick?: () => void;
}

export function DashboardBanner({
  badgeText,
  badgeSubtext,
  title,
  description,
  actions,
  buttonText,
  onButtonClick,
}: DashboardBannerProps) {
  return (
    <div
      data-motion="header"
      className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-xl border border-border bg-gradient-to-r from-card via-muted/40 to-card text-foreground shadow-xs"
    >
      <div className="space-y-1.5 max-w-2xl">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="info" className="text-[11px] font-medium">
            {badgeText}
          </Badge>
          {badgeSubtext && (
            <span className="text-[11px] text-muted-foreground">{badgeSubtext}</span>
          )}
        </div>
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 md:shrink-0">
        {actions}
        {buttonText && onButtonClick && (
          <Button
            size="sm"
            onClick={onButtonClick}
            className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            {buttonText}
          </Button>
        )}
      </div>
    </div>
  );
}
