import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  trend?: string;
  trendPositive?: boolean;
  iconColor?: string;
  iconBg?: string;
  accentClass?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  description,
  icon: Icon,
  trend,
  trendPositive = true,
  iconColor = "text-primary",
  iconBg = "bg-primary/10",
  accentClass = "",
}: MetricCardProps) {
  const displaySubtitle = subtitle || description;

  return (
    <Card
      data-motion="kpi"
      className={`rounded-xl border border-border bg-card text-card-foreground shadow-xs hover:border-ring/30 transition-all duration-150 ${accentClass}`}
    >
      <CardContent className="p-5 flex flex-col justify-between h-full">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground truncate">{title}</span>
          <div className={`h-8 w-8 rounded-lg ${iconBg} ${iconColor} flex items-center justify-center shrink-0`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3">
          <div className="text-2xl font-bold tracking-tight text-foreground">
            <AnimatedNumber value={value} />
          </div>
          <div className="mt-1 flex items-center gap-2">
            {trend && (
              <Badge
                variant={trendPositive ? "success" : "destructive"}
                className="text-[10px] h-4.5 px-1.5"
              >
                {trend}
              </Badge>
            )}
            {displaySubtitle && (
              <span className="text-[11px] text-muted-foreground truncate">{displaySubtitle}</span>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
