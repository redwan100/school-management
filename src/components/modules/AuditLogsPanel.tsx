"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTableRowAnimation } from "@/hooks/useMotion";
import {
  Activity,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileSpreadsheet,
  Globe,
  Loader2,
  Monitor,
  MoreVertical,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { KubaiDuotoneDownload } from "@/components/icons/KubaiDuotoneDownloadIcon";
import { useAppSelector } from "@/redux/hooks";
import {
  useDeleteAuditLogsMutation,
  useGetAuditLogsQuery,
} from "@/redux/api/baseApi";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { DatePicker, formatDateToIsoLocal } from "@/components/ui/date-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface AuditLogRecord {
  id: string;
  tenantId: string | null;
  tenant?: { id: string; name: string; slug: string } | null;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  entityType: string;
  entityId: string | null;
  severity: "INFO" | "WARNING" | "CRITICAL";
  summary: string;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

const MODULE_OPTIONS = [
  { value: "ALL", label: "All Modules" },
  { value: "FEES", label: "Fees & Invoices" },
  { value: "EXAMS", label: "Exams & Marksheet" },
  { value: "EXPENSES", label: "Expense Tracker" },
  { value: "PAYROLL", label: "Staff Payroll" },
  { value: "STAFF", label: "Staff & Faculty" },
  { value: "STUDENTS", label: "Students" },
  { value: "ATTENDANCE", label: "Attendance" },
  { value: "SECURITY", label: "Access & Security" },
];

const ACTION_OPTIONS = [
  { value: "ALL", label: "All Actions" },
  { value: "CREATE", label: "Create" },
  { value: "UPDATE", label: "Update" },
  { value: "DELETE", label: "Delete" },
  { value: "APPROVE", label: "Approve" },
  { value: "REJECT", label: "Reject" },
  { value: "PERMISSION_CHANGE", label: "Permission Change" },
  { value: "EXPORT", label: "Export" },
  { value: "LOGIN", label: "Login" },
  { value: "LOGOUT", label: "Logout" },
];

const SEVERITY_OPTIONS = [
  { value: "ALL", label: "All Severities" },
  { value: "INFO", label: "Info" },
  { value: "WARNING", label: "Warning" },
  { value: "CRITICAL", label: "Critical" },
];

const PAGE_SIZE_OPTIONS = [
  { value: "10", label: "10 / page" },
  { value: "15", label: "15 / page" },
  { value: "25", label: "25 / page" },
  { value: "50", label: "50 / page" },
];

function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatExactDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getActionBadgeTone(action: string): string {
  switch (action) {
    case "CREATE":
      return "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25";
    case "UPDATE":
      return "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25";
    case "DELETE":
      return "bg-destructive/12 text-destructive border-destructive/30";
    case "APPROVE":
      return "bg-chart-2/12 text-chart-2 border-chart-2/30";
    case "REJECT":
      return "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25";
    case "PERMISSION_CHANGE":
      return "bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25";
    case "EXPORT":
      return "bg-chart-4/12 text-chart-4 border-chart-4/30";
    case "LOGIN":
    case "LOGOUT":
      return "bg-primary/12 text-primary border-primary/25";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function getSeverityBadgeTone(severity: string): string {
  switch (severity) {
    case "CRITICAL":
      return "bg-destructive/12 text-destructive border-destructive/30";
    case "WARNING":
      return "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30";
    default:
      return "bg-primary/10 text-primary border-primary/25";
  }
}

function formatDiffValue(val: unknown): string {
  if (val === undefined) return "—";
  if (val === null) return "null";
  if (typeof val === "object") {
    try {
      return JSON.stringify(val, null, 2);
    } catch {
      return String(val);
    }
  }
  return String(val);
}

function getActorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SY";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getRoleAvatarTone(role: string): string {
  switch (role) {
    case "SUPER_ADMIN":
      return "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30";
    case "SCHOOL_ADMIN":
      return "bg-primary/15 text-primary border-primary/30";
    case "TEACHER":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    case "ACCOUNTANT":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function AuditKpiCard({
  title,
  value,
  description,
  badgeLabel,
  icon: Icon,
  tone,
}: {
  title: string;
  value: number | string;
  description: string;
  badgeLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "primary" | "critical" | "warning";
}) {
  const palette = {
    primary: {
      card: "from-primary/[0.06] via-card to-card border-primary/20",
      stripe: "bg-primary",
      iconWrap: "bg-primary/12 text-primary border-primary/25",
      badge: "bg-primary/10 text-primary border-primary/25",
    },
    critical: {
      card: "from-destructive/[0.06] via-card to-card border-destructive/20",
      stripe: "bg-destructive",
      iconWrap: "bg-destructive/12 text-destructive border-destructive/25",
      badge: "bg-destructive/10 text-destructive border-destructive/25",
    },
    warning: {
      card: "from-amber-500/[0.07] via-card to-card border-amber-500/20",
      stripe: "bg-amber-500",
      iconWrap: "bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25",
      badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25",
    },
  }[tone];

  return (
    <Card
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-gradient-to-br shadow-xs transition-all duration-150 hover:shadow-sm",
        palette.card
      )}
    >
      <div className={cn("absolute inset-x-0 top-0 h-1", palette.stripe)} />
      <CardContent className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-muted-foreground truncate">{title}</p>
            <div className="flex items-baseline gap-2.5">
              <span className="text-3xl font-bold tracking-tight text-foreground">
                <AnimatedNumber value={value} />
              </span>
              <Badge
                variant="outline"
                className={cn("text-[10px] font-semibold px-2 py-0 h-5", palette.badge)}
              >
                {badgeLabel}
              </Badge>
            </div>
          </div>
          <div
            className={cn(
              "h-10 w-10 rounded-xl border flex items-center justify-center shrink-0",
              palette.iconWrap
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed pt-2 border-t border-border/50 truncate">
          {description}
        </p>
      </CardContent>
    </Card>
  );
}

export function AuditLogsPanel() {
  const { activeTenantId, activeRole, user } = useAppSelector((state) => state.auth);
  const canViewLogs = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const isSuperAdmin = activeRole === "SUPER_ADMIN";

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [severityFilter, setSeverityFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);

  const [deleteAuditLogs, { isLoading: isDeletingLogs }] = useDeleteAuditLogsMutation();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const {
    data: auditResponse,
    isLoading,
    isFetching,
    refetch,
  } = useGetAuditLogsQuery(
    {
      tenantId: activeTenantId,
      page,
      limit: pageSize,
      search: debouncedSearch || undefined,
      module: moduleFilter,
      action: actionFilter,
      severity: severityFilter,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    },
    { skip: !canViewLogs }
  );

  const logs: AuditLogRecord[] = useMemo(
    () => auditResponse?.data || [],
    [auditResponse?.data]
  );

  const visibleLogIds = useMemo(() => logs.map((l) => l.id), [logs]);
  const tableWrapRef = useRef<HTMLDivElement | null>(null);
  const { preparePageTransition } = useTableRowAnimation(tableWrapRef, {
    page,
    dataSignature: visibleLogIds.join("|"),
    isLoading: isLoading || isFetching,
  });
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleSelectedCount = useMemo(
    () => visibleLogIds.filter((id) => selectedIdSet.has(id)).length,
    [visibleLogIds, selectedIdSet]
  );
  const allVisibleSelected =
    visibleLogIds.length > 0 && visibleSelectedCount === visibleLogIds.length;

  const toggleSelectAllVisible = (checked: boolean) => {
    if (!isSuperAdmin) return;
    if (checked) {
      setSelectedIds(visibleLogIds);
    } else {
      setSelectedIds([]);
    }
  };

  const toggleSelectRow = (id: string, checked: boolean) => {
    if (!isSuperAdmin) return;
    setSelectedIds((prev) =>
      checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((item) => item !== id)
    );
  };

  const handleConfirmDelete = async () => {
    if (!isSuperAdmin || !confirmDeleteIds || confirmDeleteIds.length === 0) return;
    try {
      await deleteAuditLogs({
        ids: confirmDeleteIds,
        tenantId: activeTenantId,
      }).unwrap();
      const deletedSet = new Set(confirmDeleteIds);
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      setConfirmDeleteIds(null);
      refetch();
    } catch {
      // Handled automatically by rtkQueryToastMiddleware
    }
  };
  const summary = auditResponse?.summary || {
    totalToday: 0,
    criticalCount: 0,
    financialChangesCount: 0,
    totalFiltered: 0,
  };
  const pagination = auditResponse?.pagination || {
    page,
    limit: pageSize,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  const moduleOptions = useMemo(() => {
    const existingValues = new Set(MODULE_OPTIONS.map((o) => o.value));
    const dynamicModules: string[] = auditResponse?.meta?.modules || [];
    const extras = dynamicModules
      .filter((m) => m && !existingValues.has(m))
      .map((m) => ({ value: m, label: m }));
    return [...MODULE_OPTIONS, ...extras];
  }, [auditResponse?.meta?.modules]);

  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    moduleFilter !== "ALL" ||
    actionFilter !== "ALL" ||
    severityFilter !== "ALL" ||
    Boolean(fromDate) ||
    Boolean(toDate);

  const resetFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setModuleFilter("ALL");
    setActionFilter("ALL");
    setSeverityFilter("ALL");
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  const handleExportCsv = async () => {
    if (!canViewLogs || isExporting) return;
    setIsExporting(true);
    try {
      const params = new URLSearchParams();
      if (activeTenantId) params.append("tenantId", activeTenantId);
      if (debouncedSearch) params.append("search", debouncedSearch);
      if (moduleFilter !== "ALL") params.append("module", moduleFilter);
      if (actionFilter !== "ALL") params.append("action", actionFilter);
      if (severityFilter !== "ALL") params.append("severity", severityFilter);
      if (fromDate) params.append("fromDate", fromDate);
      if (toDate) params.append("toDate", toDate);

      const res = await fetch(`/api/audit-logs/export?${params.toString()}`, {
        headers: {
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || "Failed to export audit logs.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Audit logs exported to CSV!");
      refetch();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Unable to export audit logs."
      );
    } finally {
      setIsExporting(false);
    }
  };

  const diffKeys = useMemo(() => {
    if (!selectedLog) return [];
    const oldKeys = selectedLog.oldValues ? Object.keys(selectedLog.oldValues) : [];
    const newKeys = selectedLog.newValues ? Object.keys(selectedLog.newValues) : [];
    return Array.from(new Set([...oldKeys, ...newKeys]));
  }, [selectedLog]);

  if (!canViewLogs) {
    return (
      <Card className="rounded-2xl border-border/80 bg-card p-8 text-center space-y-2">
        <ShieldAlert className="h-8 w-8 text-destructive mx-auto" />
        <p className="text-sm font-semibold text-foreground">Restricted Access</p>
        <p className="text-xs text-muted-foreground">
          Only Super Admin and School Admin accounts can inspect or export institutional audit logs.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top KPI Strip (3 modern cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <AuditKpiCard
          title="Events Today"
          value={summary.totalToday}
          badgeLabel="Live Activity"
          description="Immutable actions logged since midnight"
          icon={Activity}
          tone="primary"
        />
        <AuditKpiCard
          title="Critical Alerts"
          value={summary.criticalCount}
          badgeLabel={summary.criticalCount > 0 ? "Needs Review" : "All Clear"}
          description="Deletions, published mark edits & permission shifts"
          icon={AlertTriangle}
          tone="critical"
        />
        <AuditKpiCard
          title="Financial & Exam Edits"
          value={summary.financialChangesCount}
          badgeLabel="Protected Ledger"
          description="Tracked fee, expense, payroll & marksheet updates"
          icon={ShieldCheck}
          tone="warning"
        />
      </div>

      {/* Filter Bar */}
      <Card className="rounded-2xl border-border/80 bg-card shadow-xs overflow-hidden">
        <div className="px-5 py-3 border-b border-border/60 bg-gradient-to-r from-primary/[0.05] via-card to-card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span className="text-xs font-bold text-foreground">Audit Trail Filters</span>
              <span className="text-[11px] text-muted-foreground hidden sm:inline">
                &bull; Filter by keyword, module, action, severity, or date range
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="h-8 px-3 rounded-lg text-[11px] font-semibold bg-background border-border/80"
            >
              {pagination.total} Event{pagination.total === 1 ? "" : "s"}
            </Badge>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-8 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-foreground cursor-pointer gap-1"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              title="Refresh audit trail"
              className="h-8 w-8 p-0 rounded-lg cursor-pointer bg-background"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", isFetching && "animate-spin")} />
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleExportCsv}
              disabled={isExporting || logs.length === 0}
              className="h-8 px-3.5 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KubaiDuotoneDownload className="h-3.5 w-3.5" />
              )}
              Export CSV
            </Button>
          </div>
        </div>

        <CardContent className="p-4 sm:p-5 space-y-3.5">
          {/* Row 1: Search & Core Dropdowns (strictly top-aligned with uniform h-9 controls) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-start">
            <div className="lg:col-span-6 flex flex-col gap-1.5">
              <Label className="h-4 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                <Search className="h-3 w-3 text-primary" />
                Search Trail
              </Label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Summary, actor name, entity ID..."
                  className="h-9 pl-9 pr-8 text-xs rounded-lg bg-background border-border/80"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <Label className="h-4 flex items-center text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Module
              </Label>
              <ShadcnSelect
                value={moduleFilter}
                onValueChange={(val) => {
                  setModuleFilter(val);
                  setPage(1);
                }}
                options={moduleOptions}
                className="h-9 text-xs rounded-lg bg-background border-border/80"
              />
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <Label className="h-4 flex items-center text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Action
              </Label>
              <ShadcnSelect
                value={actionFilter}
                onValueChange={(val) => {
                  setActionFilter(val);
                  setPage(1);
                }}
                options={ACTION_OPTIONS}
                className="h-9 text-xs rounded-lg bg-background border-border/80"
              />
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <Label className="h-4 flex items-center text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Severity
              </Label>
              <ShadcnSelect
                value={severityFilter}
                onValueChange={(val) => {
                  setSeverityFilter(val);
                  setPage(1);
                }}
                options={SEVERITY_OPTIONS}
                className="h-9 text-xs rounded-lg bg-background border-border/80"
              />
            </div>
          </div>

          {/* Row 2: Date Range & Quick Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-start pt-3 border-t border-border/60">
            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <Label className="h-4 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                <UimCalender className="h-3 w-3 text-primary" />
                From Date
              </Label>
              <DatePicker
                value={fromDate}
                onChange={(v) => {
                  setFromDate(v);
                  setPage(1);
                }}
                maxDate={toDate || undefined}
                placeholder="Start date"
                clearable
                className="h-9 text-xs rounded-lg bg-background border-border/80"
              />
            </div>

            <div className="lg:col-span-2 flex flex-col gap-1.5">
              <Label className="h-4 flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                <UimCalender className="h-3 w-3 text-primary" />
                To Date
              </Label>
              <DatePicker
                value={toDate}
                onChange={(v) => {
                  setToDate(v);
                  setPage(1);
                }}
                minDate={fromDate || undefined}
                placeholder="End date"
                clearable
                className="h-9 text-xs rounded-lg bg-background border-border/80"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-8 flex flex-col gap-1.5">
              <Label className="h-4 flex items-center text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Quick Presets
              </Label>
              <div className="min-h-9 flex flex-wrap items-center gap-2">
                {(() => {
                  const todayIso = formatDateToIsoLocal(new Date());
                  const sevenDaysAgo = new Date();
                  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
                  const weekIso = formatDateToIsoLocal(sevenDaysAgo);
                  const thirtyDaysAgo = new Date();
                  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
                  const monthIso = formatDateToIsoLocal(thirtyDaysAgo);

                  const isTodayActive = fromDate === todayIso && toDate === todayIso;
                  const isWeekActive = fromDate === weekIso && toDate === todayIso;
                  const isMonthActive = fromDate === monthIso && toDate === todayIso;
                  const isCriticalActive = severityFilter === "CRITICAL";

                  const toggleDateRange = (startIso: string, endIso: string, isActive: boolean) => {
                    if (isActive) {
                      setFromDate("");
                      setToDate("");
                    } else {
                      setFromDate(startIso);
                      setToDate(endIso);
                    }
                    setPage(1);
                  };

                  return (
                    <>
                      <Button
                        type="button"
                        variant={isTodayActive ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleDateRange(todayIso, todayIso, isTodayActive)}
                        className="h-9 px-3 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        Today
                      </Button>
                      <Button
                        type="button"
                        variant={isWeekActive ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleDateRange(weekIso, todayIso, isWeekActive)}
                        className="h-9 px-3 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        Last 7 Days
                      </Button>
                      <Button
                        type="button"
                        variant={isMonthActive ? "default" : "outline"}
                        size="sm"
                        onClick={() => toggleDateRange(monthIso, todayIso, isMonthActive)}
                        className="h-9 px-3 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        Last 30 Days
                      </Button>
                      <Button
                        type="button"
                        variant={isCriticalActive ? "destructive" : "outline"}
                        size="sm"
                        onClick={() => {
                          setSeverityFilter(isCriticalActive ? "ALL" : "CRITICAL");
                          setPage(1);
                        }}
                        className={cn(
                          "h-9 px-3 rounded-lg text-xs font-medium cursor-pointer",
                          !isCriticalActive && "text-destructive border-destructive/30 hover:bg-destructive/10"
                        )}
                      >
                        Critical Only
                      </Button>
                      <Button
                        type="button"
                        variant={moduleFilter === "EXAMS" ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          setModuleFilter(moduleFilter === "EXAMS" ? "ALL" : "EXAMS");
                          setPage(1);
                        }}
                        className="h-9 px-3 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        Exam Edits
                      </Button>
                      <Button
                        type="button"
                        variant={moduleFilter === "FEES" ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          setModuleFilter(moduleFilter === "FEES" ? "ALL" : "FEES");
                          setPage(1);
                        }}
                        className="h-9 px-3 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        Fee Activity
                      </Button>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activity Trail Table */}
      <Card className="rounded-2xl border-border/80 bg-card shadow-xs overflow-hidden">
        <CardHeader className="py-4 px-5 border-b border-border/70 bg-gradient-to-r from-primary/[0.04] via-card to-card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-primary/12 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-base font-bold text-foreground">
                Tamper-Proof Activity Trail
              </CardTitle>
              <CardDescription className="text-xs">
                Append-only forensic record with automatic secret redaction and field-level diffing.
              </CardDescription>
            </div>
          </div>
          <Badge
            variant="outline"
            className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 shrink-0 gap-1.5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Append-Only Ledger
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {isSuperAdmin && visibleSelectedCount > 0 && (
            <div className="px-5 py-2.5 bg-destructive/[0.06] border-b border-destructive/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge
                  variant="outline"
                  className="bg-destructive/12 text-destructive border-destructive/30 text-xs font-semibold"
                >
                  {visibleSelectedCount} Selected
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Super Admin cleanup: selected audit log(s) ready for permanent removal.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedIds([])}
                  className="h-8 px-2.5 rounded-lg text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Clear Selection
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isDeletingLogs}
                  onClick={() =>
                    setConfirmDeleteIds(visibleLogIds.filter((id) => selectedIdSet.has(id)))
                  }
                  className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <IcTwotoneDelete className="h-3.5 w-3.5" />
                  Delete Selected ({visibleSelectedCount})
                </Button>
              </div>
            </div>
          )}

          <div ref={tableWrapRef} className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent border-border/70">
                  {isSuperAdmin && (
                    <TableHead className="pl-5 w-[44px]">
                      <div className="flex items-center">
                        <Checkbox
                          aria-label="Select all audit logs on this page"
                          checked={allVisibleSelected}
                          onCheckedChange={toggleSelectAllVisible}
                        />
                      </div>
                    </TableHead>
                  )}
                  <TableHead
                    className={cn(
                      "text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-[68px]",
                      !isSuperAdmin && "pl-5"
                    )}
                  >
                    Actions
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-[155px]">
                    Timestamp
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-[210px]">
                    Actor
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-[140px]">
                    Action
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Module &amp; Summary
                  </TableHead>
                  <TableHead className="pr-5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground w-[110px]">
                    Severity
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <TableRow key={`skeleton-${idx}`} className="border-border/60">
                      {isSuperAdmin && (
                        <TableCell className="pl-5 py-3.5">
                          <div className="h-4 w-4 rounded bg-muted animate-pulse" />
                        </TableCell>
                      )}
                      <TableCell className={cn("py-3.5", !isSuperAdmin && "pl-5")}>
                        <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <div className="h-3.5 w-20 rounded bg-muted animate-pulse" />
                        <div className="h-2.5 w-28 rounded bg-muted/70 animate-pulse mt-1.5" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <div className="h-3.5 w-28 rounded bg-muted animate-pulse" />
                        <div className="h-4 w-16 rounded bg-muted/70 animate-pulse mt-1.5" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <div className="h-5 w-20 rounded-full bg-muted animate-pulse" />
                      </TableCell>
                      <TableCell className="py-3.5">
                        <div className="h-3.5 w-full max-w-md rounded bg-muted animate-pulse" />
                        <div className="h-2.5 w-36 rounded bg-muted/70 animate-pulse mt-1.5" />
                      </TableCell>
                      <TableCell className="pr-5 py-3.5">
                        <div className="h-5 w-16 rounded-full bg-muted animate-pulse" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isSuperAdmin ? 7 : 6} className="py-12 text-center">
                      <div className="max-w-sm mx-auto space-y-2">
                        <ShieldCheck className="h-8 w-8 text-muted-foreground/60 mx-auto" />
                        <p className="text-sm font-semibold text-foreground">
                          No matching audit events found
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting your search query, module, severity, or date range filters."
                            : "High-risk operations such as fee edits, marksheet updates, expense approvals, and logins appear here automatically."}
                        </p>
                        {hasActiveFilters && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={resetFilters}
                            className="mt-2 h-8 rounded-lg text-xs cursor-pointer"
                          >
                            Clear Filters
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => {
                    const hasDiffPayload =
                      Boolean(log.oldValues && Object.keys(log.oldValues).length > 0) ||
                      Boolean(log.newValues && Object.keys(log.newValues).length > 0);
                    const isRowSelected = selectedIdSet.has(log.id);
                    const isMenuOpen = openActionRowId === log.id;

                    return (
                      <TableRow
                        key={log.id}
                        className={cn(
                          "border-border/60 hover:bg-primary/[0.03] transition-colors",
                          isRowSelected && "bg-primary/[0.04]"
                        )}
                      >
                        {isSuperAdmin && (
                          <TableCell className="pl-5 py-3.5 align-top">
                            <div className="pt-1 flex items-center">
                              <Checkbox
                                aria-label={`Select audit log ${log.id}`}
                                checked={isRowSelected}
                                onCheckedChange={(checked) => toggleSelectRow(log.id, checked)}
                              />
                            </div>
                          </TableCell>
                        )}

                        <TableCell className={cn("py-3.5 align-top", !isSuperAdmin && "pl-5")}>
                          <Popover
                            open={isMenuOpen}
                            onOpenChange={(open) => setOpenActionRowId(open ? log.id : null)}
                          >
                            <PopoverTrigger
                              render={
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="outline"
                                  aria-label="Audit log actions"
                                  className={cn(
                                    "h-8 w-8 rounded-full cursor-pointer transition-colors",
                                    isMenuOpen
                                      ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                                      : "bg-card border-border/80 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                  )}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              }
                            />
                            <PopoverContent
                              align="start"
                              sideOffset={6}
                              className="w-60 p-0 rounded-2xl border border-border/80 bg-popover shadow-xl overflow-hidden"
                            >
                              <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/[0.07] via-card to-card border-b border-border/70">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                    Audit Actions
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] font-semibold px-1.5 py-0"
                                  >
                                    {log.module}
                                  </Badge>
                                </div>
                                <p className="text-xs font-semibold text-foreground truncate mt-0.5">
                                  {log.actorName} &bull; {log.action.replace("_", " ")}
                                </p>
                              </div>

                              <div className="p-1.5 space-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    setSelectedLog(log);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                                    <Eye className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      View Details
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Inspect metadata &amp; field diff
                                    </p>
                                  </div>
                                </button>

                                {isSuperAdmin && (
                                  <div className="pt-1 mt-1 border-t border-border/70">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionRowId(null);
                                        setConfirmDeleteIds([log.id]);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0">
                                        <IcTwotoneDelete className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-destructive">
                                          Delete Log
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Permanently remove entry
                                        </p>
                                      </div>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>

                        <TableCell className="py-3.5 align-top">
                          <div
                            title={formatExactDateTime(log.createdAt)}
                            className="space-y-0.5 cursor-default"
                          >
                            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                              <UimClock className="h-3.5 w-3.5 text-primary shrink-0" />
                              {formatRelativeTime(log.createdAt)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {new Date(log.createdAt).toLocaleTimeString(undefined, {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}{" "}
                              &bull;{" "}
                              {new Date(log.createdAt).toLocaleDateString(undefined, {
                                month: "short",
                                day: "2-digit",
                              })}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="py-3.5 align-top">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={cn(
                                "h-8 w-8 rounded-full border text-[11px] font-bold flex items-center justify-center shrink-0",
                                getRoleAvatarTone(log.actorRole)
                              )}
                            >
                              {getActorInitials(log.actorName)}
                            </div>
                            <div className="space-y-0.5 min-w-0">
                              <p className="text-xs font-semibold text-foreground truncate">
                                {log.actorName}
                              </p>
                              <Badge
                                variant="outline"
                                className="text-[10px] font-semibold px-1.5 py-0 bg-muted/60 text-muted-foreground border-border"
                              >
                                {log.actorRole}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="py-3.5 align-top">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-bold tracking-wide rounded-md px-2 py-0.5",
                              getActionBadgeTone(log.action)
                            )}
                          >
                            {log.action.replace("_", " ")}
                          </Badge>
                        </TableCell>

                        <TableCell className="py-3.5 align-top max-w-md">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-semibold bg-primary/8 text-primary border-primary/20 rounded-md"
                              >
                                {log.module}
                              </Badge>
                              <span className="text-[11px] text-muted-foreground font-medium">
                                {log.entityType}
                                {log.entityId ? ` #${log.entityId.slice(-8)}` : ""}
                              </span>
                              {hasDiffPayload && (
                                <Badge
                                  variant="outline"
                                  className="text-[9px] font-semibold px-1.5 py-0 bg-muted/50 text-muted-foreground border-border/80"
                                >
                                  Diff Captured
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-foreground leading-relaxed line-clamp-2">
                              {log.summary}
                            </p>
                          </div>
                        </TableCell>

                        <TableCell className="pr-5 py-3.5 align-top">
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[10px] font-bold rounded-md px-2 py-0.5",
                              getSeverityBadgeTone(log.severity)
                            )}
                          >
                            {log.severity}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 border-t border-border/70 flex flex-wrap items-center justify-between gap-3 bg-muted/20">
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
              <span>
                Page <strong className="text-foreground">{pagination.page}</strong> of{" "}
                <strong className="text-foreground">{pagination.totalPages}</strong> (
                {pagination.total} total)
              </span>
              <div className="w-28">
                <ShadcnSelect
                  value={String(pageSize)}
                  onValueChange={(v) => {
                    setPageSize(Number(v));
                    setPage(1);
                  }}
                  options={PAGE_SIZE_OPTIONS}
                  className="h-8 text-xs rounded-lg bg-card"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!pagination.hasPrevPage || isFetching}
                onClick={() => {
                  const next = Math.max(1, page - 1);
                  preparePageTransition(next);
                  setPage(next);
                }}
                className="h-8 px-2.5 rounded-lg text-xs cursor-pointer gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!pagination.hasNextPage || isFetching}
                onClick={() => {
                  const next = page + 1;
                  preparePageTransition(next);
                  setPage(next);
                }}
                className="h-8 px-2.5 rounded-lg text-xs cursor-pointer gap-1"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Forensic Detail & Before/After Diff Viewer Modal */}
      <Dialog open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl p-5 sm:p-6 gap-4">
          {selectedLog && (
            <>
              <DialogHeader className="min-w-0 pr-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={cn("text-[10px] font-bold", getActionBadgeTone(selectedLog.action))}
                  >
                    {selectedLog.action.replace("_", " ")}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] font-bold",
                      getSeverityBadgeTone(selectedLog.severity)
                    )}
                  >
                    {selectedLog.severity}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] font-semibold">
                    {selectedLog.module}
                  </Badge>
                </div>
                <DialogTitle className="text-base font-bold text-foreground pt-1">
                  {selectedLog.summary}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Event ID: {selectedLog.id} &bull; {formatExactDateTime(selectedLog.createdAt)}
                </DialogDescription>
              </DialogHeader>

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border/80 bg-muted/30 p-3.5 text-xs">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <UserCheck className="h-3 w-3 text-primary" />
                    Actor Snapshot
                  </p>
                  <p className="font-semibold text-foreground">
                    {selectedLog.actorName}{" "}
                    <span className="text-muted-foreground font-normal">
                      ({selectedLog.actorRole})
                    </span>
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Actor ID: {selectedLog.actorId || "System"}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-primary" />
                    Target Entity
                  </p>
                  <p className="font-semibold text-foreground">{selectedLog.entityType}</p>
                  <p className="text-[11px] text-muted-foreground break-all">
                    Entity ID: {selectedLog.entityId || "N/A"}
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <Globe className="h-3 w-3 text-primary" />
                    IP Address &amp; Scope
                  </p>
                  <p className="font-medium text-foreground">
                    {selectedLog.ipAddress || "Not captured"}
                  </p>
                  {selectedLog.tenant?.name && (
                    <p className="text-[11px] text-muted-foreground">
                      Institution: {selectedLog.tenant.name}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <Monitor className="h-3 w-3 text-primary" />
                    User Agent
                  </p>
                  <p className="text-[11px] text-muted-foreground break-words line-clamp-3">
                    {selectedLog.userAgent || "Not captured"}
                  </p>
                </div>
              </div>

              {/* Side-by-Side Before vs. After Diff Viewer */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                    Before vs. After Field Diff
                  </p>
                  <span className="text-[11px] text-muted-foreground">
                    Sensitive tokens &amp; passwords are automatically redacted
                  </span>
                </div>

                {diffKeys.length === 0 ? (
                  <div className="rounded-xl border border-border/70 bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                    No field-level diff payload recorded for this {selectedLog.action.toLowerCase()} event.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <div className="col-span-3">Field</div>
                      <div className="col-span-4 text-destructive">Before (Old Value)</div>
                      <div className="col-span-5 text-emerald-600 dark:text-emerald-400">
                        After (New Value)
                      </div>
                    </div>

                    {diffKeys.map((fieldKey) => {
                      const hasOld = Boolean(
                        selectedLog.oldValues && fieldKey in selectedLog.oldValues
                      );
                      const hasNew = Boolean(
                        selectedLog.newValues && fieldKey in selectedLog.newValues
                      );
                      const oldVal = hasOld ? selectedLog.oldValues?.[fieldKey] : undefined;
                      const newVal = hasNew ? selectedLog.newValues?.[fieldKey] : undefined;

                      return (
                        <div
                          key={fieldKey}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-xl border border-border/80 bg-card p-3 items-start"
                        >
                          <div className="sm:col-span-3">
                            <p className="text-xs font-bold text-foreground break-words">
                              {fieldKey}
                            </p>
                          </div>

                          <div className="sm:col-span-4 rounded-lg border border-destructive/25 bg-destructive/8 px-2.5 py-2">
                            <p className="sm:hidden text-[10px] font-bold uppercase text-destructive mb-1">
                              Before
                            </p>
                            <pre className="text-[11px] text-destructive whitespace-pre-wrap break-words font-sans m-0">
                              {formatDiffValue(oldVal)}
                            </pre>
                          </div>

                          <div className="sm:col-span-5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-2">
                            <p className="sm:hidden text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 mb-1">
                              After
                            </p>
                            <pre className="text-[11px] text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap break-words font-sans m-0">
                              {formatDiffValue(newVal)}
                            </pre>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reusable Shadcn Confirm Dialog for Single or Bulk Super Admin Audit Log Deletion */}
      <ConfirmDialog
        open={Boolean(confirmDeleteIds && confirmDeleteIds.length > 0)}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteIds(null);
        }}
        onConfirm={handleConfirmDelete}
        title={
          confirmDeleteIds && confirmDeleteIds.length > 1
            ? "Delete Selected Audit Logs"
            : "Delete Audit Log"
        }
        description="Are you sure you want to permanently remove the selected audit log record(s)?"
        badgeText="Super Admin Only"
        itemName={
          confirmDeleteIds && confirmDeleteIds.length > 1
            ? `${confirmDeleteIds.length} Selected Audit Log Entries`
            : logs.find((l) => l.id === confirmDeleteIds?.[0])?.summary || "Audit Log Record"
        }
        itemMeta={
          confirmDeleteIds && confirmDeleteIds.length === 1
            ? (() => {
                const target = logs.find((l) => l.id === confirmDeleteIds[0]);
                return target
                  ? `${target.actorName} (${target.actorRole}) • ${target.module} • ${target.action}`
                  : undefined;
              })()
            : `Bulk deletion of ${confirmDeleteIds?.length || 0} log(s)`
        }
        warningText="This action cannot be undone. Deleted audit records are permanently removed from PostgreSQL."
        confirmLabel={
          isDeletingLogs
            ? "Deleting..."
            : confirmDeleteIds && confirmDeleteIds.length > 1
            ? `Delete ${confirmDeleteIds.length} Logs`
            : "Delete Log"
        }
        isLoading={isDeletingLogs}
      />
    </div>
  );
}
