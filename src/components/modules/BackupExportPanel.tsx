"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { baseApi, useGetBackupsQuery } from "@/redux/api/baseApi";
import { useTableRowAnimation } from "@/hooks/useMotion";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";
import { TableRowsSkeleton } from "@/components/common/PageSkeletons";
import { KubaiDuotoneDownload } from "@/components/icons/KubaiDuotoneDownloadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Database,
  FileSpreadsheet,
  HardDrive,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface BackupRecordCounts {
  students?: number;
  guardians?: number;
  staff?: number;
  payrolls?: number;
  invoices?: number;
  transactions?: number;
  expenses?: number;
  attendanceSummaryRows?: number;
  attendanceLogs?: number;
  examMarks?: number;
  reportCards?: number;
}

interface BackupJobRecord {
  id: string;
  type: "AUTOMATED_WEEKLY" | "MANUAL_EXPORT";
  academicYear: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  fileName: string | null;
  storageProvider: string;
  fileSizeBytes: number | null;
  recordCounts: BackupRecordCounts | null;
  errorMessage: string | null;
  expiresAt: string;
  createdAt: string;
  completedAt: string | null;
  isExpired: boolean;
  canDownload: boolean;
  requestedBy: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
}

const EXPORT_PROGRESS_STEPS = [
  "Querying tenant-isolated records in safe batches...",
  "Building formatted multi-sheet Excel workbooks...",
  "Compressing ZIP archive & syncing to Cloudinary vault...",
];

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function renderStatusBadge(job: BackupJobRecord) {
  if (job.status === "COMPLETED" && job.isExpired) {
    return (
      <Badge
        variant="outline"
        className="text-[10px] font-semibold bg-muted/60 text-muted-foreground border-border"
      >
        Expired
      </Badge>
    );
  }
  if (job.status === "COMPLETED") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1"
      >
        <CheckCircle2 className="h-3 w-3" />
        Completed
      </Badge>
    );
  }
  if (job.status === "FAILED") {
    return (
      <Badge
        variant="outline"
        className="text-[10px] font-semibold bg-destructive/12 text-destructive border-destructive/30 gap-1"
      >
        <XCircle className="h-3 w-3" />
        Failed
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="text-[10px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1"
    >
      <Loader2 className="h-3 w-3 animate-spin" />
      {job.status === "PROCESSING" ? "Processing" : "Pending"}
    </Badge>
  );
}

function summarizeRecordCounts(counts?: BackupRecordCounts | null): string {
  if (!counts) return "—";
  const parts: string[] = [];
  if (typeof counts.students === "number") parts.push(`${counts.students} Students`);
  if (typeof counts.staff === "number") parts.push(`${counts.staff} Staff`);
  if (typeof counts.invoices === "number") parts.push(`${counts.invoices} Invoices`);
  if (typeof counts.examMarks === "number") parts.push(`${counts.examMarks} Marks`);
  return parts.length > 0 ? parts.join(" • ") : "Metadata packaged";
}

