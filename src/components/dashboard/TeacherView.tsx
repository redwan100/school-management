"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { currencyFormatter } from "@/utils/currencyFormatter";
import {
  useGetRoutinesQuery,
  useGetAttendanceQuery,
  useSubmitAttendanceMutation,
  useGetStaffQuery,
  useGetHomeworkQuery,
  useAssignHomeworkMutation,
  useGetClassesQuery,
  useGetPayrollQuery,
  useGetLeavesQuery,
  useApplyLeaveMutation,
} from "@/redux/api/baseApi";
import {
  BookOpen,
  GraduationCap,
  FileCheck2,
  Check,
  Send,
  Plus,
  Coins,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  LogOut,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

interface TeacherViewProps {
  onNavigate?: (tab: string) => void;
}

export default function TeacherView({ onNavigate }: TeacherViewProps) {
  const { user, activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);

  const { data: routinesResponse } = useGetRoutinesQuery({
    tenantId: activeTenantId,
  });

  const { data: homeworkResponse, refetch: refetchHw } = useGetHomeworkQuery({
    tenantId: activeTenantId,
  });

  const { data: payrollResponse } = useGetPayrollQuery({
    tenantId: activeTenantId,
  });

  const { data: leavesResponse, refetch: refetchLeaves } = useGetLeavesQuery({
    tenantId: activeTenantId,
  });

  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [assignHomework, { isLoading: isPostingHw }] = useAssignHomeworkMutation();
  const [applyLeave, { isLoading: isApplyingLeave }] = useApplyLeaveMutation();

  const [hwTitle, setHwTitle] = useState("");
  const [hwDesc, setHwDesc] = useState("");
  const [hwDue, setHwDue] = useState("");
  const [hwFeedback, setHwFeedback] = useState("");

  const [leaveStart, setLeaveStart] = useState("");
  const [leaveEnd, setLeaveEnd] = useState("");
  const [leaveReason, setLeaveReason] = useState("");
  const [leaveFeedback, setLeaveFeedback] = useState("");
  const [showLeaveModal, setShowLeaveModal] = useState(false);

  const todayStr = new Date().toISOString().split("T")[0];

  const { data: staffResponse } = useGetStaffQuery({
    tenantId: activeTenantId,
  });

  const { data: attendanceResponse, refetch: refetchAttendance } = useGetAttendanceQuery({
    tenantId: activeTenantId,
    target: "STAFF",
    date: todayStr,
  });

  const [submitAttendance, { isLoading: isClockingIn }] = useSubmitAttendanceMutation();
  const [clockFeedback, setClockFeedback] = useState("");

  const staffList = staffResponse?.data || [];
  const staffAttendances = attendanceResponse?.data || [];

  // Match the logged in teacher profile
  const teacherProfile = staffList.find(
    (s: any) => s.userId === user?.id || s.user?.email === user?.email
  ) || staffList[0];

  const myAttendanceToday = staffAttendances.find(
    (a: any) => a.staffId === teacherProfile?.id
  );

  const isCheckedIn = Boolean(myAttendanceToday?.checkIn);
  const isCheckedOut = Boolean(myAttendanceToday?.checkOut);

  const handleClockIn = async () => {
    if (!teacherProfile?.id) {
      setClockFeedback("Staff profile not found for current session.");
      return;
    }
    try {
      const res = await submitAttendance({
        type: "STAFF",
        staffId: teacherProfile.id,
        date: todayStr,
        status: "PRESENT",
        checkIn: new Date().toISOString(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setClockFeedback("Morning clock-in successfully logged at " + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + "!");
        refetchAttendance();
        setTimeout(() => setClockFeedback(""), 4000);
      }
    } catch (err: any) {
      setClockFeedback(err?.data?.message || "Failed to log clock-in.");
    }
  };

  const handleClockOut = async () => {
    if (!teacherProfile?.id) return;
    try {
      const res = await submitAttendance({
        type: "STAFF",
        staffId: teacherProfile.id,
        date: todayStr,
        status: "PRESENT",
        checkOut: new Date().toISOString(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setClockFeedback("Departure clock-out successfully logged at " + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + "!");
        refetchAttendance();
        setTimeout(() => setClockFeedback(""), 4000);
      }
    } catch (err: any) {
      setClockFeedback(err?.data?.message || "Failed to log clock-out.");
    }
  };
  const routines = routinesResponse?.data || [];
  const homeworkList = homeworkResponse?.data || [];
  const payrolls = payrollResponse?.data || [];
  const leaves = leavesResponse?.data || [];
  const classes = classesResponse?.data || [];

  const handlePostHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hwTitle) return;

    try {
      const res = await assignHomework({
        title: hwTitle,
        description: hwDesc || "Please complete the textbook exercises.",
        dueDate: hwDue || new Date(Date.now() + 2 * 86400000).toISOString(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setHwFeedback(`Homework "${hwTitle}" broadcasted to students!`);
        setHwTitle("");
        setHwDesc("");
        setHwDue("");
        refetchHw();
        setTimeout(() => setHwFeedback(""), 3000);
      }
    } catch (err: any) {
      setHwFeedback(err?.data?.message || "Failed to post homework.");
    }
  };

  const handleQuickApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd || !leaveReason) return;

    try {
      const res = await applyLeave({
        staffId: teacherProfile?.id,
        userId: user?.id,
        email: user?.email,
        startDate: leaveStart,
        endDate: leaveEnd,
        reason: leaveReason,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setLeaveFeedback("Leave application submitted!");
        setLeaveStart("");
        setLeaveEnd("");
        setLeaveReason("");
        refetchLeaves();
        setTimeout(() => {
          setShowLeaveModal(false);
          setLeaveFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setLeaveFeedback(err?.data?.message || "Failed to submit leave.");
    }
  };

  const latestPayslip = payrolls[0];

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Banner */}
      <DashboardBanner
        badgeText="Faculty & Teacher Portal"
        badgeSubtext={activeTenantName}
        title={`Welcome back, ${user?.name || "Professor Abdur Rahim"}`}
        description="View your assigned class schedules, student attendance logs, syllabus plans, payslips, and manage your personal faculty profile."
        actions={
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => onNavigate?.("profile")}
              className="h-9 px-3.5 text-xs cursor-pointer"
            >
              Update My Profile
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowLeaveModal(true)}
              className="h-9 px-3 text-xs cursor-pointer"
            >
              <UimCalender className="h-3.5 w-3.5 mr-1" />
              Apply Leave
            </Button>
          </div>
        }
      />

      {/* Faculty Daily Presence & Attendance Bar */}
      <Card className="rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-lg ${isCheckedIn ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-primary/10 text-primary"}`}>
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-foreground">
                  Faculty Daily Duty & Attendance
                </h4>
                <Badge
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    isCheckedIn
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                  }`}
                >
                  {isCheckedOut ? "Shift Completed" : isCheckedIn ? "Checked In • Active Duty" : "Clock-in Pending"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isCheckedIn
                  ? `Logged in at ${new Date(myAttendanceToday.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${
                      isCheckedOut ? ` • Checked out at ${new Date(myAttendanceToday.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : " • On-campus duty"
                    }`
                  : `Official campus shift starts at 08:30 AM. Please clock-in upon campus entry.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            {!isCheckedIn ? (
              <Button
                size="sm"
                onClick={handleClockIn}
                disabled={isClockingIn}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                {isClockingIn ? "Clocking In..." : "Clock In for Today"}
              </Button>
            ) : !isCheckedOut ? (
              <Button
                size="sm"
                variant="outline"
                onClick={handleClockOut}
                disabled={isClockingIn}
                className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
              >
                <LogOut className="h-3.5 w-3.5 mr-1.5" />
                {isClockingIn ? "Updating..." : "Clock Out"}
              </Button>
            ) : (
              <Badge variant="outline" className="text-xs py-1 px-3 bg-muted/40">
                Duty Finished
              </Badge>
            )}
          </div>
        </div>

        {clockFeedback && (
          <div className={`mt-3 p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${
            clockFeedback.includes("success")
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-destructive/10 text-destructive border border-destructive/20"
          }`}>
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{clockFeedback}</span>
          </div>
        )}
      </Card>

      {/* 4 Standardized Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Scheduled Lectures"
          value={routines.length > 0 ? `${routines.length} Periods` : "2 Periods"}
          description="Assigned lecture slots"
          icon={UimClock}
        />
        <MetricCard
          title="Active Homework"
          value={homeworkList.length.toString()}
          description="Curriculum tasks assigned"
          icon={FileCheck2}
        />
        <MetricCard
          title="Leave Requests"
          value={leaves.length.toString()}
          description="Filed academic leaves"
          icon={UimCalender}
        />
        <MetricCard
          title="Last Payslip"
          value={currencyFormatter(latestPayslip ? latestPayslip.netSalary : 48000)}
          description={latestPayslip?.status === "PAID" ? "Disbursed via EFT" : "Pending Processing"}
          icon={Coins}
        />
      </div>

      {/* Main Grid: Today's Routine + Quick Homework & Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Teaching Timetable */}
        <Card className="lg:col-span-2 rounded-xl border border-border bg-card text-card-foreground shadow-xs">
          <CardHeader className="p-5 pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Today&apos;s Lecture Routine</CardTitle>
                <CardDescription className="text-xs">
                  Assigned periods, classrooms, and subject allocations
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-xs">
                {routines.length} Periods
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-0 space-y-3">
            {routines.length === 0 ? (
              <div className="divide-y divide-border border border-border rounded-lg overflow-hidden text-xs">
                <div className="flex items-center justify-between p-3.5 bg-muted/20">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-primary">09:00 - 09:45 AM</span>
                    <div>
                      <p className="font-semibold text-foreground">General Mathematics</p>
                      <p className="text-muted-foreground text-[11px]">Class 10 &bull; Section A &bull; Room 201</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px]">Lecture Completed</Badge>
                </div>
                <div className="flex items-center justify-between p-3.5 bg-card">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold text-foreground">11:00 - 11:45 AM</span>
                    <div>
                      <p className="font-semibold text-foreground">Advanced Physics</p>
                      <p className="text-muted-foreground text-[11px]">Class 9 &bull; Section A &bull; Science Lab 2</p>
                    </div>
                  </div>
                  <Badge variant="success" className="text-[10px]">Next Period</Badge>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-border border border-border rounded-lg overflow-hidden text-xs">
                {routines.map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between p-3.5 bg-card hover:bg-muted/30">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-primary">
                        {r.timeSlot?.startTime} - {r.timeSlot?.endTime}
                      </span>
                      <div>
                        <p className="font-semibold text-foreground">{r.subject?.name}</p>
                        <p className="text-muted-foreground text-[11px]">
                          {r.section?.gradeLevel?.name} &bull; Sec {r.section?.name} &bull; {r.classroom || "Room 201"}
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px]">{r.dayOfWeek}</Badge>
                  </div>
                ))}
              </div>
            )}

            {/* Latest Payslip Summary Preview */}
            <div className="p-3.5 rounded-lg border border-border bg-muted/20 flex items-center justify-between text-xs mt-3">
              <div className="flex items-center gap-2">
                <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <span className="font-semibold text-foreground">Faculty Compensation Slip</span>
                  <p className="text-[11px] text-muted-foreground">
                    Net: {currencyFormatter(latestPayslip ? latestPayslip.netSalary : 48000)} &bull; {latestPayslip?.status || "PAID"}
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary">
                Verified
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Quick Assign Homework Form */}
        <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-primary" />
              Quick Homework Broadcast
            </CardTitle>
            <CardDescription className="text-xs">
              Assign problems directly to student and parent portals
            </CardDescription>
          </CardHeader>
          <form onSubmit={handlePostHomework}>
            <CardContent className="p-5 pt-0 space-y-3">
              {hwFeedback && (
                <div className="p-2.5 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  {hwFeedback}
                </div>
              )}
              <div className="space-y-1">
                <Label>Homework Title *</Label>
                <Input
                  placeholder="e.g. Chapter 6: Trigonometric Identities"
                  value={hwTitle}
                  onChange={(e) => setHwTitle(e.target.value)}
                  className="h-9 rounded-lg text-xs"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Submission Due Date</Label>
                <DatePicker
                  value={hwDue}
                  onChange={setHwDue}
                  placeholder="Select due date"
                />
              </div>
              <div className="space-y-1">
                <Label>Task Instructions</Label>
                <Textarea
                  rows={2}
                  placeholder="Specific problem numbers or guidelines..."
                  value={hwDesc}
                  onChange={(e) => setHwDesc(e.target.value)}
                />
              </div>
            </CardContent>
            <CardFooter className="p-5 pt-0">
              <Button
                type="submit"
                disabled={isPostingHw || !hwTitle}
                className="w-full h-9 rounded-lg text-xs font-medium gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <Send className="h-3.5 w-3.5" />
                {isPostingHw ? "Broadcasting..." : "Publish to Class"}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>

      {/* Apply Leave Modal */}
      <FormDialog
        open={showLeaveModal}
        onOpenChange={setShowLeaveModal}
        title="Apply for Official Absence"
        description="Your leave request will be forwarded to the Principal for approval."
        icon={UimCalender}
        maxWidth="md"
      >
        <form onSubmit={handleQuickApplyLeave} className="space-y-4">
          {leaveFeedback && (
            <div className="p-3 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              {leaveFeedback}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start Date *</Label>
              <DatePicker
                value={leaveStart}
                onChange={(val) => {
                  setLeaveStart(val);
                  if (leaveEnd && val > leaveEnd) setLeaveEnd(val);
                }}
                placeholder="Select start date"
              />
            </div>
            <div className="space-y-1.5">
              <Label>End Date *</Label>
              <DatePicker
                value={leaveEnd}
                minDate={leaveStart || undefined}
                onChange={setLeaveEnd}
                placeholder="Select end date"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Reason for Absence *</Label>
            <Textarea
              rows={3}
              placeholder="Provide reason for absence..."
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              required
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowLeaveModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isApplyingLeave}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isApplyingLeave ? "Submitting..." : "Submit Leave"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
