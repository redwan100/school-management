"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetLeavesQuery,
  useApplyLeaveMutation,
  useReviewLeaveMutation,
  useGetStaffQuery,
} from "@/redux/api/baseApi";
import {
  CalendarDays,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  UserCheck,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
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

export default function LeaveModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector((state) => state.auth);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState("");

  const { data: leavesResponse, isLoading, refetch } = useGetLeavesQuery({
    tenantId: activeTenantId,
  });

  const { data: staffResponse } = useGetStaffQuery({
    tenantId: activeTenantId,
  });

  const [applyLeave, { isLoading: isApplying }] = useApplyLeaveMutation();
  const [reviewLeave, { isLoading: isReviewing }] = useReviewLeaveMutation();

  const leaves = leavesResponse?.data || [];
  const staffList = staffResponse?.data || [];

  const pendingLeaves = leaves.filter((l: any) => l.status === "PENDING");
  const approvedLeaves = leaves.filter((l: any) => l.status === "APPROVED");
  const rejectedLeaves = leaves.filter((l: any) => l.status === "REJECTED");

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason) return;

    try {
      const res = await applyLeave({
        startDate,
        endDate,
        reason,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback(res.message || "Leave application submitted successfully!");
        setStartDate("");
        setEndDate("");
        setReason("");
        setTimeout(() => {
          setShowApplyModal(false);
          setFeedback("");
          refetch();
        }, 1500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to submit leave request.");
    }
  };

  const handleReview = async (leaveId: string, status: "APPROVED" | "REJECTED") => {
    try {
      const res = await reviewLeave({
        leaveId,
        status,
        reviewNotes: `Reviewed and ${status.toLowerCase()} by administration.`,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback(`Leave request marked as ${status}!`);
        refetch();
        setTimeout(() => setFeedback(""), 2500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to review leave.");
    }
  };

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="HR & Absence"
        title="Leave Applications & Faculty Absence Management"
        description={`Submit official leave requests, track administrative approvals, and maintain faculty coverage for ${activeTenantName}.`}
        buttonText="Apply for Leave"
        onButtonClick={() => setShowApplyModal(true)}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Requests"
          value={leaves.length.toString()}
          description="Academic year applications"
          icon={CalendarDays}
        />
        <MetricCard
          title="Pending Approvals"
          value={pendingLeaves.length.toString()}
          description="Awaiting admin action"
          icon={Clock}
        />
        <MetricCard
          title="Approved Leaves"
          value={approvedLeaves.length.toString()}
          description="Sanctioned absences"
          icon={CheckCircle2}
        />
        <MetricCard
          title="Rejected / Void"
          value={rejectedLeaves.length.toString()}
          description="Declined requests"
          icon={XCircle}
        />
      </div>

      {feedback && (
        <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
          feedback.includes("success") || feedback.includes("APPROVED") || feedback.includes("submitted")
            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
            : "bg-destructive/10 text-destructive border border-destructive/20"
        }`}>
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Leave Requests Table */}
      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Staff Leave Ledger
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              All faculty and staff leave applications with date intervals and approval status.
            </CardDescription>
          </div>
          <Button
            size="sm"
            onClick={() => setShowApplyModal(true)}
            className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Apply Leave
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-xs font-semibold text-muted-foreground">Applicant Name</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Department</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Start Date</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">End Date</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Reason</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">Status</TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                      Loading leave requests...
                    </TableCell>
                  </TableRow>
                ) : leaves.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                      No leave requests filed yet. Click &quot;Apply Leave&quot; to submit a request.
                    </TableCell>
                  </TableRow>
                ) : (
                  leaves.map((l: any) => (
                    <TableRow key={l.id} className="border-b border-border/50 hover:bg-muted/30">
                      <TableCell>
                        <div className="font-semibold text-xs text-foreground">
                          {l.staff?.user?.name || "Staff Member"}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {l.staff?.user?.email}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {l.staff?.department?.name || "Academic"}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {new Date(l.startDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {new Date(l.endDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                        {l.reason}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            l.status === "APPROVED"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                              : l.status === "REJECTED"
                              ? "bg-destructive/15 text-destructive border border-destructive/30"
                              : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {l.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {activeRole !== "TEACHER" && l.status === "PENDING" ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => handleReview(l.id, "APPROVED")}
                              disabled={isReviewing}
                              className="h-7 px-2.5 text-[11px] rounded-md font-medium cursor-pointer bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleReview(l.id, "REJECTED")}
                              disabled={isReviewing}
                              className="h-7 px-2.5 text-[11px] rounded-md font-medium cursor-pointer"
                            >
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground italic">
                            {l.status === "APPROVED" ? "Sanctioned" : l.status === "REJECTED" ? "Declined" : "In Review"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Apply Leave Modal */}
      <FormDialog
        open={showApplyModal}
        onOpenChange={setShowApplyModal}
        title="Submit Official Leave Application"
        description="Formal request forwarded to the Principal / School Administration."
        icon={CalendarDays}
        maxWidth="lg"
      >
        <form onSubmit={handleApplyLeave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Leave Start Date *</Label>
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
              <Label>Leave End Date *</Label>
              <DatePicker
                value={endDate}
                minDate={startDate || undefined}
                onChange={setEndDate}
                placeholder="Select end date"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Reason & Explanatory Details *</Label>
            <Textarea
              rows={4}
              placeholder="Specify grounds for absence (e.g. Medical emergency, Family event, Academic seminar)..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowApplyModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isApplying}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isApplying ? "Submitting..." : "Submit Application"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