export function BackupExportPanel() {
  const dispatch = useAppDispatch();
  const { activeTenantId, activeRole, user } = useAppSelector((state) => state.auth);
  const canManageBackups = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const [selectedYear, setSelectedYear] = useState("ALL");
  const [isExporting, setIsExporting] = useState(false);
  const [exportStepIdx, setExportStepIdx] = useState(0);
  const [downloadingJobId, setDownloadingJobId] = useState<string | null>(null);

  const {
    data: backupRes,
    isLoading,
    isFetching,
    refetch,
  } = useGetBackupsQuery(
    { tenantId: activeTenantId },
    { skip: !canManageBackups }
  );

  const schemaReady = backupRes?.data?.schemaReady !== false;

  const jobs: BackupJobRecord[] = useMemo(
    () => backupRes?.data?.jobs || [],
    [backupRes?.data?.jobs]
  );

  const academicYearOptions: Array<{ value: string; label: string; isCurrent?: boolean }> =
    useMemo(
      () =>
        backupRes?.data?.academicYearOptions || [
          { value: "ALL", label: "All Academic Years (Full History)" },
        ],
      [backupRes?.data?.academicYearOptions]
    );

  const schedule = backupRes?.data?.schedule;
  const stats = backupRes?.data?.stats || {
    totalBackups: 0,
    completedCount: 0,
    activeStorageBytes: 0,
  };

  const tableScopeRef = useRef<HTMLDivElement | null>(null);
  const jobSignature = useMemo(() => jobs.map((j) => `${j.id}:${j.status}`).join(","), [jobs]);
  useTableRowAnimation(tableScopeRef, {
    page: 1,
    dataSignature: jobSignature,
    isLoading,
  });

  useEffect(() => {
    if (!isExporting) return;
    const timer = setInterval(() => {
      setExportStepIdx((prev) => (prev + 1) % EXPORT_PROGRESS_STEPS.length);
    }, 1800);
    return () => {
      clearInterval(timer);
    };
  }, [isExporting]);

  const authHeaders = useMemo(
    () => ({
      ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
      ...(activeRole ? { "x-user-role": activeRole } : {}),
      ...(user?.id ? { "x-user-id": user.id } : {}),
      ...(user?.email ? { "x-user-email": user.email } : {}),
    }),
    [activeTenantId, activeRole, user]
  );

  const saveBlobDownload = (blob: Blob, fileName: string) => {
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const triggerZipDownload = async (jobId: string, fallbackFileName?: string | null) => {
    setDownloadingJobId(jobId);
    try {
      const res = await fetch(`/api/backups/${encodeURIComponent(jobId)}/download`, {
        headers: authHeaders,
      });

      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(errPayload?.message || "Failed to download backup archive.");
      }

      const blob = await res.blob();
      const disposition = res.headers.get("content-disposition") || "";
      const match = /filename="([^"]+)"/i.exec(disposition);
      const fileName =
        match?.[1] ||
        fallbackFileName ||
        `school-backup-${new Date().toISOString().slice(0, 10)}.zip`;

      saveBlobDownload(blob, fileName);
      toast.success(`Downloaded ${fileName}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setDownloadingJobId(null);
    }
  };

  const handleOneClickExport = async () => {
    if (!canManageBackups || isExporting) return;
    setIsExporting(true);
    setExportStepIdx(0);
    try {
      const res = await fetch("/api/backups/export", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          tenantId: activeTenantId,
          academicYear: selectedYear,
        }),
      });

      const contentType = (res.headers.get("content-type") || "").toLowerCase();

      if (!res.ok) {
        const errPayload = await res.json().catch(() => null);
        throw new Error(errPayload?.message || "Failed to export full school data.");
      }

      if (contentType.includes("application/zip") || contentType.includes("application/octet-stream")) {
        const blob = await res.blob();
        const disposition = res.headers.get("content-disposition") || "";
        const match = /filename="([^"]+)"/i.exec(disposition);
        const fileName =
          match?.[1] || `school-backup-${new Date().toISOString().slice(0, 10)}.zip`;

        saveBlobDownload(blob, fileName);
        dispatch(baseApi.util.invalidateTags(["BackupJob", "AuditLog"]));
        toast.success(`Downloaded ${fileName}`);
        return;
      }

      const payload = await res.json().catch(() => null);
      const job = payload?.data;
      dispatch(baseApi.util.invalidateTags(["BackupJob", "AuditLog"]));
      refetch();

      if (job?.id) {
        await triggerZipDownload(job.id, job.fileName);
      } else {
        toast.success(payload?.message || "Backup archive generated.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed.");
    } finally {
      setIsExporting(false);
      setExportStepIdx(0);
    }
  };

  if (!canManageBackups) {
    return (
      <Card className="rounded-2xl border border-border/80 bg-card p-6 text-center space-y-2">
        <ShieldCheck className="h-8 w-8 text-muted-foreground mx-auto" />
        <p className="text-sm font-semibold text-foreground">Restricted Access</p>
        <p className="text-xs text-muted-foreground">
          Only School Admin or Super Admin can generate or download full-school backups.
        </p>
      </Card>
    );
  }

  const lastBackup = schedule?.lastSuccessfulBackup;

  return (
    <div className="space-y-5">
      {!schemaReady && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              Direct ZIP Export is Active (Archive History Table Pending DB Sync)
            </p>
            <p className="text-[11px] opacity-90 mt-0.5">
              Clicking Export will still generate and download the full multi-sheet Excel ZIP
              immediately. Run{" "}
              <code className="font-mono px-1 py-0.5 rounded bg-amber-500/15">
                npx prisma db push
              </code>{" "}
              and restart the dev server to enable 30-day Cloudinary history tracking &amp;
              automated weekly jobs.
            </p>
          </div>
        </div>
      )}

      {/* Compact KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.05] via-card to-card shadow-xs">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Total Backup Runs
              </p>
              <div className="text-2xl font-bold text-foreground">
                <AnimatedNumber value={stats.totalBackups || 0} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {stats.completedCount || 0} completed archives
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
              <Archive className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-border/80 bg-gradient-to-br from-emerald-500/[0.06] via-card to-card shadow-xs">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Retention Window
              </p>
              <div className="text-2xl font-bold text-foreground flex items-baseline gap-1">
                <AnimatedNumber value={schedule?.retentionDays || 30} />
                <span className="text-xs font-medium text-muted-foreground">Days</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Automatic expiry cleanup enabled
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border border-border/80 bg-gradient-to-br from-sky-500/[0.06] via-card to-card shadow-xs">
          <CardContent className="p-4 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                Cloudinary Vault Usage
              </p>
              <div className="text-2xl font-bold text-foreground">
                {formatBytes(stats.activeStorageBytes)}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Active compressed ZIP storage
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <HardDrive className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Primary Action & Automated Schedule Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 1-Click Full-Year Export Card */}
        <Card className="lg:col-span-7 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
          <CardHeader className="pb-4 border-b border-border/60 bg-gradient-to-r from-primary/[0.05] via-transparent to-transparent">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-bold">
                    1-Click Full-Year School Data Export
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Packages Students, Guardians, Staff, Payroll, Fees, Expenses, Attendance &amp;
                    Exam Results into 4 structured Excel workbooks inside a ZIP archive.
                  </CardDescription>
                </div>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25 shrink-0"
              >
                Excel + ZIP Bundle
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-7 space-y-1.5">
                <Label className="text-xs font-semibold">Academic Year Scope</Label>
                <ShadcnSelect
                  value={selectedYear}
                  onValueChange={setSelectedYear}
                  options={academicYearOptions}
                  placeholder="Select Academic Year"
                />
              </div>

              <div className="sm:col-span-5">
                <Button
                  type="button"
                  onClick={handleOneClickExport}
                  disabled={isExporting}
                  className="w-full h-10 rounded-xl text-xs font-semibold gap-2 cursor-pointer shadow-xs"
                >
                  {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KubaiDuotoneDownload className="h-4 w-4" />
                  )}
                  {isExporting ? "Generating ZIP..." : "Export Full School Data (ZIP)"}
                </Button>
              </div>
            </div>

            {isExporting && (
              <div className="rounded-xl border border-primary/25 bg-primary/[0.05] px-4 py-3 flex items-center gap-3">
                <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground">
                    Creating Verified Tenant Backup Archive
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {EXPORT_PROGRESS_STEPS[exportStepIdx]}
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-border/70 bg-muted/35 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Info className="h-3.5 w-3.5 text-primary shrink-0" />
                Included Archive Contents &amp; Security Guarantees
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-muted-foreground">
                <span>&bull; Students_and_Admissions.xlsx</span>
                <span>&bull; Staff_and_Payroll.xlsx</span>
                <span>&bull; Finance_Fees_and_Expenses.xlsx</span>
                <span>&bull; Academics_Attendance_and_Results.xlsx</span>
              </div>
              <p className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
                Strict multi-tenant isolation &bull; Zero password hashes, refresh tokens, or API
                keys exported &bull; Rate-limited to 1 manual export every 10 minutes.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Automated Weekly Backup Status Card */}
        <Card className="lg:col-span-5 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden flex flex-col">
          <CardHeader className="pb-4 border-b border-border/60 bg-gradient-to-r from-emerald-500/[0.06] via-transparent to-transparent">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-bold">
                    Automated Weekly Backup
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Scheduled Sunday snapshot &amp; retention policy
                  </CardDescription>
                </div>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-semibold bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1.5"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Active
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-3.5 flex-1 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Schedule</span>
                <span className="font-semibold text-foreground">
                  Sundays at 02:00 AM UTC
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Next Run</span>
                <span className="font-semibold text-foreground">
                  {formatDateTime(schedule?.nextRunAt)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Cloud Vault</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                  <Cloud className="h-3.5 w-3.5 text-sky-500" />
                  Cloudinary (Raw ZIP)
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs py-1.5">
                <span className="text-muted-foreground">Retention Policy</span>
                <span className="font-semibold text-foreground">
                  {schedule?.retentionDays || 30} Days Auto-Purge
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/30 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Last Successful Snapshot
                </span>
                {lastBackup ? (
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                  >
                    Verified
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">
                    Pending First Run
                  </Badge>
                )}
              </div>
              {lastBackup ? (
                <div className="text-xs text-foreground space-y-0.5 pt-0.5">
                  <p className="font-semibold truncate">{lastBackup.fileName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatDateTime(lastBackup.completedAt || lastBackup.createdAt)} &bull;{" "}
                    {formatBytes(lastBackup.fileSizeBytes)}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  No completed backup snapshots yet. Click Export Full School Data to create one
                  now.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Backup History Table */}
      <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
        <CardHeader className="p-5 pb-4 border-b border-border/70 flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-sm font-bold">
                Backup &amp; Export Archive History
              </CardTitle>
              <CardDescription className="text-xs">
                Every manual export and weekly automated snapshot is logged with 30-day download
                availability.
              </CardDescription>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 px-3 rounded-lg text-xs font-medium gap-1.5 cursor-pointer"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            Refresh
          </Button>
        </CardHeader>

        <div ref={tableScopeRef} className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">
                  Date &amp; Archive
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">
                  Type
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">
                  Academic Year
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">
                  Size &amp; Contents
                </TableHead>
                <TableHead className="text-[11px] font-bold uppercase tracking-wider">
                  Status
                </TableHead>
                <TableHead className="text-right text-[11px] font-bold uppercase tracking-wider">
                  Download
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {isLoading ? (
                <TableRowsSkeleton rows={5} columns={6} />
              ) : jobs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-44 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                      <Archive className="h-8 w-8 opacity-40" />
                      <p className="text-sm font-semibold text-foreground">
                        No Backup Archives Found
                      </p>
                      <p className="text-xs max-w-md">
                        Generate an on-demand ZIP snapshot above or wait for the scheduled Sunday
                        2:00 AM automated backup.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                jobs.map((job) => {
                  const isDownloading = downloadingJobId === job.id;
                  return (
                    <TableRow key={job.id} className="hover:bg-muted/30 transition-colors">
                      <TableCell className="py-3">
                        <div className="space-y-0.5 min-w-[180px]">
                          <p className="text-xs font-semibold text-foreground">
                            {formatDateTime(job.completedAt || job.createdAt)}
                          </p>
                          <p className="text-[11px] text-muted-foreground truncate max-w-[260px]">
                            {job.fileName || "Pending archive"}
                          </p>
                          {job.requestedBy && (
                            <p className="text-[10px] text-muted-foreground">
                              By {job.requestedBy.name}
                            </p>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="py-3">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-semibold",
                            job.type === "AUTOMATED_WEEKLY"
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                              : "bg-primary/10 text-primary border-primary/25"
                          )}
                        >
                          {job.type === "AUTOMATED_WEEKLY" ? "Automated" : "Manual"}
                        </Badge>
                      </TableCell>

                      <TableCell className="py-3">
                        <span className="text-xs font-medium text-foreground">
                          {job.academicYear === "ALL" ? "All Years" : job.academicYear}
                        </span>
                      </TableCell>

                      <TableCell className="py-3">
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold text-foreground">
                            {formatBytes(job.fileSizeBytes)}
                          </p>
                          <p className="text-[11px] text-muted-foreground max-w-[240px] truncate">
                            {job.errorMessage
                              ? job.errorMessage
                              : summarizeRecordCounts(job.recordCounts)}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="py-3">{renderStatusBadge(job)}</TableCell>

                      <TableCell className="py-3 text-right">
                        <Button
                          type="button"
                          variant={job.canDownload ? "outline" : "ghost"}
                          size="sm"
                          disabled={!job.canDownload || isDownloading}
                          onClick={() => triggerZipDownload(job.id, job.fileName)}
                          className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
                          title={
                            job.canDownload
                              ? `Download ${job.fileName || "ZIP archive"}`
                              : "Archive unavailable or expired"
                          }
                        >
                          {isDownloading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                          )}
                          {isDownloading ? "Downloading..." : "Download"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
