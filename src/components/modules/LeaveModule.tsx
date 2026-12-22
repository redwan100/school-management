"use client";

import { useState, useMemo } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetLeavesQuery,
  useApplyLeaveMutation,
  useReviewLeaveMutation,
  useUpdateLeaveMutation,
  useDeleteLeaveMutation,
  useGetStaffQuery,
} from "@/redux/api/baseApi";
import {
  Plus,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  SlidersHorizontal,
  X,
  FileText,
  MoreVertical,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import {
  printLeaveApplication,
  type PrintableLeaveRecord,
} from "@/lib/print-leave-application";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DatePicker, formatDateToIsoLocal } from "@/components/ui/date-picker";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

function getInitials(name?: string | null): string {
  const clean = (name || "").trim();
  if (!clean) return "LM";
  return clean
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getLeaveStatusTone(status?: string): string {
  switch (status) {
    case "APPROVED":
      return "bg-chart-2/15 text-chart-2 border-chart-2/30";
    case "REJECTED":
      return "bg-destructive/15 text-destructive border-destructive/30";
    default:
      return "bg-chart-4/15 text-chart-4 border-chart-4/30";
  }
}

function calculateLeaveDays(start?: string | Date, end?: string | Date): number | null {
  if (!start || !end) return null;
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return null;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return diff;
}

interface StaffOptionItem {
  id: string;
  userId?: string | null;
  employeeId?: string | null;
  department?: { name?: string | null } | null;
  user?: { id?: string; name?: string | null; email?: string | null } | null;
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "data" in err) {
    const data = (err as { data?: { message?: string } }).data;
    if (data?.message) return data.message;
  }
  return fallback;
}

