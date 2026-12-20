"use client";

import React, { useMemo, useState } from "react";
import {
  TrendingUp,
  Grid3X3,
  CheckCircle2,
  Wallet,
  CreditCard,
  FileText,
  Sparkles,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ShadcnSelect } from "@/components/ui/form-field";
import { currencyFormatter } from "@/utils/currencyFormatter";
import { cn } from "@/lib/utils";

interface DashboardChartsData {
  financeYear?: number;
  classEnrollment?: Array<{
    id: string;
    name: string;
    shortName: string;
    totalStudents: number;
    maleCount: number;
    femaleCount: number;
    subjectCount: number;
    sectionCount: number;
  }>;
  monthlyFinance?: Array<{
    index: number;
    month: string;
    fullLabel: string;
    collected: number;
    billed: number;
    expense: number;
    txCount: number;
    cumulativeCollected: number;
  }>;
  paymentMethods?: Array<{
    method: string;
    label: string;
    amount: number;
    count: number;
  }>;
  attendanceBreakdown?: {
    total: number;
    present: number;
    late: number;
    absent: number;
    rate: number;
  };
  activityHeatmap?: Record<string, Record<number, number>>;
  operationsSummary?: {
    leavesPending: number;
    leavesApproved: number;
    leavesTotal: number;
    publishedBlogs: number;
    activeClassFees: number;
    totalExpenses: number;
  };
}

interface DashboardAnalyticsChartsProps {
  charts?: DashboardChartsData | null;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const HEATMAP_ROWS = [
  { key: "STUDENTS", label: "Admissions" },
  { key: "PAYMENTS", label: "Payments" },
  { key: "ATTENDANCE", label: "Attendance" },
  { key: "LEAVES", label: "Leaves" },
  { key: "NOTICES", label: "Notices" },
] as const;

function buildSmoothPath(
  points: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number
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
      2
    )}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

