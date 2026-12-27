"use client";

import { usePathname } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

export function TableRowsSkeleton({
  rows = 6,
  columns = 6,
  hasAvatar = false,
}: {
  rows?: number;
  columns?: number;
  hasAvatar?: boolean;
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <TableRow key={`row-skel-${rowIdx}`} className="border-border/60">
          {Array.from({ length: columns }).map((__, colIdx) => (
            <TableCell
              key={`cell-skel-${rowIdx}-${colIdx}`}
              className="py-3.5 px-4"
            >
              {colIdx === 0 && hasAvatar ? (
                <div className="flex items-center gap-3">
                  <Skeleton className="h-9 w-9 rounded-full shrink-0" />
                  <div className="space-y-1.5 flex-1 min-w-[110px]">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-2.5 w-20" />
                  </div>
                </div>
              ) : colIdx === columns - 1 ? (
                <div className="flex justify-end">
                  <Skeleton className="h-7 w-16 rounded-lg" />
                </div>
              ) : colIdx === columns - 2 ? (
                <Skeleton className="h-6 w-20 rounded-full" />
              ) : (
                <Skeleton
                  className={`h-3.5 ${
                    colIdx === 0 ? "w-28" : colIdx === 1 ? "w-24" : "w-20"
                  }`}
                />
              )}
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

export function TableBlockSkeleton({
  rows = 6,
  columns = 5,
  hasAvatar = false,
}: {
  rows?: number;
  columns?: number;
  hasAvatar?: boolean;
}) {
  return (
    <div className="p-4 sm:p-5 space-y-3">
      {/* Header strip */}
      <div className="grid grid-cols-12 gap-3 pb-2 border-b border-border/60">
        <Skeleton className="col-span-4 h-3.5 w-24" />
        <Skeleton className="col-span-3 h-3.5 w-20" />
        <Skeleton className="col-span-3 h-3.5 w-20" />
        <Skeleton className="col-span-2 h-3.5 w-14 ml-auto" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={`tbl-blk-${idx}`}
          className="flex items-center justify-between gap-4 py-2.5 border-b border-border/40 last:border-b-0"
        >
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {hasAvatar && <Skeleton className="h-9 w-9 rounded-full shrink-0" />}
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-3.5 w-44 max-w-full" />
              <Skeleton className="h-2.5 w-28 max-w-full" />
            </div>
          </div>
          {Array.from({ length: Math.max(1, columns - 2) }).map((__, cIdx) => (
            <Skeleton
              key={`tbl-blk-c-${idx}-${cIdx}`}
              className="hidden sm:block h-3.5 w-20 shrink-0"
            />
          ))}
          <Skeleton className="h-7 w-16 rounded-lg shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({
  count = 4,
  columns = 2,
  colSpanFull = false,
}: {
  count?: number;
  columns?: 2 | 3;
  colSpanFull?: boolean;
}) {
  const gridClass =
    columns === 3
      ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
      : "grid grid-cols-1 lg:grid-cols-2 gap-4";

  return (
    <div className={`${colSpanFull ? "col-span-full " : ""}${gridClass}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <Card
          key={`card-skel-${idx}`}
          className="rounded-2xl border border-border/80 bg-card shadow-xs"
        >
          <CardHeader className="p-5 pb-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-7 w-20 rounded-lg" />
            </div>
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
          </CardHeader>
          <CardContent className="p-5 pt-2 space-y-3">
            <div className="space-y-2">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
            </div>
            <div className="pt-3 border-t border-border/60 flex items-center justify-between">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-8 w-24 rounded-lg" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function ListRowsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="space-y-2.5 p-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`list-skel-${idx}`}
          className="rounded-xl border border-border/70 bg-card p-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton className="h-9 w-9 rounded-lg shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-3.5 w-36 max-w-full" />
              <Skeleton className="h-2.5 w-24 max-w-full" />
            </div>
          </div>
          <Skeleton className="h-6 w-14 rounded-full shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border border-border/80 bg-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="h-16 w-16 rounded-2xl shrink-0" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-48" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
            </div>
          </div>
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-4 rounded-2xl border border-border/80 bg-card p-5 space-y-4">
          <Skeleton className="h-5 w-40" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={`prof-l-${i}`} className="flex justify-between py-2 border-b border-border/50">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          ))}
        </Card>
        <Card className="lg:col-span-8 rounded-2xl border border-border/80 bg-card p-5 space-y-4">
          <Skeleton className="h-5 w-52" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={`prof-r-${i}`} className="rounded-xl border border-border/60 p-3.5 space-y-2">
                <Skeleton className="h-2.5 w-24" />
                <Skeleton className="h-4 w-40" />
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="rounded-2xl border border-border/80 bg-card p-5 space-y-3">
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </Card>
    </div>
  );
}

export function SettingsPageSkeleton() {
  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border border-border/80 bg-card p-6 space-y-3">
        <Skeleton className="h-5 w-40 rounded-full" />
        <Skeleton className="h-7 w-72 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 rounded-2xl border border-border/80 bg-card p-6 space-y-4">
          <Skeleton className="h-5 w-44" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={`set-f-${i}`} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-32" />
            <div className="flex flex-wrap gap-2.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={`set-sw-${i}`} className="h-10 w-24 rounded-xl" />
              ))}
            </div>
          </div>
        </Card>
        <Card className="lg:col-span-5 rounded-2xl border border-border/80 bg-card p-6 space-y-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </Card>
      </div>
    </div>
  );
}

/**
 * Route-aware animated page skeleton used by `dashboard/loading.tsx` and Suspense boundaries
 * so the skeleton matches the target page's layout immediately when navigating.
 */
export function DashboardRouteSkeleton() {
  const pathname = usePathname() || "/dashboard";

  if (pathname.startsWith("/dashboard/profile")) {
    return <ProfilePageSkeleton />;
  }

  if (pathname.startsWith("/dashboard/settings")) {
    return <SettingsPageSkeleton />;
  }

  if (pathname.startsWith("/dashboard/messages")) {
    return (
      <div className="space-y-6">
        <Card className="rounded-2xl border border-border/80 bg-card p-5 space-y-2">
          <Skeleton className="h-6 w-52" />
          <Skeleton className="h-3.5 w-80 max-w-full" />
        </Card>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[520px]">
          <Card className="lg:col-span-4 rounded-2xl border border-border/80 bg-card p-3">
            <ListRowsSkeleton count={6} />
          </Card>
          <Card className="lg:col-span-8 rounded-2xl border border-border/80 bg-card p-5 flex flex-col justify-between">
            <div className="space-y-4">
              <Skeleton className="h-10 w-64 rounded-xl" />
              <Skeleton className="h-14 w-3/4 rounded-2xl" />
              <Skeleton className="h-14 w-2/3 rounded-2xl ml-auto" />
              <Skeleton className="h-16 w-4/5 rounded-2xl" />
            </div>
            <Skeleton className="h-11 w-full rounded-xl" />
          </Card>
        </div>
      </div>
    );
  }

  const isCardGridPage =
    pathname.startsWith("/dashboard/exams") ||
    pathname.startsWith("/dashboard/exam-routine") ||
    pathname.startsWith("/dashboard/homework") ||
    pathname.startsWith("/dashboard/lessons") ||
    pathname.startsWith("/dashboard/notices") ||
    pathname.startsWith("/dashboard/blogs") ||
    pathname.startsWith("/dashboard/library");

  if (isCardGridPage) {
    return (
      <div className="space-y-6">
        <Card className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32 rounded-full" />
            <Skeleton className="h-7 w-64 max-w-full" />
            <Skeleton className="h-3.5 w-80 max-w-full" />
          </div>
          <Skeleton className="h-9 w-36 rounded-xl" />
        </Card>
        <div className="flex flex-wrap gap-3">
          <Skeleton className="h-10 w-64 rounded-xl" />
          <Skeleton className="h-10 w-36 rounded-xl" />
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
        <CardGridSkeleton count={4} columns={2} />
      </div>
    );
  }

  // Overview (/dashboard) or Directory / Table routes (Students, Staff, Fees, Attendance, Payroll, etc.)
  return (
    <div className="space-y-6">
      {/* Header Banner Skeleton */}
      <Card className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-5 w-36 rounded-full" />
          <Skeleton className="h-7 w-72 max-w-full" />
          <Skeleton className="h-3.5 w-96 max-w-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      </Card>

      {/* KPI Strip Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={`kpi-skel-${i}`} className="rounded-2xl border border-border/80 bg-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-8 w-8 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-2.5 w-28" />
          </Card>
        ))}
      </div>

      {/* Main Data Card Skeleton */}
      <Card className="rounded-2xl border border-border/80 bg-card overflow-hidden">
        <CardHeader className="p-5 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-9 w-48 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <TableBlockSkeleton rows={6} columns={5} hasAvatar />
        </CardContent>
      </Card>
    </div>
  );
}