export default function LeaveModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector(
    (state) => state.auth
  );

  const isSuperAdmin = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const isTeacher = activeRole === "TEACHER";
  const canReview = isSuperAdmin;
  const canEditDelete = isSuperAdmin;

  // Apply Modal State
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedApplicantId, setSelectedApplicantId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [applyError, setApplyError] = useState("");

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);

  // Edit Modal State (Super Admin Only)
  const [editingLeave, setEditingLeave] = useState<PrintableLeaveRecord | null>(null);
  const [editStartDate, setEditStartDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editReason, setEditReason] = useState("");
  const [editStatus, setEditStatus] = useState<"PENDING" | "APPROVED" | "REJECTED">("PENDING");
  const [editReviewNotes, setEditReviewNotes] = useState("");
  const [editError, setEditError] = useState("");

  // Delete Modal State (Super Admin Only)
  const [deletingLeave, setDeletingLeave] = useState<PrintableLeaveRecord | null>(null);

  // Reject Remark Modal State
  const [rejectingLeave, setRejectingLeave] = useState<PrintableLeaveRecord | null>(null);
  const [rejectRemark, setRejectRemark] = useState("");
  const [rejectError, setRejectError] = useState("");

  const [feedback, setFeedback] = useState("");

  const { data: leavesResponse, isLoading, refetch } = useGetLeavesQuery({
    tenantId: activeTenantId,
    userId: user?.id,
    email: user?.email,
    role: activeRole,
  });

  const { data: staffResponse } = useGetStaffQuery({
    tenantId: activeTenantId,
  });

  const [applyLeave, { isLoading: isApplying }] = useApplyLeaveMutation();
  const [reviewLeave, { isLoading: isReviewing }] = useReviewLeaveMutation();
  const [updateLeave, { isLoading: isUpdating }] = useUpdateLeaveMutation();
  const [deleteLeave, { isLoading: isDeleting }] = useDeleteLeaveMutation();

  const leaves: PrintableLeaveRecord[] = useMemo(
    () => (Array.isArray(leavesResponse?.data) ? leavesResponse.data : []),
    [leavesResponse]
  );
  const staffList: StaffOptionItem[] = useMemo(
    () => (Array.isArray(staffResponse?.data) ? staffResponse.data : []),
    [staffResponse]
  );

  const myStaffProfile = useMemo(
    () =>
      staffList.find(
        (s) => s.userId === user?.id || s.user?.email?.toLowerCase() === user?.email?.toLowerCase()
      ),
    [staffList, user?.id, user?.email]
  );

  const filteredLeaves = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaves.filter((l) => {
      if (statusFilter !== "ALL" && l.status !== statusFilter) return false;
      if (q) {
        const sName = (l.staff?.user?.name || "").toLowerCase();
        const sEmail = (l.staff?.user?.email || "").toLowerCase();
        const sDept = (l.staff?.department?.name || "").toLowerCase();
        const sReason = (l.reason || "").toLowerCase();
        if (
          !sName.includes(q) &&
          !sEmail.includes(q) &&
          !sDept.includes(q) &&
          !sReason.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [leaves, searchQuery, statusFilter]);

  const hasActiveFilters = Boolean(searchQuery.trim()) || statusFilter !== "ALL";

  const pendingLeaves = leaves.filter((l) => l.status === "PENDING");
  const approvedLeaves = leaves.filter((l) => l.status === "APPROVED");
  const rejectedLeaves = leaves.filter((l) => l.status === "REJECTED");

  const handleOpenApplyModal = () => {
    setApplyError("");
    setSelectedApplicantId(myStaffProfile?.id || staffList[0]?.id || "");
    setShowApplyModal(true);
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyError("");

    if (!startDate || !endDate || !reason.trim()) {
      setApplyError("Please select start date, end date, and enter a reason.");
      return;
    }

    if (endDate < startDate) {
      setApplyError("End date cannot be earlier than start date.");
      return;
    }

    try {
      const targetStaffId = isTeacher
        ? myStaffProfile?.id
        : selectedApplicantId || myStaffProfile?.id;

      const res = await applyLeave({
        staffId: targetStaffId,
        userId: user?.id,
        email: user?.email,
        role: activeRole,
        startDate,
        endDate,
        reason: reason.trim(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Leave application submitted successfully!");
        setStartDate("");
        setEndDate("");
        setReason("");
        setShowApplyModal(false);
        refetch();
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: unknown) {
      setApplyError(getApiErrorMessage(err, "Failed to submit leave request."));
    }
  };

  const handleApprove = async (leaveId: string) => {
    if (!canReview) return;
    try {
      const res = await reviewLeave({
        leaveId,
        status: "APPROVED",
        reviewNotes: "Reviewed and approved by administration.",
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Leave request marked as APPROVED!");
        refetch();
        setTimeout(() => setFeedback(""), 3000);
      }
    } catch (err: unknown) {
      setFeedback(getApiErrorMessage(err, "Failed to approve leave."));
    }
  };

  const handleOpenRejectModal = (leave: PrintableLeaveRecord) => {
    if (!canReview) return;
    setRejectingLeave(leave);
    setRejectRemark("");
    setRejectError("");
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReview || !rejectingLeave) return;
    setRejectError("");

    if (!rejectRemark.trim()) {
      setRejectError("Please enter a remark explaining why this leave is rejected.");
      return;
    }

    try {
      const res = await reviewLeave({
        leaveId: rejectingLeave.id,
        status: "REJECTED",
        reviewNotes: rejectRemark.trim(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Leave request rejected with remark.");
        setRejectingLeave(null);
        setRejectRemark("");
        refetch();
        setTimeout(() => setFeedback(""), 3000);
      }
    } catch (err: unknown) {
      setRejectError(getApiErrorMessage(err, "Failed to reject leave application."));
    }
  };

  const handleOpenEdit = (leave: PrintableLeaveRecord) => {
    if (!canEditDelete) return;
    setEditingLeave(leave);
    setEditStartDate(
      leave.startDate ? formatDateToIsoLocal(new Date(leave.startDate)) : ""
    );
    setEditEndDate(leave.endDate ? formatDateToIsoLocal(new Date(leave.endDate)) : "");
    setEditReason(leave.reason || "");
    setEditStatus((leave.status as "PENDING" | "APPROVED" | "REJECTED") || "PENDING");
    setEditReviewNotes(leave.reviewNotes || "");
    setEditError("");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditDelete || !editingLeave) return;
    setEditError("");

    if (!editStartDate || !editEndDate) {
      setEditError("Start date and end date are required.");
      return;
    }
    if (editEndDate < editStartDate) {
      setEditError("End date cannot be earlier than start date.");
      return;
    }

    try {
      const res = await updateLeave({
        leaveId: editingLeave.id,
        startDate: editStartDate,
        endDate: editEndDate,
        status: editStatus,
        reviewNotes: editReviewNotes.trim(),
      }).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Leave application updated successfully!");
        setEditingLeave(null);
        refetch();
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: unknown) {
      setEditError(getApiErrorMessage(err, "Failed to update leave application."));
    }
  };

  const handleConfirmDelete = async () => {
    if (!canEditDelete || !deletingLeave) return;
    try {
      const res = await deleteLeave({ id: deletingLeave.id }).unwrap();
      if (res?.success) {
        setFeedback(res.message || "Leave application deleted successfully!");
        setDeletingLeave(null);
        refetch();
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: unknown) {
      setFeedback(getApiErrorMessage(err, "Failed to delete leave application."));
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText={isTeacher ? "Personal Leave Portal" : "HR & Absence Management"}
        badgeSubtext={activeTenantName}
        title={
          isTeacher
            ? "My Leave Applications"
            : "Leave Applications & Faculty Absence Management"
        }
        description={
          isTeacher
            ? `Submit new leave applications and track approval standing for your personal faculty account at ${activeTenantName}.`
            : `Review faculty leave requests, sanction absences, and manage institutional leave records for ${activeTenantName}.`
        }
        buttonText="Apply for Leave"
        onButtonClick={handleOpenApplyModal}
      />

      {/* Variable-Color Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Requests"
          value={leaves.length.toString()}
          description={isTeacher ? "Your submitted leaves" : "Academic year applications"}
          icon={UimCalender}
          iconColor="text-primary"
          iconBg="bg-primary/15"
          accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
        />
        <MetricCard
          title="Pending Approvals"
          value={pendingLeaves.length.toString()}
          description="Awaiting admin action"
          icon={UimClock}
          iconColor="text-chart-4"
          iconBg="bg-chart-4/15"
          accentClass="border-t-2 border-t-chart-4 bg-gradient-to-br from-chart-4/[0.06] to-card"
        />
        <MetricCard
          title="Approved Leaves"
          value={approvedLeaves.length.toString()}
          description="Sanctioned absences"
          icon={CheckCircle2}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
          accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
        />
        <MetricCard
          title="Rejected / Void"
          value={rejectedLeaves.length.toString()}
          description="Declined requests"
          icon={XCircle}
          iconColor="text-destructive"
          iconBg="bg-destructive/15"
          accentClass="border-t-2 border-t-destructive bg-gradient-to-br from-destructive/[0.06] to-card"
        />
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 animate-in fade-in-50 ${
            feedback.includes("success") ||
            feedback.includes("APPROVED") ||
            feedback.includes("submitted") ||
            feedback.includes("deleted")
              ? "bg-chart-2/12 text-chart-2 border border-chart-2/30"
              : "bg-destructive/10 text-destructive border border-destructive/25"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Colorful Leave Ledger Card */}
      <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="flex flex-col p-5 pb-4 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-base font-bold text-foreground">
                  {isTeacher ? "My Leave Applications Ledger" : "Staff Leave Ledger"}
                </CardTitle>
                <Badge
                  variant="outline"
                  className="text-[11px] bg-primary/12 text-primary border-primary/25"
                >
                  {filteredLeaves.length} / {leaves.length} requests
                </Badge>
                {isTeacher && (
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-chart-3/12 text-chart-3 border-chart-3/25"
                  >
                    Personal View &bull; Create Only
                  </Badge>
                )}
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                {isTeacher
                  ? "Your personal leave applications with date intervals and administrative review status."
                  : "All faculty and staff leave applications with date intervals, approval status, and Super Admin controls."}
              </CardDescription>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("ALL");
                  }}
                  className="h-9 px-3 text-xs font-medium gap-1 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </Button>
              )}
              <Button
                size="sm"
                onClick={handleOpenApplyModal}
                className="h-9 rounded-lg px-3.5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Apply Leave
              </Button>
            </div>
          </div>

          {/* Search & Status Filter Bar */}
          <div className="w-full p-3 rounded-xl border border-primary/20 bg-card/85 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="relative sm:col-span-8">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary" />
              <Input
                placeholder={
                  isTeacher
                    ? "Search your leave reason..."
                    : "Search applicant name, email, department, or reason..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-8 text-xs bg-background border-border/80"
              />
            </div>

            <div className="sm:col-span-4 flex items-center gap-2">
              <div className="h-7 w-7 rounded-md bg-chart-5/15 text-chart-5 flex items-center justify-center shrink-0">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <ShadcnSelect
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  className="bg-background border-border/80"
                  options={[
                    { value: "ALL", label: "All Statuses" },
                    { value: "PENDING", label: "PENDING" },
                    { value: "APPROVED", label: "APPROVED" },
                    { value: "REJECTED", label: "REJECTED" },
                  ]}
                />
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                    Actions
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Applicant Name
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Department
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Duration
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Reason
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-10 text-xs text-muted-foreground"
                    >
                      Loading leave requests...
                    </TableCell>
                  </TableRow>
                ) : filteredLeaves.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-10 text-xs text-muted-foreground"
                    >
                      {leaves.length === 0
                        ? 'No leave requests filed yet. Click "Apply Leave" to submit a request.'
                        : "No leave applications match the active search or status filter."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLeaves.map((l, idx: number) => {
                    const applicantName = l.staff?.user?.name || "Staff Member";
                    const days = calculateLeaveDays(l.startDate, l.endDate);
                    const isMenuOpen = openActionRowId === l.id;

                    return (
                      <TableRow
                        key={l.id}
                        className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                          idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                        }`}
                      >
                        <TableCell className="py-3 pl-5 text-center">
                          <Popover
                            open={isMenuOpen}
                            onOpenChange={(open) => setOpenActionRowId(open ? l.id : null)}
                          >
                            <PopoverTrigger
                              render={
                                <button
                                  type="button"
                                  aria-label={`Actions for ${applicantName}`}
                                  title="Leave actions"
                                  className={cn(
                                    "h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs mx-auto",
                                    isMenuOpen
                                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                      : "bg-card border-border/90 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"
                                  )}
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </button>
                              }
                            />
                            <PopoverContent
                              align="start"
                              sideOffset={8}
                              className="w-64 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                            >
                              <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                    Leave Actions
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                  >
                                    {days !== null ? `${days} Day${days === 1 ? "" : "s"}` : "Leave"}
                                  </Badge>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-foreground truncate">
                                    {applicantName}
                                  </p>
                                  <Badge
                                    variant="outline"
                                    className={`text-[9px] px-1.5 py-0 font-semibold shrink-0 ${getLeaveStatusTone(
                                      l.status
                                    )}`}
                                  >
                                    {l.status}
                                  </Badge>
                                </div>
                              </div>

                              <div className="p-1.5 space-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    printLeaveApplication(
                                      l,
                                      activeTenantName || "Institutional School"
                                    );
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-3/10 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-chart-3/12 text-chart-3 flex items-center justify-center shrink-0">
                                    <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      Print Application
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Print formal A4 leave application
                                    </p>
                                  </div>
                                </button>

                                {canReview && l.status === "PENDING" && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isReviewing}
                                      onClick={() => {
                                        setOpenActionRowId(null);
                                        handleApprove(l.id);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-2/12 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 flex items-center justify-center shrink-0">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-chart-2">
                                          Approve Leave
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Sanction leave request immediately
                                        </p>
                                      </div>
                                    </button>

                                    <button
                                      type="button"
                                      disabled={isReviewing}
                                      onClick={() => {
                                        setOpenActionRowId(null);
                                        handleOpenRejectModal(l);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-amber-500/12 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                                        <XCircle className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                                          Reject Request
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Decline with administrative remark
                                        </p>
                                      </div>
                                    </button>
                                  </>
                                )}

                                {canEditDelete && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionRowId(null);
                                        handleOpenEdit(l);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-primary/12 flex items-center justify-center shrink-0">
                                        <WithiconsEditDuo className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-foreground">
                                          Edit Application
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Modify dates, status &amp; review notes
                                        </p>
                                      </div>
                                    </button>

                                    <div className="pt-1.5 mt-1 border-t border-border/70">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionRowId(null);
                                          setDeletingLeave(l);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer"
                                      >
                                        <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0">
                                          <IcTwotoneDelete className="h-3.5 w-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-destructive">
                                            Delete Application
                                          </p>
                                          <p className="text-[10px] text-muted-foreground truncate">
                                            Remove leave record permanently
                                          </p>
                                        </div>
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0">
                              {getInitials(applicantName)}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-xs text-foreground truncate">
                                {applicantName}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {l.staff?.user?.email}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-medium bg-chart-5/10 text-chart-5 border-chart-5/25"
                          >
                            {l.staff?.department?.name || "Academic"}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <Badge
                              variant="outline"
                              className="bg-chart-3/10 text-chart-3 border-chart-3/25 px-1.5 py-0"
                            >
                              {new Date(l.startDate).toLocaleDateString()}
                            </Badge>
                            <span className="text-muted-foreground">&rarr;</span>
                            <Badge
                              variant="outline"
                              className="bg-chart-3/10 text-chart-3 border-chart-3/25 px-1.5 py-0"
                            >
                              {new Date(l.endDate).toLocaleDateString()}
                            </Badge>
                            {days !== null && (
                              <span className="text-[10px] text-muted-foreground font-semibold">
                                ({days}d)
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-3 max-w-[240px]">
                          <p className="text-xs text-foreground truncate" title={l.reason}>
                            {l.reason}
                          </p>
                          {l.reviewNotes && (
                            <p className="text-[10px] text-muted-foreground truncate">
                              Note: {l.reviewNotes}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="py-3 pr-5">
                          <Badge
                            variant="outline"
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${getLeaveStatusTone(
                              l.status
                            )}`}
                          >
                            {l.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Apply Leave Modal */}
      <FormDialog
        open={showApplyModal}
        onOpenChange={(open) => {
          setShowApplyModal(open);
          if (!open) setApplyError("");
        }}
        title="Submit Official Leave Application"
        description="Formal request forwarded to the Principal / School Administration."
        icon={UimCalender}
        badgeText={isTeacher ? "Faculty Request" : "New Application"}
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowApplyModal(false)}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="apply-leave-form"
              size="sm"
              disabled={isApplying}
              className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isApplying ? "Submitting..." : "Submit Application"}
            </Button>
          </div>
        }
      >
        <form id="apply-leave-form" onSubmit={handleApplyLeave} className="space-y-4">
          {applyError && (
            <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{applyError}</span>
            </div>
          )}

          {isSuperAdmin && staffList.length > 0 && (
            <div className="p-3.5 rounded-xl border border-chart-5/25 bg-chart-5/[0.05] space-y-1.5">
              <Label className="text-[11px] font-bold uppercase tracking-wider text-chart-5">
                Applicant Faculty / Staff
              </Label>
              <ShadcnSelect
                value={selectedApplicantId}
                onValueChange={setSelectedApplicantId}
                className="bg-card border-border/80"
                options={staffList.map((st) => ({
                  value: st.id,
                  label: `${st.user?.name} (${st.employeeId} • ${
                    st.department?.name || "Academics"
                  })`,
                }))}
              />
            </div>
          )}

          <div className="p-4 rounded-xl border border-primary/25 bg-primary/[0.04] space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 rounded-md bg-primary/15 text-primary flex items-center justify-center">
                <UimCalender className="h-3.5 w-3.5" />
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Leave Duration
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Leave Start Date *
                </Label>
                <DatePicker
                  value={startDate}
                  onChange={(val) => {
                    setStartDate(val);
                    if (endDate && val > endDate) setEndDate(val);
                  }}
                  placeholder="Select start date"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Leave End Date *
                </Label>
                <DatePicker
                  value={endDate}
                  minDate={startDate || undefined}
                  onChange={setEndDate}
                  placeholder="Select end date"
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-chart-2/25 bg-chart-2/[0.05] space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 rounded-md bg-chart-2/15 text-chart-2 flex items-center justify-center">
                <FileText className="h-3.5 w-3.5" />
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-chart-2">
                Reason &amp; Explanatory Details *
              </p>
            </div>
            <Textarea
              rows={4}
              placeholder="Specify grounds for absence (e.g. Medical emergency, Family event, Academic seminar)..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="bg-card border-border/80"
              required
            />
          </div>
        </form>
      </FormDialog>

      {/* Edit Leave Modal (Super Admin Only) */}
      {canEditDelete && (
        <FormDialog
          open={Boolean(editingLeave)}
          onOpenChange={(open) => {
            if (!open) {
              setEditingLeave(null);
              setEditError("");
            }
          }}
          title="Edit Leave Application"
          description="Super Admin override to modify leave dates, status, or administrative notes."
          icon={WithiconsEditDuo}
          badgeText="Super Admin Only"
          maxWidth="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingLeave(null)}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="edit-leave-form"
                size="sm"
                disabled={isUpdating}
                className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isUpdating ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          }
        >
          {editingLeave && (
            <form id="edit-leave-form" onSubmit={handleSaveEdit} className="space-y-4">
              {editError && (
                <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/[0.04] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-xs flex items-center justify-center shrink-0">
                    {getInitials(editingLeave.staff?.user?.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-xs text-foreground truncate">
                      {editingLeave.staff?.user?.name || "Staff Member"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {editingLeave.staff?.user?.email}
                    </p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold bg-chart-5/10 text-chart-5 border-chart-5/25 shrink-0"
                >
                  {editingLeave.staff?.department?.name || "Academic"}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Start Date *
                  </Label>
                  <DatePicker
                    value={editStartDate}
                    onChange={(val) => {
                      setEditStartDate(val);
                      if (editEndDate && val > editEndDate) setEditEndDate(val);
                    }}
                    placeholder="Select start date"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    End Date *
                  </Label>
                  <DatePicker
                    value={editEndDate}
                    minDate={editStartDate || undefined}
                    onChange={setEditEndDate}
                    placeholder="Select end date"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Approval Status
                  </Label>
                  <ShadcnSelect
                    value={editStatus}
                    onValueChange={(v) =>
                      setEditStatus(v as "PENDING" | "APPROVED" | "REJECTED")
                    }
                    className="bg-card border-border/80"
                    options={[
                      { value: "PENDING", label: "PENDING" },
                      { value: "APPROVED", label: "APPROVED" },
                      { value: "REJECTED", label: "REJECTED" },
                    ]}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label className="text-[11px] font-semibold text-foreground/85">
                    Reason
                  </Label>
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Locked (Applicant Original)
                  </span>
                </div>
                <Textarea
                  rows={3}
                  value={editReason}
                  disabled
                  readOnly
                  className="bg-muted/60 text-muted-foreground border-border/70 cursor-not-allowed opacity-85"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Admin Review Notes
                </Label>
                <Input
                  placeholder="Optional review remarks..."
                  value={editReviewNotes}
                  onChange={(e) => setEditReviewNotes(e.target.value)}
                  className="h-9 text-xs bg-card border-border/80"
                />
              </div>
            </form>
          )}
        </FormDialog>
      )}

      {/* Reject Leave With Remark Dialog */}
      {canReview && (
        <FormDialog
          open={Boolean(rejectingLeave)}
          onOpenChange={(open) => {
            if (!open) {
              setRejectingLeave(null);
              setRejectRemark("");
              setRejectError("");
            }
          }}
          title="Reject Leave Application"
          description="Provide an official remark explaining the rejection before confirming."
          icon={XCircle}
          badgeText="Remark Required"
          maxWidth="md"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectingLeave(null)}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="reject-leave-form"
                variant="destructive"
                size="sm"
                disabled={isReviewing}
                className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer"
              >
                {isReviewing ? "Rejecting..." : "Confirm Reject"}
              </Button>
            </div>
          }
        >
          {rejectingLeave && (
            <form id="reject-leave-form" onSubmit={handleConfirmReject} className="space-y-4">
              {rejectError && (
                <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{rejectError}</span>
                </div>
              )}

              <div className="p-3.5 rounded-xl border border-destructive/25 bg-destructive/[0.04] space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-foreground">
                    {rejectingLeave.staff?.user?.name || "Staff Member"}
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-medium bg-chart-5/10 text-chart-5 border-chart-5/25"
                  >
                    {rejectingLeave.staff?.department?.name || "Academic"}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {new Date(rejectingLeave.startDate).toLocaleDateString()} &rarr;{" "}
                  {new Date(rejectingLeave.endDate).toLocaleDateString()}
                </p>
                <p className="text-[11px] text-foreground/85 pt-0.5">
                  <span className="font-semibold text-muted-foreground">Reason:</span>{" "}
                  {rejectingLeave.reason}
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-destructive">
                  Rejection Remark *
                </Label>
                <Textarea
                  rows={3}
                  placeholder="Enter reason or remarks for declining this leave request..."
                  value={rejectRemark}
                  onChange={(e) => {
                    setRejectRemark(e.target.value);
                    if (rejectError) setRejectError("");
                  }}
                  className="bg-card border-border/80 focus-visible:border-destructive focus-visible:ring-destructive/25"
                  required
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {[
                    "Exam invigilation duty scheduled",
                    "Class coverage unavailable on requested dates",
                    "Insufficient advance notice submitted",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setRejectRemark(preset);
                        setRejectError("");
                      }}
                      className="text-[10px] px-2 py-0.5 rounded-full border border-border bg-muted/50 hover:bg-destructive/10 hover:border-destructive/30 text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </FormDialog>
      )}

      {/* Delete Leave Confirmation Dialog (Super Admin Only) */}
      {canEditDelete && (
        <FormDialog
          open={Boolean(deletingLeave)}
          onOpenChange={(open) => !open && setDeletingLeave(null)}
          title="Delete Leave Application"
          description="Are you sure you want to permanently delete this leave application?"
          icon={IcTwotoneDelete}
          badgeText="Super Admin Only"
          maxWidth="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingLeave(null)}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          }
        >
          {deletingLeave && (
            <div className="p-3.5 rounded-xl border border-destructive/25 bg-destructive/5 space-y-1.5 text-xs">
              <p className="font-medium text-foreground">
                Applicant:{" "}
                <span className="font-bold text-destructive">
                  {deletingLeave.staff?.user?.name || "Staff Member"}
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                Dates: {new Date(deletingLeave.startDate).toLocaleDateString()} &rarr;{" "}
                {new Date(deletingLeave.endDate).toLocaleDateString()} ({deletingLeave.status})
              </p>
              <p className="text-[11px] text-muted-foreground">
                This action permanently removes the leave record from PostgreSQL.
              </p>
            </div>
          )}
        </FormDialog>
      )}
    </div>
  );
}