function formatCompactMoney(val: number): string {
  if (val >= 100000) return `${(val / 1000).toFixed(0)}k`;
  if (val >= 1000) return `${(val / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(Math.round(val));
}

export function DashboardAnalyticsCharts({ charts }: DashboardAnalyticsChartsProps) {
  const classEnrollment = charts?.classEnrollment || [];
  const monthlyFinance = charts?.monthlyFinance || [];
  const paymentMethods = charts?.paymentMethods || [];
  const attendance = charts?.attendanceBreakdown || {
    total: 0,
    present: 0,
    late: 0,
    absent: 0,
    rate: 0,
  };
  const activityHeatmap = charts?.activityHeatmap || {};
  const ops = charts?.operationsSummary || {
    leavesPending: 0,
    leavesApproved: 0,
    leavesTotal: 0,
    publishedBlogs: 0,
    activeClassFees: 0,
    totalExpenses: 0,
  };
  const financeYear = charts?.financeYear || new Date().getFullYear();

  // Chart 1 State: Class Enrollment Glowing Spline (Image 1 Style)
  const [barMode, setBarMode] = useState<"TOTAL" | "FEMALE" | "SUBJECTS">("TOTAL");
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  const defaultBarIdx = useMemo(() => {
    for (let i = classEnrollment.length - 1; i >= 0; i--) {
      if (classEnrollment[i].totalStudents > 0) return i;
    }
    return 0;
  }, [classEnrollment]);

  const activeBarIdx =
    hoveredBarIdx !== null && hoveredBarIdx < classEnrollment.length
      ? hoveredBarIdx
      : defaultBarIdx;

  const classSplinePoints = useMemo(
    () =>
      classEnrollment.map((cls, idx) => {
        const val =
          barMode === "FEMALE"
            ? cls.femaleCount
            : barMode === "SUBJECTS"
            ? cls.subjectCount
            : cls.totalStudents;
        const tooltip =
          barMode === "FEMALE"
            ? `${cls.shortName}: ${cls.femaleCount} girls`
            : barMode === "SUBJECTS"
            ? `${cls.shortName}: ${cls.subjectCount} subj`
            : `${cls.shortName}: ${cls.totalStudents} (${cls.maleCount}B/${cls.femaleCount}G)`;
        return {
          ...cls,
          idx,
          value: val,
          tooltip,
        };
      }),
    [classEnrollment, barMode]
  );

  const classMax = useMemo(
    () => Math.max(...classSplinePoints.map((p) => p.value), 1),
    [classSplinePoints]
  );

  const classSvgW = 440;
  const classSvgH = 192;
  const classPadL = 24;
  const classPadR = 8;
  const classPadT = 34;
  const classPadB = 28;
  const classUsableW = classSvgW - classPadL - classPadR;
  const classUsableH = classSvgH - classPadT - classPadB;

  const classCoords = useMemo(
    () =>
      classSplinePoints.map((p, i) => ({
        ...p,
        x:
          classSplinePoints.length <= 1
            ? classPadL + classUsableW / 2
            : classPadL + (i / (classSplinePoints.length - 1)) * classUsableW,
        y: classPadT + classUsableH - (p.value / classMax) * classUsableH,
      })),
    [classSplinePoints, classMax, classUsableW, classUsableH]
  );

  const classLinePath = useMemo(
    () => buildSmoothPath(classCoords, classPadT, classPadT + classUsableH),
    [classCoords, classPadT, classUsableH]
  );

  const classAreaPath = useMemo(() => {
    if (classCoords.length === 0) return "";
    const first = classCoords[0];
    const last = classCoords[classCoords.length - 1];
    const baseLine = (classPadT + classUsableH).toFixed(2);
    return `${classLinePath} L ${last.x.toFixed(2)} ${baseLine} L ${first.x.toFixed(
      2
    )} ${baseLine} Z`;
  }, [classLinePath, classCoords, classPadT, classUsableH]);

  const activeClassCoord = classCoords[activeBarIdx] || classCoords[0];

  const classYTicks = useMemo(() => {
    const mid = Math.ceil(classMax / 2);
    return Array.from(new Set([0, mid, classMax])).sort((a, b) => a - b);
  }, [classMax]);

  // Chart 2 State: Monthly Finance Spline
  const [financeMode, setFinanceMode] = useState<"CUMULATIVE" | "MONTHLY">("CUMULATIVE");
  const [hoveredFinIdx, setHoveredFinIdx] = useState<number | null>(null);

  const defaultFinIdx = useMemo(() => {
    for (let i = monthlyFinance.length - 1; i >= 0; i--) {
      if (monthlyFinance[i].collected > 0 || monthlyFinance[i].expense > 0) return i;
    }
    return Math.max(0, monthlyFinance.length - 1);
  }, [monthlyFinance]);

  const activeFinIdx =
    hoveredFinIdx !== null && hoveredFinIdx < monthlyFinance.length
      ? hoveredFinIdx
      : defaultFinIdx;

  const svgWidth = 440;
  const svgHeight = 192;
  const padLeft = 42;
  const padRight = 8;
  const padTop = 34;
  const padBottom = 28;
  const usableW = svgWidth - padLeft - padRight;
  const usableH = svgHeight - padTop - padBottom;

  const finPoints = useMemo(
    () =>
      monthlyFinance.map((m, i) => ({
        ...m,
        value: financeMode === "CUMULATIVE" ? m.cumulativeCollected : m.collected,
        idx: i,
      })),
    [monthlyFinance, financeMode]
  );

  const finMax = useMemo(
    () => Math.max(...finPoints.map((p) => p.value), 100),
    [finPoints]
  );

  const finCoords = useMemo(
    () =>
      finPoints.map((p, i) => ({
        ...p,
        x: padLeft + (i / Math.max(1, finPoints.length - 1)) * usableW,
        y: padTop + usableH - (p.value / finMax) * usableH,
      })),
    [finPoints, finMax, usableW, usableH]
  );

  const linePath = useMemo(
    () => buildSmoothPath(finCoords, padTop, padTop + usableH),
    [finCoords, padTop, usableH]
  );

  const areaPath = useMemo(() => {
    if (finCoords.length === 0) return "";
    const first = finCoords[0];
    const last = finCoords[finCoords.length - 1];
    const baseLine = (padTop + usableH).toFixed(2);
    return `${linePath} L ${last.x.toFixed(2)} ${baseLine} L ${first.x.toFixed(
      2
    )} ${baseLine} Z`;
  }, [linePath, finCoords, padTop, usableH]);

  const activeFinCoord = finCoords[activeFinIdx] || finCoords[0];

  const yTicks = useMemo(() => {
    const mid = Math.round(finMax / 2);
    return Array.from(new Set([0, mid, finMax])).sort((a, b) => a - b);
  }, [finMax]);

  // Payment Channels total
  const totalPaymentsAmount = useMemo(
    () => paymentMethods.reduce((acc, p) => acc + p.amount, 0),
    [paymentMethods]
  );

  // Chart 4 Hover state
  const [hoveredHeatCell, setHoveredHeatCell] = useState<{
    rowLabel: string;
    dayLabel: string;
    count: number;
  } | null>(null);

  if (!charts) return null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* CHART 1: Class Enrollment Glowing Spline Area Chart (First Image Style) */}
      <Card className="xl:col-span-6 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
        <CardHeader className="p-4 sm:p-5 pb-2 flex flex-row flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0">
              <TrendingUp className="h-3.5 w-3.5" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Class Enrollment Overview
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">
                {barMode === "FEMALE"
                  ? "Female students enrolled per class"
                  : barMode === "SUBJECTS"
                  ? "Assigned curriculum subjects per class"
                  : "Live student distribution across all classes"}
              </p>
            </div>
          </div>

          <div className="w-[148px]">
            <ShadcnSelect
              size="sm"
              value={barMode}
              onValueChange={(v) => setBarMode(v as "TOTAL" | "FEMALE" | "SUBJECTS")}
              className="rounded-xl bg-muted/50 border-border/80 text-xs font-semibold"
              options={[
                { value: "TOTAL", label: "Total Students" },
                { value: "FEMALE", label: "Female Students" },
                { value: "SUBJECTS", label: "With Subjects" },
              ]}
            />
          </div>
        </CardHeader>

        <CardContent className="px-2 pb-4 pt-1 sm:px-3 flex-1 flex flex-col justify-between">
          {classCoords.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-muted-foreground">
              No classes configured yet.
            </div>
          ) : (
            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${classSvgW} ${classSvgH}`}
                className="w-full h-auto overflow-visible select-none"
              >
                <defs>
                  <filter id="classSplineGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>

                  <pattern
                    id="classDotGrid"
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
                      fill="var(--chart-2)"
                      fillOpacity="0.16"
                    />
                  </pattern>

                  <linearGradient id="classAreaFade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-2)" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="var(--chart-2)" stopOpacity="0.02" />
                  </linearGradient>

                  <linearGradient id="classScrubberGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-2)" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="var(--chart-2)" stopOpacity="0.08" />
                  </linearGradient>

                  <clipPath id="classAreaClip">
                    <path d={classAreaPath} />
                  </clipPath>
                </defs>

                {classYTicks.map((tickVal) => {
                  const y = classPadT + classUsableH - (tickVal / classMax) * classUsableH;
                  return (
                    <g key={tickVal}>
                      <line
                        x1={classPadL}
                        y1={y}
                        x2={classSvgW - classPadR}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray="3 4"
                        strokeOpacity="0.7"
                      />
                      <text
                        x={classPadL - 6}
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

                <g clipPath="url(#classAreaClip)">
                  <rect
                    x={classPadL}
                    y={classPadT}
                    width={classUsableW}
                    height={classUsableH}
                    fill="url(#classDotGrid)"
                  />
                  <path d={classAreaPath} fill="url(#classAreaFade)" />
                </g>

                {activeClassCoord && (
                  <rect
                    x={activeClassCoord.x - 13}
                    y={Math.max(classPadT - 4, activeClassCoord.y - 16)}
                    width={26}
                    height={
                      classPadT +
                      classUsableH -
                      Math.max(classPadT - 4, activeClassCoord.y - 16)
                    }
                    rx={13}
                    fill="url(#classScrubberGrad)"
                    stroke="var(--chart-2)"
                    strokeOpacity="0.25"
                  />
                )}

                <path
                  d={classLinePath}
                  fill="none"
                  stroke="var(--chart-2)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  filter="url(#classSplineGlow)"
                />

                {classCoords.map((pt, idx) => {
                  const isActive = idx === activeBarIdx;
                  const pillW = Math.max(76, pt.tooltip.length * 5.6 + 18);
                  return (
                    <g
                      key={pt.id}
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onClick={() => setHoveredBarIdx(idx)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={pt.x - classUsableW / Math.max(2, classCoords.length * 2)}
                        y={0}
                        width={classUsableW / Math.max(1, classCoords.length)}
                        height={classSvgH}
                        fill="transparent"
                      />

                      {isActive && (
                        <>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={6.5}
                            fill="var(--chart-2)"
                            fillOpacity="0.25"
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={3.5}
                            fill="var(--card)"
                            stroke="var(--chart-2)"
                            strokeWidth="2.5"
                          />

                          <g
                            transform={`translate(${Math.min(
                              classSvgW - pillW / 2 - 4,
                              Math.max(classPadL + pillW / 2, pt.x)
                            )}, ${Math.max(18, pt.y - 24)})`}
                          >
                            <rect
                              x={-pillW / 2}
                              y={-13}
                              width={pillW}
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
                              {pt.tooltip}
                            </text>
                          </g>
                        </>
                      )}

                      {isActive ? (
                        <g transform={`translate(${pt.x}, ${classSvgH - 9})`}>
                          <rect
                            x={-14}
                            y={-9}
                            width={28}
                            height={17}
                            rx={8.5}
                            fill="var(--chart-2)"
                            fillOpacity="0.15"
                            stroke="var(--chart-2)"
                            strokeWidth="1.2"
                          />
                          <text
                            y={3}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight="700"
                            fill="var(--chart-2)"
                          >
                            {pt.shortName}
                          </text>
                        </g>
                      ) : (
                        <text
                          x={pt.x}
                          y={classSvgH - 6}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="500"
                          fill="var(--muted-foreground)"
                        >
                          {pt.shortName}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </CardContent>
      </Card>

      {/* CHART 2: Real Fee Collections Spline Area Chart (Reference 2 Style) */}
      <Card className="xl:col-span-6 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
        <CardHeader className="p-4 sm:p-5 pb-2 flex flex-row flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
              <TrendingUp className="h-3.5 w-3.5" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold text-foreground">
                Fee Collection Trend ({financeYear})
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">
                Real tuition &amp; class fee payments from PostgreSQL
              </p>
            </div>
          </div>

          <div className="w-[144px]">
            <ShadcnSelect
              size="sm"
              value={financeMode}
              onValueChange={(v) => setFinanceMode(v as "CUMULATIVE" | "MONTHLY")}
              className="rounded-xl bg-muted/50 border-border/80 text-xs font-semibold"
              options={[
                { value: "CUMULATIVE", label: "Cumulative" },
                { value: "MONTHLY", label: "Monthly" },
              ]}
            />
          </div>
        </CardHeader>

        <CardContent className="px-2 pb-4 pt-1 sm:px-3 flex-1 flex flex-col justify-between">
          <div className="relative w-full">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full h-auto overflow-visible select-none"
            >
              <defs>
                <filter id="dashLineGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>

                <pattern
                  id="dashDotGrid"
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

                <linearGradient id="dashAreaFade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.02" />
                </linearGradient>

                <linearGradient id="dashScrubberGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.08" />
                </linearGradient>

                <clipPath id="dashAreaClip">
                  <path d={areaPath} />
                </clipPath>
              </defs>

              {yTicks.map((tickVal) => {
                const y = padTop + usableH - (tickVal / finMax) * usableH;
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
                      {formatCompactMoney(tickVal)}
                    </text>
                  </g>
                );
              })}

              <g clipPath="url(#dashAreaClip)">
                <rect
                  x={padLeft}
                  y={padTop}
                  width={usableW}
                  height={usableH}
                  fill="url(#dashDotGrid)"
                />
                <path d={areaPath} fill="url(#dashAreaFade)" />
              </g>

              {activeFinCoord && (
                <g>
                  <rect
                    x={activeFinCoord.x - 13}
                    y={Math.max(padTop - 4, activeFinCoord.y - 16)}
                    width={26}
                    height={padTop + usableH - Math.max(padTop - 4, activeFinCoord.y - 16)}
                    rx={13}
                    fill="url(#dashScrubberGrad)"
                    stroke="var(--primary)"
                    strokeOpacity="0.25"
                  />
                </g>
              )}

              <path
                d={linePath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#dashLineGlow)"
              />

              {finCoords.map((pt, idx) => {
                const isActive = idx === activeFinIdx;
                return (
                  <g
                    key={pt.month}
                    onMouseEnter={() => setHoveredFinIdx(idx)}
                    onClick={() => setHoveredFinIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - usableW / (finCoords.length * 2)}
                      y={0}
                      width={usableW / finCoords.length}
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
                            svgWidth - 52,
                            Math.max(padLeft + 44, pt.x)
                          )}, ${Math.max(18, pt.y - 24)})`}
                        >
                          <rect
                            x={-48}
                            y={-13}
                            width={96}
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
                            {currencyFormatter(pt.value)}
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
                          {pt.month}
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
                        {pt.month}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </CardContent>
      </Card>

      {/* CHART 3: Real Campus Attendance Breakdown & Payment Channels */}
      <Card className="xl:col-span-6 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
        <CardHeader className="p-4 sm:p-5 pb-3 border-b border-border/60 bg-gradient-to-r from-chart-2/[0.06] via-card to-chart-4/[0.05]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-foreground">
                  Attendance &amp; Payment Channels
                </CardTitle>
                <p className="text-[11px] text-muted-foreground">
                  Live attendance logs &amp; verified payment gateways
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className="text-[10px] font-bold bg-chart-2/12 text-chart-2 border-chart-2/30 rounded-full"
            >
              {attendance.total > 0 ? `${attendance.rate}% Present+Late` : "No Logs Yet"}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 space-y-5 flex-1">
          {/* Attendance Segmented Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Student Attendance Logs ({attendance.total} records)
              </span>
              <span className="text-[11px] text-muted-foreground font-medium">
                Rate: <strong className="text-chart-2">{attendance.rate}%</strong>
              </span>
            </div>

            {attendance.total > 0 ? (
              <div className="h-3.5 w-full rounded-full bg-muted overflow-hidden flex gap-0.5 p-0.5 border border-border/60">
                {attendance.present > 0 && (
                  <div
                    className="h-full rounded-full bg-chart-2 transition-all duration-500"
                    style={{ width: `${(attendance.present / attendance.total) * 100}%` }}
                    title={`Present: ${attendance.present}`}
                  />
                )}
                {attendance.late > 0 && (
                  <div
                    className="h-full rounded-full bg-chart-4 transition-all duration-500"
                    style={{ width: `${(attendance.late / attendance.total) * 100}%` }}
                    title={`Late: ${attendance.late}`}
                  />
                )}
                {attendance.absent > 0 && (
                  <div
                    className="h-full rounded-full bg-destructive transition-all duration-500"
                    style={{ width: `${(attendance.absent / attendance.total) * 100}%` }}
                    title={`Absent: ${attendance.absent}`}
                  />
                )}
              </div>
            ) : (
              <div className="h-3.5 w-full rounded-full bg-muted/60 border border-border/60" />
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-xl border border-chart-2/25 bg-chart-2/[0.06] flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">Present</span>
                <strong className="text-xs font-extrabold text-chart-2">
                  {attendance.present}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl border border-chart-4/30 bg-chart-4/[0.07] flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">Late</span>
                <strong className="text-xs font-extrabold text-chart-4">
                  {attendance.late}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl border border-destructive/25 bg-destructive/[0.06] flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">Absent</span>
                <strong className="text-xs font-extrabold text-destructive">
                  {attendance.absent}
                </strong>
              </div>
            </div>
          </div>

          {/* Payment Methods Breakdown */}
          <div className="pt-3 border-t border-border/70 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-primary" />
                Payment Channels
              </span>
              <span className="text-[11px] font-bold text-primary">
                {currencyFormatter(totalPaymentsAmount)}
              </span>
            </div>

            {paymentMethods.length === 0 ? (
              <p className="text-[11px] text-muted-foreground py-2">
                No payment transactions recorded yet.
              </p>
            ) : (
              <div className="space-y-2">
                {paymentMethods.map((pm) => {
                  const pct =
                    totalPaymentsAmount > 0
                      ? Math.round((pm.amount / totalPaymentsAmount) * 100)
                      : 0;
                  const barTone =
                    pm.method === "BKASH"
                      ? "bg-chart-5"
                      : pm.method === "NAGAD"
                      ? "bg-chart-4"
                      : pm.method === "CASH"
                      ? "bg-chart-2"
                      : "bg-primary";

                  return (
                    <div key={pm.method} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-foreground">
                          {pm.label}{" "}
                          <span className="text-muted-foreground font-normal">
                            ({pm.count} tx)
                          </span>
                        </span>
                        <span className="font-bold text-foreground">
                          {currencyFormatter(pm.amount)}{" "}
                          <span className="text-muted-foreground font-normal">
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={cn("h-full rounded-full transition-all duration-500", barTone)}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* CHART 4: Institutional Activity Heatmap (Reference 3 Style) */}
      <Card className="xl:col-span-6 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
        <CardHeader className="p-4 sm:p-5 pb-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-lg bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0">
                <Grid3X3 className="h-3.5 w-3.5" />
              </div>
              <div>
                <CardTitle className="text-sm font-bold text-foreground">
                  Weekly Campus Activity Heatmap
                </CardTitle>
                <p className="text-[11px] text-muted-foreground">
                  Real records grouped by weekday across 5 modules
                </p>
              </div>
            </div>

            {hoveredHeatCell ? (
              <Badge
                variant="outline"
                className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25 px-2.5 py-0.5 rounded-full"
              >
                {hoveredHeatCell.dayLabel} • {hoveredHeatCell.rowLabel}: {hoveredHeatCell.count}
              </Badge>
            ) : (
              <div className="flex items-center gap-2.5 text-[10px] text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span
                    className="h-2.5 w-2.5 rounded-[3px] border border-border/80"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(-45deg, color-mix(in oklab, var(--foreground) 16%, transparent) 0px, color-mix(in oklab, var(--foreground) 16%, transparent) 1.5px, transparent 1.5px, transparent 4px)",
                    }}
                  />
                  0
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-primary/35 border border-primary/30" />
                  1–4
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-[3px] bg-primary" />
                  5+ Peak
                </span>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 pt-2 flex-1 flex flex-col justify-between">
          <div className="space-y-2">
            {HEATMAP_ROWS.map((row) => (
              <div key={row.key} className="flex items-center gap-2.5">
                <span className="w-16 text-[11px] font-semibold text-muted-foreground truncate text-right shrink-0">
                  {row.label}
                </span>
                <div className="grid grid-cols-7 gap-1.5 flex-1">
                  {DAYS.map((dayName, dayIdx) => {
                    const count = activityHeatmap[row.key]?.[dayIdx] ?? 0;
                    const level = count >= 5 ? "HIGH" : count >= 1 ? "MID" : "LOW";
                    return (
                      <div
                        key={`${row.key}-${dayName}`}
                        onMouseEnter={() =>
                          setHoveredHeatCell({
                            rowLabel: row.label,
                            dayLabel: dayName,
                            count,
                          })
                        }
                        onMouseLeave={() => setHoveredHeatCell(null)}
                        title={`${dayName} • ${row.label}: ${count} record(s)`}
                        className={cn(
                          "h-7 rounded-lg border transition-all duration-150 cursor-pointer hover:scale-105 flex items-center justify-center text-[10px] font-bold",
                          level === "HIGH"
                            ? "bg-primary text-primary-foreground border-primary shadow-xs shadow-primary/25"
                            : level === "MID"
                            ? "bg-primary/25 text-primary border-primary/35 hover:bg-primary/35"
                            : "bg-muted/30 text-transparent border-border/70 hover:border-primary/40"
                        )}
                        style={
                          level === "LOW"
                            ? {
                                backgroundImage:
                                  "repeating-linear-gradient(-45deg, color-mix(in oklab, var(--foreground) 12%, transparent) 0px, color-mix(in oklab, var(--foreground) 12%, transparent) 1.5px, transparent 1.5px, transparent 4.5px)",
                              }
                            : undefined
                        }
                      >
                        {count > 0 ? count : ""}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center gap-2.5 pt-1">
              <span className="w-16 shrink-0" />
              <div className="grid grid-cols-7 gap-1.5 flex-1 text-center">
                {DAYS.map((d) => (
                  <span key={d} className="text-[10px] font-semibold text-muted-foreground">
                    {d}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <UimClock className="h-3.5 w-3.5 text-chart-4" />
              Leaves: <strong className="text-foreground">{ops.leavesPending}</strong> pending /{" "}
              <strong className="text-foreground">{ops.leavesTotal}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-chart-2" />
              Active Fees: <strong className="text-foreground">{ops.activeClassFees}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-primary" />
              Blogs: <strong className="text-foreground">{ops.publishedBlogs}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-destructive" />
              Expenses: <strong className="text-foreground">{currencyFormatter(ops.totalExpenses)}</strong>
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
