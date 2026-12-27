"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ShadcnSelect } from "@/components/ui/form-field";
import { cn } from "@/lib/utils";
import { BarChart3, FileText, Grid3X3, Pin, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";

interface NoticeAnalyticsChartsProps {
  notices: any[];
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const AUDIENCE_BUCKETS = [
  { key: "ALL", label: "All", fullLabel: "All Campus" },
  { key: "TEACHERS", label: "Faculty", fullLabel: "Teachers Only" },
  { key: "STUDENTS", label: "Students", fullLabel: "Students Only" },
  { key: "PARENTS", label: "Parents", fullLabel: "Parents Only" },
] as const;

const HEATMAP_ROWS = [
  { key: "ALL", label: "Campus" },
  { key: "TEACHERS", label: "Faculty" },
  { key: "STUDENTS", label: "Students" },
  { key: "PARENTS", label: "Parents" },
  { key: "PINNED", label: "Pinned" },
] as const;

/** Build smooth monotonic-safe cubic bezier SVG path clamped so curve never dips below 0 */
function buildSmoothPath(
  points: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number,
): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  const clampY = (y: number) => Math.min(maxY, Math.max(minY, y));

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(
      2,
    )}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function NoticeAnalyticsCharts({ notices }: NoticeAnalyticsChartsProps) {
  const [barMode, setBarMode] = useState<"MONTHLY" | "AUDIENCE">("MONTHLY");

  // Determine reference year from real notices (latest notice year, fallback current year)
  const displayYear = useMemo(() => {
    let latest = 0;
    for (const n of notices) {
      const d = n.createdAt ? new Date(n.createdAt) : null;
      if (d && !Number.isNaN(d.getTime())) {
        latest = Math.max(latest, d.getFullYear());
      }
    }
    return latest || new Date().getFullYear();
  }, [notices]);

  // CHART 1 DATA: 100% real monthly counts or audience counts
  const monthlyBars = useMemo(() => {
    const base = MONTHS.map((m, idx) => ({
      index: idx,
      label: m,
      fullLabel: `${m}, ${displayYear}`,
      totalCount: 0,
      priorityOrPdfCount: 0,
    }));

    for (const n of notices) {
      const d = n.createdAt ? new Date(n.createdAt) : null;
      if (!d || Number.isNaN(d.getTime())) continue;
      if (d.getFullYear() !== displayYear) continue;
      const bucket = base[d.getMonth()];
      if (!bucket) continue;
      bucket.totalCount += 1;
      if (n.isPinned || n.attachmentUrl) {
        bucket.priorityOrPdfCount += 1;
      }
    }

    return base;
  }, [notices, displayYear]);

  const audienceBars = useMemo(() => {
    return AUDIENCE_BUCKETS.map((aud, idx) => {
      const matched = notices.filter(
        (n) => (n.targetAudience || "ALL") === aud.key,
      );
      return {
        index: idx,
        label: aud.label,
        fullLabel: aud.fullLabel,
        totalCount: matched.length,
        priorityOrPdfCount: matched.filter((n) => n.isPinned || n.attachmentUrl)
          .length,
      };
    });
  }, [notices]);

  const visibleBars = barMode === "MONTHLY" ? monthlyBars : audienceBars;

  const defaultActiveBarIdx = useMemo(() => {
    for (let i = visibleBars.length - 1; i >= 0; i--) {
      if (visibleBars[i].totalCount > 0) return i;
    }
    return 0;
  }, [visibleBars]);

  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const activeBarIdx =
    hoveredBarIdx !== null && hoveredBarIdx < visibleBars.length
      ? hoveredBarIdx
      : defaultActiveBarIdx;

  const maxBarCount = useMemo(
    () => Math.max(...visibleBars.map((b) => b.totalCount), 1),
    [visibleBars],
  );

  // CHART 2 DATA: 100% real cumulative & monthly circular count across Jan-Dec of displayYear
  const trendPoints = useMemo(
    () =>
      monthlyBars.reduce<
        Array<{
          idx: number;
          label: string;
          fullLabel: string;
          monthlyCount: number;
          cumulativeCount: number;
        }>
      >((acc, m, idx) => {
        const prevTotal = acc.length > 0 ? acc[acc.length - 1].cumulativeCount : 0;
        acc.push({
          idx,
          label: m.label,
          fullLabel: m.fullLabel,
          monthlyCount: m.totalCount,
          cumulativeCount: prevTotal + m.totalCount,
        });
        return acc;
      }, []),
    [monthlyBars]
  );

  const defaultActiveTrendIdx = useMemo(() => {
    for (let i = trendPoints.length - 1; i >= 0; i--) {
      if (trendPoints[i].monthlyCount > 0) return i;
    }
    return Math.max(0, trendPoints.length - 1);
  }, [trendPoints]);

  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
  const activeTrendIdx =
    hoveredTrendIdx !== null && hoveredTrendIdx < trendPoints.length
      ? hoveredTrendIdx
      : defaultActiveTrendIdx;

  const svgWidth = 420;
  const svgHeight = 192;
  const padLeft = 28;
  const padRight = 18;
  const padTop = 34;
  const padBottom = 28;
  const usableW = svgWidth - padLeft - padRight;
  const usableH = svgHeight - padTop - padBottom;

  const trendMax = useMemo(
    () => Math.max(...trendPoints.map((p) => p.cumulativeCount), 1),
    [trendPoints],
  );

  const coords = useMemo(
    () =>
      trendPoints.map((p, i) => ({
        ...p,
        x: padLeft + (i / Math.max(1, trendPoints.length - 1)) * usableW,
        y: padTop + usableH - (p.cumulativeCount / trendMax) * usableH,
      })),
    [trendPoints, trendMax, usableW, usableH],
  );

  const linePath = useMemo(
    () => buildSmoothPath(coords, padTop, padTop + usableH),
    [coords, padTop, usableH],
  );

  const areaPath = useMemo(() => {
    if (coords.length === 0) return "";
    const first = coords[0];
    const last = coords[coords.length - 1];
    const baseLine = (padTop + usableH).toFixed(2);
    return `${linePath} L ${last.x.toFixed(2)} ${baseLine} L ${first.x.toFixed(
      2,
    )} ${baseLine} Z`;
  }, [linePath, coords, padTop, usableH]);

  const activeCoord = coords[activeTrendIdx] || coords[0];

  const yAxisTicks = useMemo(() => {
    const mid = Math.ceil(trendMax / 2);
    return Array.from(new Set([0, mid, trendMax])).sort((a, b) => a - b);
  }, [trendMax]);

  // CHART 3 DATA: 100% real Weekday x Channel/Pinned matrix from notice createdAt timestamps
  const heatmapGrid = useMemo(() => {
    const matrix: Record<string, Record<number, number>> = {};
    for (const row of HEATMAP_ROWS) {
      matrix[row.key] = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    }

    for (const n of notices) {
      const d = n.createdAt ? new Date(n.createdAt) : null;
      if (!d || Number.isNaN(d.getTime())) continue;
      const dayIdx = d.getDay();
      const aud = String(n.targetAudience || "ALL").toUpperCase();
      if (matrix[aud]) {
        matrix[aud][dayIdx] = (matrix[aud][dayIdx] || 0) + 1;
      }
      if (n.isPinned) {
        matrix.PINNED[dayIdx] = (matrix.PINNED[dayIdx] || 0) + 1;
      }
    }

    return matrix;
  }, [notices]);

  const [hoveredCell, setHoveredCell] = useState<{
    rowLabel: string;
    dayLabel: string;
    count: number;
  } | null>(null);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* CHART 1: Pill-Top Gradient + Diagonal-Hatched Bar Chart (100% Real Data) */}
      <Card className="xl:col-span-5 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
        <CardHeader className="p-4 sm:p-5 pb-2 flex flex-row flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0">
                <BarChart3 className="h-3.5 w-3.5" />
              </div>
              <CardTitle className="text-sm font-bold text-foreground">
                Notice Distribution ({displayYear})
              </CardTitle>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pl-0.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-chart-2 shadow-2xs" />
                Total Circulars
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-chart-4" />
                Pinned / PDF
              </span>
            </div>
          </div>

          <div className="w-[132px]">
            <ShadcnSelect
              size="sm"
              value={barMode}
              onValueChange={(v) => {
                setBarMode(v as "MONTHLY" | "AUDIENCE");
                setHoveredBarIdx(null);
              }}
              className="rounded-xl bg-muted/50 border-border/80 text-xs font-semibold"
              options={[
                { value: "MONTHLY", label: "Monthly (12M)" },
                { value: "AUDIENCE", label: "By Audience" },
              ]}
            />
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 pt-2 flex-1 flex flex-col justify-end">
          <div className="relative pt-14 pb-1">
            <div
              className="grid gap-1.5 sm:gap-2 items-end h-44"
              style={{
                gridTemplateColumns: `repeat(${visibleBars.length}, minmax(0, 1fr))`,
              }}
            >
              {visibleBars.map((bar, idx) => {
                const isActive = idx === activeBarIdx;
                const hasRealData = bar.totalCount > 0;
                const heightPct = hasRealData
                  ? Math.max(
                      24,
                      Math.round((bar.totalCount / maxBarCount) * 100),
                    )
                  : 6;
                const innerPct =
                  hasRealData && bar.priorityOrPdfCount > 0
                    ? Math.max(
                        24,
                        Math.min(
                          90,
                          Math.round(
                            (bar.priorityOrPdfCount / bar.totalCount) * 100,
                          ),
                        ),
                      )
                    : 0;

                return (
                  <div
                    key={bar.label}
                    onMouseEnter={() => setHoveredBarIdx(idx)}
                    onClick={() => setHoveredBarIdx(idx)}
                    className="relative h-full flex flex-col items-center justify-end group cursor-pointer select-none"
                  >
                    {isActive && (
                      <div className="absolute -top-14 left-1/2 -translate-x-1/2 z-20 pointer-events-none animate-in fade-in-0 zoom-in-95 duration-150">
                        <div className="rounded-xl border border-border/90 bg-popover/95 backdrop-blur-md shadow-lg px-2.5 py-1.5 min-w-[108px] text-left">
                          <p className="text-[10px] font-bold text-foreground whitespace-nowrap">
                            {bar.fullLabel}
                          </p>
                          <div className="mt-0.5 space-y-0.5 text-[10px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                <span className="h-2 w-2 rounded-full bg-chart-2" />
                                Notices
                              </span>
                              <strong className="text-foreground font-bold">
                                {bar.totalCount}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-muted-foreground">
                                <span className="h-2 w-2 rounded-full bg-chart-4" />
                                Pinned/PDF
                              </span>
                              <strong className="text-foreground font-bold">
                                {bar.priorityOrPdfCount}
                              </strong>
                            </div>
                          </div>
                        </div>
                        <div className="mx-auto mt-1 h-2 w-2 rounded-full bg-chart-4 ring-4 ring-chart-4/25" />
                      </div>
                    )}

                    {/* Outer Pill Capsule Bar */}
                    <div
                      className={cn(
                        "relative w-full max-w-[30px] rounded-t-xl rounded-b-lg overflow-hidden transition-all duration-300 ease-out border",
                        !hasRealData
                          ? isActive
                            ? "bg-muted/80 border-primary/40"
                            : "bg-muted/40 border-border/60"
                          : isActive
                            ? "bg-gradient-to-t from-chart-4/85 via-chart-4 to-amber-300 dark:to-chart-4 border-chart-4 shadow-md shadow-chart-4/20 scale-[1.03]"
                            : "bg-gradient-to-t from-chart-2/35 via-chart-2/75 to-chart-2 border-chart-2/30 group-hover:brightness-110",
                      )}
                      style={{
                        height: `${heightPct}%`,
                        minHeight: hasRealData ? "28px" : "8px",
                      }}
                    >
                      {innerPct > 0 && (
                        <div
                          className={cn(
                            "absolute inset-x-1 bottom-1 rounded-lg border transition-all duration-300",
                            isActive
                              ? "border-primary-foreground/50"
                              : "border-primary-foreground/35",
                          )}
                          style={{
                            height: `${innerPct}%`,
                            backgroundImage:
                              "repeating-linear-gradient(-45deg, rgba(255,255,255,0.26) 0px, rgba(255,255,255,0.26) 2px, transparent 2px, transparent 6px)",
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="grid gap-1.5 sm:gap-2 mt-2.5"
              style={{
                gridTemplateColumns: `repeat(${visibleBars.length}, minmax(0, 1fr))`,
              }}
            >
              {visibleBars.map((bar, idx) => {
                const isActive = idx === activeBarIdx;
                return (
                  <button
                    key={bar.label}
                    type="button"
                    onClick={() => setHoveredBarIdx(idx)}
                    className={cn(
                      "mx-auto px-1.5 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer",
                      isActive
                        ? "bg-foreground text-background shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {bar.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CHART 2: Real Cumulative Circular Growth Spline Chart (Reference Image 2) */}
      <Card className="xl:col-span-4 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
        <CardHeader className="p-4 sm:p-5 pb-2 flex flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
              <TrendingUp className="h-3.5 w-3.5" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Cumulative Circulars
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">
                Real published notices over {displayYear}
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[10px] font-bold bg-primary/10 text-primary border-primary/25 rounded-full"
          >
            {notices.length} Total
          </Badge>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 pt-1 flex-1 flex flex-col justify-between">
          <div className="relative w-full">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-48 overflow-visible select-none"
            >
              <defs>
                <filter
                  id="noticeLineGlow"
                  x="-20%"
                  y="-20%"
                  width="140%"
                  height="140%"
                >
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>

                <pattern
                  id="noticeDotGrid"
                  width="12"
                  height="12"
                  patternUnits="userSpaceOnUse"
                >
                  <rect
                    x="1"
                    y="1"
                    width="9"
                    height="9"
                    rx="2"
                    fill="var(--primary)"
                    fillOpacity="0.14"
                  />
                </pattern>

                <linearGradient id="noticeAreaFade" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--primary)"
                    stopOpacity="0.34"
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--primary)"
                    stopOpacity="0.02"
                  />
                </linearGradient>

                <linearGradient
                  id="noticeScrubberGrad"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--primary)"
                    stopOpacity="0.32"
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--primary)"
                    stopOpacity="0.08"
                  />
                </linearGradient>

                <clipPath id="noticeAreaClip">
                  <path d={areaPath} />
                </clipPath>
              </defs>

              {/* Real Y-Axis Scale Guidelines */}
              {yAxisTicks.map((tickVal) => {
                const y = padTop + usableH - (tickVal / trendMax) * usableH;
                return (
                  <g key={tickVal}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="var(--border)"
                      strokeDasharray="3 4"
                      strokeOpacity="0.7"
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="9"
                      fontWeight="600"
                      fill="var(--muted-foreground)"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {/* Dotted Matrix & Gradient Fill Clipped Under Curve */}
              <g clipPath="url(#noticeAreaClip)">
                <rect
                  x={padLeft}
                  y={padTop}
                  width={usableW}
                  height={usableH}
                  fill="url(#noticeDotGrid)"
                />
                <path d={areaPath} fill="url(#noticeAreaFade)" />
              </g>

              {/* Vertical Translucent Pill Scrubber Behind Active Point */}
              {activeCoord && (
                <g className="transition-all duration-300">
                  <rect
                    x={activeCoord.x - 13}
                    y={Math.max(padTop - 4, activeCoord.y - 16)}
                    width={26}
                    height={
                      padTop +
                      usableH -
                      Math.max(padTop - 4, activeCoord.y - 16)
                    }
                    rx={13}
                    fill="url(#noticeScrubberGrad)"
                    stroke="var(--primary)"
                    strokeOpacity="0.25"
                  />
                </g>
              )}

              {/* Smooth Glowing Curve */}
              <path
                d={linePath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#noticeLineGlow)"
              />

              {/* Interactive Hit Columns & Active Marker */}
              {coords.map((pt, idx) => {
                const isActive = idx === activeTrendIdx;
                return (
                  <g
                    key={pt.label}
                    onMouseEnter={() => setHoveredTrendIdx(idx)}
                    onClick={() => setHoveredTrendIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - usableW / (coords.length * 2)}
                      y={0}
                      width={usableW / coords.length}
                      height={svgHeight}
                      fill="transparent"
                    />

                    {isActive && (
                      <>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={6.5}
                          fill="var(--primary)"
                          fillOpacity="0.25"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={3.5}
                          fill="var(--card)"
                          stroke="var(--primary)"
                          strokeWidth="2.5"
                        />

                        <g
                          transform={`translate(${Math.min(
                            svgWidth - 46,
                            Math.max(padLeft + 36, pt.x),
                          )}, ${Math.max(18, pt.y - 24)})`}
                        >
                          <rect
                            x={-40}
                            y={-13}
                            width={80}
                            height={22}
                            rx={11}
                            fill="var(--foreground)"
                            className="drop-shadow-sm"
                          />
                          <text
                            x={0}
                            y={2}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="700"
                            fill="var(--background)"
                          >
                            {pt.cumulativeCount} total (+{pt.monthlyCount})
                          </text>
                        </g>
                      </>
                    )}

                    {isActive ? (
                      <g transform={`translate(${pt.x}, ${svgHeight - 9})`}>
                        <rect
                          x={-13}
                          y={-9}
                          width={26}
                          height={17}
                          rx={8.5}
                          fill="var(--primary)"
                          fillOpacity="0.15"
                          stroke="var(--primary)"
                          strokeWidth="1.2"
                        />
                        <text
                          y={3}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="700"
                          fill="var(--primary)"
                        >
                          {pt.label}
                        </text>
                      </g>
                    ) : (
                      <text
                        x={pt.x}
                        y={svgHeight - 6}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="500"
                        fill="var(--muted-foreground)"
                      >
                        {pt.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </CardContent>
      </Card>

      {/* CHART 3: Real Notice Publishing Activity Heatmap (Reference Image 3) */}
      <Card className="xl:col-span-3 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
        <CardHeader className="p-4 sm:p-5 pb-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0">
                <Grid3X3 className="h-3.5 w-3.5" />
              </div>
              <CardTitle className="text-sm font-bold text-foreground">
                Activity
              </CardTitle>
            </div>
            {hoveredCell && (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25 px-2 py-0"
              >
                {hoveredCell.dayLabel} • {hoveredCell.rowLabel}:{" "}
                {hoveredCell.count}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[3px] border border-border/80"
                style={{
                  backgroundImage:
                    "repeating-linear-gradient(-45deg, color-mix(in oklab, var(--foreground) 16%, transparent) 0px, color-mix(in oklab, var(--foreground) 16%, transparent) 1.5px, transparent 1.5px, transparent 4px)",
                }}
              />
              0 posts
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-primary/35 border border-primary/30" />
              1 post
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] bg-primary shadow-2xs" />
              2+ peak
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 pt-2 flex-1 flex flex-col justify-between">
          <div className="space-y-1.5">
            {HEATMAP_ROWS.map((row) => (
              <div key={row.key} className="flex items-center gap-2">
                <span className="w-12 text-[10px] font-semibold text-muted-foreground truncate text-right shrink-0">
                  {row.label}
                </span>
                <div className="grid grid-cols-7 gap-1.5 flex-1">
                  {DAYS.map((dayName, dayIdx) => {
                    const count = heatmapGrid[row.key]?.[dayIdx] ?? 0;
                    const level =
                      count >= 2 ? "HIGH" : count === 1 ? "MID" : "LOW";
                    return (
                      <div
                        key={`${row.key}-${dayName}`}
                        onMouseEnter={() =>
                          setHoveredCell({
                            rowLabel: row.label,
                            dayLabel: dayName,
                            count,
                          })
                        }
                        onMouseLeave={() => setHoveredCell(null)}
                        title={`${dayName} • ${row.label}: ${count} notice(s)`}
                        className={cn(
                          "h-6 rounded-md border transition-all duration-150 cursor-pointer hover:scale-110",
                          level === "HIGH"
                            ? "bg-primary border-primary shadow-xs shadow-primary/25"
                            : level === "MID"
                              ? "bg-primary/35 border-primary/35 hover:bg-primary/50"
                              : "bg-muted/30 border-border/70 hover:border-primary/40",
                        )}
                        style={
                          level === "LOW"
                            ? {
                                backgroundImage:
                                  "repeating-linear-gradient(-45deg, color-mix(in oklab, var(--foreground) 12%, transparent) 0px, color-mix(in oklab, var(--foreground) 12%, transparent) 1.5px, transparent 1.5px, transparent 4.5px)",
                              }
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center gap-2 pt-1">
              <span className="w-12 shrink-0" />
              <div className="grid grid-cols-7 gap-1.5 flex-1 text-center">
                {DAYS.map((d) => (
                  <span
                    key={d}
                    className="text-[10px] font-medium text-muted-foreground"
                  >
                    {d}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Pin className="h-3 w-3 text-chart-4" />
              {notices.filter((n) => n.isPinned).length} Pinned
            </span>
            <span className="inline-flex items-center gap-1">
              <FileText className="h-3 w-3 text-primary" />
              {notices.filter((n) => Boolean(n.attachmentUrl)).length}{" "}
              Attachments
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
