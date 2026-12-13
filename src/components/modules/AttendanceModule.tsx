"use client";

import { useState, useEffect } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetAttendanceQuery,
  useSubmitAttendanceMutation,
  useUpdateAttendanceMutation,
  useDeleteAttendanceMutation,
  useGetClassesQuery,
  useGetStudentsQuery,
  useGetStaffQuery,
} from "@/redux/api/baseApi";
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Save,
  CheckCheck,
  UserCheck,
  GraduationCap,
  Briefcase,
  BarChart3,
  Search,
  Bell,
  Sparkles,
  Filter,
  History,
  Plus,
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";
import { CreateClassModal } from "@/components/modules/CreateClassModal";

type TabType = "STUDENTS" | "STAFF" | "HISTORY" | "ANALYTICS";
type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "EXCUSED";

export default function AttendanceModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const canActivityModify = canModify || activeRole === "TEACHER";
  const canDelete = canModify;

  const todayStr = new Date().toISOString().split("T")[0];
  const [activeTab, setActiveTab] = useState<TabType>("STUDENTS");
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [staffSearchQuery, setStaffSearchQuery] = useState("");

  // Student Attendance State
  const [studentSheet, setStudentSheet] = useState<Record<string, AttendanceStatus>>({});
  // Staff Attendance State
  const [staffSheet, setStaffSheet] = useState<
    Record<string, { status: AttendanceStatus; checkIn?: string; checkOut?: string; remarks?: string }>
  >({});

  const [feedback, setFeedback] = useState("");

  // Edit / Delete Dialog State
  const [editingRecord, setEditingRecord] = useState<any | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("PRESENT");
  const [editRemarks, setEditRemarks] = useState("");
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [deletingRecord, setDeletingRecord] = useState<any | null>(null);

  // History Tab Filter States
  const [historyTarget, setHistoryTarget] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [historyDate, setHistoryDate] = useState("");

  // Queries
  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });

  const { data: staffResponse } = useGetStaffQuery({
    tenantId: activeTenantId,
  });

  const { data: studentAttendanceResponse, refetch: refetchStudentAtt } = useGetAttendanceQuery({
    tenantId: activeTenantId,
    sectionId: selectedSectionId || undefined,
    date: selectedDate,
    target: "STUDENT",
  });

  const { data: staffAttendanceResponse, refetch: refetchStaffAtt } = useGetAttendanceQuery({
    tenantId: activeTenantId,
    date: selectedDate,
    target: "STAFF",
  });

  // Query for general history logs
  const { data: historyAttendanceResponse, refetch: refetchHistoryAtt } = useGetAttendanceQuery({
    tenantId: activeTenantId,
    target: historyTarget,
    date: historyDate || undefined,
  });

  const [submitAttendance, { isLoading: isSubmitting }] = useSubmitAttendanceMutation();
  const [updateAttendance, { isLoading: isUpdating }] = useUpdateAttendanceMutation();
  const [deleteAttendance, { isLoading: isDeleting }] = useDeleteAttendanceMutation();

  const classes = classesResponse?.data || [];
  const students = studentsResponse?.data || [];
  const staffList = staffResponse?.data || [];
  const studentLogs = studentAttendanceResponse?.data || [];
  const staffLogs = staffAttendanceResponse?.data || [];

  // Flatten all sections
  const allSections = classes.flatMap((cls: any) =>
    (cls.sections || []).map((sec: any) => ({
      ...sec,
      className: cls.name,
    }))
  );

  // Set default section when available
  useEffect(() => {
    if (!selectedSectionId && allSections.length > 0) {
      setSelectedSectionId(allSections[0].id);
    }
  }, [allSections, selectedSectionId]);

  // Filter students belonging strictly to the chosen class & section
  const sectionStudents =
    allSections.length > 0 && selectedSectionId
      ? students.filter((st: any) => st.sectionId === selectedSectionId)
      : [];

  const canMarkAttendance =
    allSections.length > 0 && Boolean(selectedSectionId) && sectionStudents.length > 0;

  // Initialize student attendance sheet
  useEffect(() => {
    const initial: Record<string, AttendanceStatus> = {};
    sectionStudents.forEach((st: any) => {
      const existing = studentLogs.find((l: any) => l.studentId === st.id);
      initial[st.id] = (existing?.status as AttendanceStatus) || "PRESENT";
    });
    setStudentSheet(initial);
  }, [sectionStudents.length, studentLogs.length, selectedDate, selectedSectionId]);

  // Initialize staff attendance sheet
  useEffect(() => {
    const initial: Record<string, { status: AttendanceStatus; checkIn?: string; checkOut?: string; remarks?: string }> = {};
    staffList.forEach((member: any) => {
      const existing = staffLogs.find((l: any) => l.staffId === member.id);
      initial[member.id] = {
        status: (existing?.status as AttendanceStatus) || "PRESENT",
        checkIn: existing?.checkIn ? new Date(existing.checkIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "08:30 AM",
        checkOut: existing?.checkOut ? new Date(existing.checkOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "04:30 PM",
        remarks: existing?.remarks || "",
      };
    });
    setStaffSheet(initial);
  }, [staffList.length, staffLogs.length, selectedDate]);

  // Handlers for Student Attendance
  const handleStudentStatusChange = (studentId: string, status: AttendanceStatus) => {
    setStudentSheet((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const markAllStudentsPresent = () => {
    const updated: Record<string, AttendanceStatus> = {};
    sectionStudents.forEach((st: any) => {
      updated[st.id] = "PRESENT";
    });
    setStudentSheet(updated);
  };

  const handleSaveStudentAttendance = async () => {
    if (!selectedSectionId) {
      setFeedback("Please select a valid class section.");
      return;
    }

    const records = Object.entries(studentSheet).map(([studentId, status]) => ({
      studentId,
      status,
    }));

    if (records.length === 0) {
      setFeedback("No students to record attendance for.");
      return;
    }

    try {
      const res = await submitAttendance({
        date: selectedDate,
        sectionId: selectedSectionId,
        tenantId: activeTenantId || "ideal-school",
        records,
      }).unwrap();

      if (res?.success) {
        setFeedback("Student roll call successfully saved and synchronized with database!");
        refetchStudentAtt();
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to submit student attendance.");
    }
  };

  // Handlers for Staff Attendance
  const handleStaffStatusChange = (staffId: string, status: AttendanceStatus) => {
    setStaffSheet((prev) => ({
      ...prev,
      [staffId]: {
        ...(prev[staffId] || { checkIn: "08:30 AM", checkOut: "04:30 PM", remarks: "" }),
        status,
      },
    }));
  };

  const markAllStaffPresent = () => {
    const updated: typeof staffSheet = {};
    staffList.forEach((member: any) => {
      updated[member.id] = {
        status: "PRESENT",
        checkIn: "08:30 AM",
        checkOut: "04:30 PM",
        remarks: "",
      };
    });
    setStaffSheet(updated);
  };

  const handleSaveStaffAttendance = async () => {
    const records = Object.entries(staffSheet).map(([staffId, data]) => ({
      staffId,
      status: data.status,
      remarks: data.remarks,
    }));

    if (records.length === 0) {
      setFeedback("No faculty members found to record attendance.");
      return;
    }

    try {
      const res = await submitAttendance({
        type: "STAFF",
        date: selectedDate,
        tenantId: activeTenantId || "ideal-school",
        records,
      }).unwrap();

      if (res?.success) {
        setFeedback("Faculty & Staff daily attendance roster successfully saved!");
        refetchStaffAtt();
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to save staff attendance.");
    }
  };

  // Open Edit Dialog for individual record
  const handleOpenEdit = (record: any, type: "STUDENT" | "STAFF") => {
    setEditingRecord({ ...record, _type: type });
    setEditStatus((record.status as AttendanceStatus) || "PRESENT");
    setEditRemarks(record.remarks || "");
    if (type === "STAFF") {
      setEditCheckIn(record.checkIn ? new Date(record.checkIn).toISOString().slice(11, 16) : "08:30");
      setEditCheckOut(record.checkOut ? new Date(record.checkOut).toISOString().slice(11, 16) : "16:30");
    }
  };

  // Submit Edit Attendance Record
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;

    try {
      const payload: any = {
        id: editingRecord.id,
        type: editingRecord._type,
        status: editStatus,
        remarks: editRemarks,
      };

      if (editingRecord._type === "STAFF" && editCheckIn) {
        const baseDate = editingRecord.date ? new Date(editingRecord.date) : new Date();
        const [inH, inM] = editCheckIn.split(":");
        const checkInDate = new Date(baseDate);
        checkInDate.setHours(parseInt(inH, 10), parseInt(inM, 10));
        payload.checkIn = checkInDate.toISOString();

        if (editCheckOut) {
          const [outH, outM] = editCheckOut.split(":");
          const checkOutDate = new Date(baseDate);
          checkOutDate.setHours(parseInt(outH, 10), parseInt(outM, 10));
          payload.checkOut = checkOutDate.toISOString();
        }
      }

      const res = await updateAttendance(payload).unwrap();
      if (res.success) {
        setFeedback("Attendance record updated successfully!");
        setEditingRecord(null);
        refetchStudentAtt();
        refetchStaffAtt();
        refetchHistoryAtt();
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to update attendance record.");
    }
  };

  // Confirm and Execute Delete
  const handleDeleteRecord = async () => {
    if (!deletingRecord) return;

    try {
      const res = await deleteAttendance({
        id: deletingRecord.id,
        type: deletingRecord._type,
      }).unwrap();

      if (res.success) {
        setFeedback("Attendance entry deleted successfully!");
        setDeletingRecord(null);
        refetchStudentAtt();
        refetchStaffAtt();
        refetchHistoryAtt();
        setTimeout(() => setFeedback(""), 3500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to delete attendance record.");
    }
  };

  // Statistics
  const studentPresentCount = Object.values(studentSheet).filter((s) => s === "PRESENT").length;
  const studentAbsentCount = Object.values(studentSheet).filter((s) => s === "ABSENT").length;
  const studentLateCount = Object.values(studentSheet).filter((s) => s === "LATE").length;
  const studentTotal = sectionStudents.length;
  const studentRate = studentTotal > 0 ? Math.round((studentPresentCount / studentTotal) * 100) : 100;

  const staffPresentCount = Object.values(staffSheet).filter((s) => s.status === "PRESENT").length;
  const staffAbsentCount = Object.values(staffSheet).filter((s) => s.status === "ABSENT").length;
  const staffLateCount = Object.values(staffSheet).filter((s) => s.status === "LATE").length;
  const staffTotal = staffList.length;
  const staffRate = staffTotal > 0 ? Math.round((staffPresentCount / staffTotal) * 100) : 100;

  // Filter staff by search query
  const filteredStaffList = staffList.filter((m: any) => {
    const name = m.user?.name?.toLowerCase() || "";
    const email = m.user?.email?.toLowerCase() || "";
    const dept = m.department?.name?.toLowerCase() || "";
    const query = staffSearchQuery.toLowerCase();
    return name.includes(query) || email.includes(query) || dept.includes(query);
  });

  const getTabBadgeClass = (isActive: boolean) =>
    `ml-1 text-[10px] px-1.5 py-0 ${
      isActive
        ? "bg-primary-foreground/20 hover:bg-primary-foreground/25 border-primary-foreground/35 text-primary-foreground"
        : ""
    }`;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Institutional Attendance Portal"
        badgeSubtext={activeTenantName}
        title="Attendance & Daily Roll Call Management"
        description={`Manage classroom roll calls, faculty morning clock-ins, biometric synchronization, and monthly absentee analytics.`}
        actions={
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs py-1">
              Date: {selectedDate}
            </Badge>
          </div>
        }
      />

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <Button
          variant={activeTab === "STUDENTS" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("STUDENTS")}
          className="gap-2 text-xs font-semibold h-9 rounded-lg"
        >
          <GraduationCap className="h-4 w-4" />
          Student Roll Call
          <Badge
            variant={activeTab === "STUDENTS" ? "ghost" : "outline"}
            className={getTabBadgeClass(activeTab === "STUDENTS")}
          >
            {studentTotal}
          </Badge>
        </Button>

        {canModify && (
          <Button
            variant={activeTab === "STAFF" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("STAFF")}
            className="gap-2 text-xs font-semibold h-9 rounded-lg"
          >
            <Briefcase className="h-4 w-4" />
            Teacher & Staff Attendance
            <Badge
              variant={activeTab === "STAFF" ? "ghost" : "outline"}
              className={getTabBadgeClass(activeTab === "STAFF")}
            >
              {staffTotal}
            </Badge>
          </Button>
        )}

        {canActivityModify && (
          <Button
            variant={activeTab === "HISTORY" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("HISTORY")}
            className="gap-2 text-xs font-semibold h-9 rounded-lg"
          >
            <History className="h-4 w-4" />
            {canDelete ? "Attendance Logs (Edit / Delete)" : "Attendance Logs (Edit)"}
            <Badge
              variant={activeTab === "HISTORY" ? "ghost" : "outline"}
              className={getTabBadgeClass(activeTab === "HISTORY")}
            >
              {canDelete ? "Admin CRUD" : "Edit Only"}
            </Badge>
          </Button>
        )}

        <Button
          variant={activeTab === "ANALYTICS" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("ANALYTICS")}
          className="gap-2 text-xs font-semibold h-9 rounded-lg"
        >
          <BarChart3 className="h-4 w-4" />
          Monthly Attendance Analytics & Alerts
        </Button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 animate-in fade-in-50 ${
            feedback.includes("success") || feedback.includes("saved") || feedback.includes("synchronized")
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
              : "bg-destructive/10 text-destructive border border-destructive/20"
          }`}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* TAB 1: STUDENT ATTENDANCE */}
      {activeTab === "STUDENTS" && (
        <div className="space-y-6">
          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Attendance Standing"
              value={`${studentRate}%`}
              description="Classroom presence ratio"
              icon={CalendarCheck}
            />
            <MetricCard
              title="Present in Class"
              value={studentPresentCount.toString()}
              description="Students present today"
              icon={CheckCircle2}
            />
            <MetricCard
              title="Absent Today"
              value={studentAbsentCount.toString()}
              description="Requires guardian SMS alert"
              icon={XCircle}
            />
            <MetricCard
              title="Late Arrivals"
              value={studentLateCount.toString()}
              description="Marked tardy at morning bell"
              icon={Clock}
            />
          </div>

          {/* Controls & Filter Bar */}
          <Card className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="space-y-1">
                  <Label>Select Date</Label>
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="h-9 rounded-lg text-xs"
                  />
                </div>

                <div className="space-y-1 min-w-[210px]">
                  <Label>Class &amp; Section</Label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <ShadcnSelect
                        value={selectedSectionId}
                        onValueChange={setSelectedSectionId}
                        disabled={allSections.length === 0}
                        placeholder={allSections.length === 0 ? "No Class / Section Available" : "Select class section"}
                        options={allSections.map((sec: any) => {
                          const secDisplay = sec.name?.toLowerCase().startsWith("section")
                            ? sec.name
                            : `Section ${sec.name}`;
                          return {
                            value: sec.id,
                            label: `${sec.className} — ${secDisplay}`,
                          };
                        })}
                      />
                    </div>
                    {canModify && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowCreateClass(true)}
                        title="Create new class"
                        className="h-9 px-2.5 rounded-lg text-xs font-medium shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Class
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {canModify && (
                <CreateClassModal open={showCreateClass} onOpenChange={setShowCreateClass} />
              )}

              {canActivityModify ? (
                <div className="flex items-center gap-2 self-end md:self-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={markAllStudentsPresent}
                    disabled={!canMarkAttendance}
                    title={!canMarkAttendance ? "Select a class with enrolled students to mark attendance" : "Mark all students present"}
                    className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckCheck className="h-3.5 w-3.5 mr-1.5 text-emerald-600 dark:text-emerald-400" />
                    Mark All Present
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSaveStudentAttendance}
                    disabled={isSubmitting || !canMarkAttendance}
                    title={!canMarkAttendance ? "Select a class with enrolled students to save roll call" : "Save attendance roll call"}
                    className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Save className="h-3.5 w-3.5 mr-1.5" />
                    {isSubmitting ? "Saving..." : "Save Roll Call"}
                  </Button>
                </div>
              ) : (
                <Badge variant="outline" className="text-xs py-1 px-3 self-end md:self-center">
                  Read-Only Roll Call
                </Badge>
              )}
            </div>
          </Card>

          {/* Student Roster Table */}
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  Section Roster & Roll Call Sheet
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Record daily attendance for {selectedDate}. Toggle buttons update student status instantly.
                </CardDescription>
              </div>
              <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px] font-mono">
                {sectionStudents.length} Students
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-muted-foreground w-16">Roll</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">Student Name</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">Admission ID</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">Current Status</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-right">Toggle Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sectionStudents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                          No students enrolled in this section.
                        </TableCell>
                      </TableRow>
                    ) : (
                      sectionStudents.map((st: any) => {
                        const status = studentSheet[st.id] || "PRESENT";
                        const existingLog = studentLogs.find((l: any) => l.studentId === st.id);
                        return (
                          <TableRow key={st.id} className="border-b border-border/50 hover:bg-muted/30">
                            <TableCell className="font-mono text-xs font-bold text-foreground">
                              #{st.rollNumber}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium text-xs text-foreground">
                                {st.user?.name || "Student"}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {st.user?.email}
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {st.admissionNumber}
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  status === "PRESENT"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                    : status === "ABSENT"
                                    ? "bg-destructive/15 text-destructive border border-destructive/30"
                                    : status === "LATE"
                                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                    : "bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30"
                                }`}
                              >
                                {status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              {canActivityModify ? (
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "PRESENT" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "PRESENT")}
                                    className={`h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer ${
                                      status === "PRESENT" ? "bg-emerald-600 text-white" : ""
                                    }`}
                                  >
                                    Present
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "ABSENT" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "ABSENT")}
                                    className={`h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer ${
                                      status === "ABSENT" ? "bg-destructive text-destructive-foreground" : ""
                                    }`}
                                  >
                                    Absent
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "LATE" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "LATE")}
                                    className={`h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer ${
                                      status === "LATE" ? "bg-amber-600 text-white" : ""
                                    }`}
                                  >
                                    Late
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "EXCUSED" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "EXCUSED")}
                                    className={`h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer ${
                                      status === "EXCUSED" ? "bg-blue-600 text-white" : ""
                                    }`}
                                  >
                                    Excused
                                  </Button>
                                  {existingLog && (
                                    <>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleOpenEdit(existingLog, "STUDENT")}
                                        className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
                                        title="Edit Student Attendance"
                                      >
                                        <WithiconsEditDuo className="h-3.5 w-3.5" />
                                      </Button>
                                      {canDelete && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => setDeletingRecord({ ...existingLog, _type: "STUDENT", label: `${st.user?.name || "Student"} (${selectedDate})` })}
                                          className="h-7 w-7 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                          title="Delete Attendance Record"
                                        >
                                          <IcTwotoneDelete className="h-3.5 w-3.5" />
                                        </Button>
                                      )}
                                    </>
                                  )}
                                </div>
                              ) : (
                                <Badge variant="outline" className="text-[10px] font-mono text-muted-foreground">
                                  View Only
                                </Badge>
                              )}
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
        </div>
      )}

      {/* TAB 2: TEACHER & STAFF ATTENDANCE */}
      {activeTab === "STAFF" && (
        <div className="space-y-6">
          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Faculty Attendance"
              value={`${staffRate}%`}
              description="Present faculty percentage"
              icon={UserCheck}
            />
            <MetricCard
              title="Present Teachers"
              value={staffPresentCount.toString()}
              description="On-campus active duty"
              icon={CheckCircle2}
            />
            <MetricCard
              title="Staff Absent"
              value={staffAbsentCount.toString()}
              description="Unscheduled absence"
              icon={XCircle}
            />
            <MetricCard
              title="Late Clock-ins"
              value={staffLateCount.toString()}
              description="Arrived past 08:30 AM"
              icon={Clock}
            />
          </div>

          {/* Controls & Search */}
          <Card className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="space-y-1">
                  <Label>Select Date</Label>
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="h-9 rounded-lg text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label>Search Faculty</Label>
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Search by name or department..."
                      value={staffSearchQuery}
                      onChange={(e) => setStaffSearchQuery(e.target.value)}
                      className="h-9 rounded-lg text-xs pl-8 w-60"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={markAllStaffPresent}
                  disabled={filteredStaffList.length === 0}
                  className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCheck className="h-3.5 w-3.5 mr-1.5 text-emerald-600 dark:text-emerald-400" />
                  Quick All Staff Present
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveStaffAttendance}
                  disabled={isSubmitting || staffList.length === 0}
                  className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  {isSubmitting ? "Saving..." : "Save Faculty Attendance"}
                </Button>
              </div>
            </div>
          </Card>

          {/* Staff Roster Table */}
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold text-foreground">
                  Faculty & Staff Daily Attendance Roster
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Daily clock-in times, departure stamps, and attendance status logs for {selectedDate}.
                </CardDescription>
              </div>
              <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px] font-mono">
                {filteredStaffList.length} Faculty Members
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-muted-foreground w-28">Emp ID</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">Faculty Member</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">Department & Designation</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">Check-in / Check-out</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">Status</TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStaffList.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                          No faculty members found matching your search.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredStaffList.map((m: any) => {
                        const att = staffSheet[m.id] || {
                          status: "PRESENT",
                          checkIn: "08:30 AM",
                          checkOut: "04:30 PM",
                          remarks: "",
                        };
                        const existingStaffLog = staffLogs.find((l: any) => l.staffId === m.id);
                        return (
                          <TableRow key={m.id} className="border-b border-border/50 hover:bg-muted/30">
                            <TableCell className="font-mono text-xs font-bold text-foreground">
                              {m.employeeId}
                            </TableCell>
                            <TableCell>
                              <div className="font-medium text-xs text-foreground">
                                {m.user?.name || "Teacher"}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {m.user?.email}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="text-xs font-medium text-foreground">
                                {m.department?.name || "Academics"}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {m.designation || "Faculty Member"}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  In: {att.checkIn || "08:30 AM"}
                                </span>
                                <span>&bull;</span>
                                <span className="text-foreground">
                                  Out: {att.checkOut || "04:30 PM"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  att.status === "PRESENT"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                    : att.status === "ABSENT"
                                    ? "bg-destructive/15 text-destructive border border-destructive/30"
                                    : att.status === "LATE"
                                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                    : "bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30"
                                }`}
                              >
                                {att.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={att.status === "PRESENT" ? "default" : "outline"}
                                  onClick={() => handleStaffStatusChange(m.id, "PRESENT")}
                                  className={`h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer ${
                                    att.status === "PRESENT" ? "bg-emerald-600 text-white" : ""
                                  }`}
                                >
                                  Present
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={att.status === "LATE" ? "default" : "outline"}
                                  onClick={() => handleStaffStatusChange(m.id, "LATE")}
                                  className={`h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer ${
                                    att.status === "LATE" ? "bg-amber-600 text-white" : ""
                                  }`}
                                >
                                  Late
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={att.status === "ABSENT" ? "default" : "outline"}
                                  onClick={() => handleStaffStatusChange(m.id, "ABSENT")}
                                  className={`h-7 px-2 text-[11px] rounded-md font-medium cursor-pointer ${
                                    att.status === "ABSENT" ? "bg-destructive text-destructive-foreground" : ""
                                  }`}
                                >
                                  Absent
                                </Button>
                                {existingStaffLog && (
                                  <>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleOpenEdit(existingStaffLog, "STAFF")}
                                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
                                      title="Edit Faculty Attendance"
                                    >
                                      <WithiconsEditDuo className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setDeletingRecord({ ...existingStaffLog, _type: "STAFF", label: `${m.user?.name || "Faculty"} (${selectedDate})` })}
                                      className="h-7 w-7 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                      title="Delete Attendance Record"
                                    >
                                      <IcTwotoneDelete className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                )}
                              </div>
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
        </div>
      )}

      {/* TAB 3: ATTENDANCE HISTORY & ADMIN EDIT / DELETE */}
      {activeTab === "HISTORY" && (
        <div className="space-y-6">
          <Card className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="space-y-1 min-w-[210px]">
                  <Label>Roster Target</Label>
                  <ShadcnSelect
                    value={historyTarget}
                    onValueChange={(val) => setHistoryTarget(val as "STUDENT" | "STAFF")}
                    options={[
                      { value: "STUDENT", label: "Students Attendance" },
                      { value: "STAFF", label: "Teachers & Staff Attendance" },
                    ]}
                  />
                </div>

                <div className="space-y-1">
                  <Label>Filter By Date (Optional)</Label>
                  <Input
                    type="date"
                    value={historyDate}
                    onChange={(e) => setHistoryDate(e.target.value)}
                    className="h-9 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setHistoryDate("");
                    refetchHistoryAtt();
                  }}
                  className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
                >
                  <Filter className="h-3.5 w-3.5 mr-1.5" />
                  Reset Filter
                </Button>
              </div>
            </div>
          </Card>

          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                  <History className="h-4 w-4 text-primary" />
                  Recorded Attendance History Logs
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  As an administrator, you can modify attendance status, clock timestamps, or delete incorrect logs.
                </CardDescription>
              </div>
              <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px] font-mono">
                {(historyAttendanceResponse?.data || []).length} Records Found
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground">Date</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {historyTarget === "STUDENT" ? "Student" : "Staff Member"}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {historyTarget === "STUDENT" ? "Class & Roll" : "Department"}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Status</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Remarks / Timing</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(historyAttendanceResponse?.data || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
                        No recorded attendance logs found for this filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    (historyAttendanceResponse?.data || []).map((row: any) => {
                      const dateDisplay = row.date ? new Date(row.date).toLocaleDateString() : "-";
                      const name = historyTarget === "STUDENT" ? row.student?.user?.name || "Student" : row.staff?.user?.name || "Teacher";
                      const email = historyTarget === "STUDENT" ? row.student?.user?.email : row.staff?.user?.email;
                      const subtext = historyTarget === "STUDENT" ? `Roll #${row.student?.rollNumber || "-"} · Adm: ${row.student?.admissionNumber || "-"}` : `${row.staff?.department?.name || "Academics"} · ${row.staff?.employeeId || "-"}`;
                      
                      return (
                        <TableRow key={row.id} className="border-b border-border/50 hover:bg-muted/30">
                          <TableCell className="font-mono text-xs text-foreground font-medium">
                            {dateDisplay}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-xs text-foreground">{name}</div>
                            <div className="text-[10px] text-muted-foreground">{email}</div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {subtext}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                row.status === "PRESENT"
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                  : row.status === "ABSENT"
                                  ? "bg-destructive/15 text-destructive border border-destructive/30"
                                  : row.status === "LATE"
                                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                                  : "bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30"
                              }`}
                            >
                              {row.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">
                            {historyTarget === "STAFF" && row.checkIn ? (
                              <span>In: {new Date(row.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            ) : (
                              row.remarks || "—"
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenEdit(row, historyTarget)}
                                className="h-7 px-2.5 text-[11px] rounded-md flex items-center gap-1 cursor-pointer"
                              >
                                <WithiconsEditDuo className="h-3 w-3" />
                                Edit
                              </Button>
                              {canDelete && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setDeletingRecord({ ...row, _type: historyTarget, label: `${name} (${dateDisplay})` })}
                                  className="h-7 px-2 text-[11px] rounded-md border-destructive/30 text-destructive hover:bg-destructive/10 cursor-pointer"
                                >
                                  <IcTwotoneDelete className="h-3 w-3" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: MONTHLY ATTENDANCE ANALYTICS & ALERTS */}
      {activeTab === "ANALYTICS" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Student Attendance Rate Summary */}
            <Card className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-foreground">Student Overall Rate</h4>
                  <p className="text-xs text-muted-foreground">Aggregate term compliance</p>
                </div>
                <Badge variant="outline" className="text-xs font-mono">
                  {studentRate}%
                </Badge>
              </div>

              <div className="space-y-2">
                <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${studentRate}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Target: 85% Minimum</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {studentRate >= 85 ? "Compliant" : "Needs Review"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                <div className="p-2 rounded-lg bg-emerald-500/10">
                  <span className="text-[10px] text-muted-foreground block">Present</span>
                  <span className="font-bold text-xs text-emerald-600 dark:text-emerald-400">{studentPresentCount}</span>
                </div>
                <div className="p-2 rounded-lg bg-destructive/10">
                  <span className="text-[10px] text-muted-foreground block">Absent</span>
                  <span className="font-bold text-xs text-destructive">{studentAbsentCount}</span>
                </div>
                <div className="p-2 rounded-lg bg-amber-500/10">
                  <span className="text-[10px] text-muted-foreground block">Late</span>
                  <span className="font-bold text-xs text-amber-600 dark:text-amber-400">{studentLateCount}</span>
                </div>
              </div>
            </Card>

            {/* Staff Attendance Summary */}
            <Card className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-foreground">Faculty Punctuality</h4>
                  <p className="text-xs text-muted-foreground">Daily duty adherence</p>
                </div>
                <Badge variant="outline" className="text-xs font-mono">
                  {staffRate}%
                </Badge>
              </div>

              <div className="space-y-2">
                <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full transition-all"
                    style={{ width: `${staffRate}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Official Hours: 08:30 - 16:30</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">Punctual</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                <div className="p-2 rounded-lg bg-emerald-500/10">
                  <span className="text-[10px] text-muted-foreground block">On Duty</span>
                  <span className="font-bold text-xs text-emerald-600 dark:text-emerald-400">{staffPresentCount}</span>
                </div>
                <div className="p-2 rounded-lg bg-destructive/10">
                  <span className="text-[10px] text-muted-foreground block">Leave/Off</span>
                  <span className="font-bold text-xs text-destructive">{staffAbsentCount}</span>
                </div>
                <div className="p-2 rounded-lg bg-amber-500/10">
                  <span className="text-[10px] text-muted-foreground block">Delayed</span>
                  <span className="font-bold text-xs text-amber-600 dark:text-amber-400">{staffLateCount}</span>
                </div>
              </div>
            </Card>

            {/* Attendance Automation Status */}
            <Card className="rounded-xl border border-border bg-card p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <h4 className="text-sm font-semibold text-foreground">Smart SMS Automation</h4>
              </div>
              <p className="text-xs text-muted-foreground">
                Guardian alerts are dispatched automatically via SMS gateway when student is marked unexcused absent.
              </p>
              <div className="space-y-2 pt-1 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-border">
                  <span className="text-muted-foreground">SMS Gateway Status</span>
                  <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                    Active & Connected
                  </Badge>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-muted-foreground">Absence Notification Threshold</span>
                  <span className="font-mono text-foreground font-semibold">10:00 AM Daily</span>
                </div>
              </div>
            </Card>
          </div>

          {/* At-Risk Absentee Watchlist */}
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                  <Bell className="h-4 w-4 text-destructive" />
                  At-Risk Student Attendance Watchlist (&lt; 85% Standing)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Students below required institutional attendance threshold facing potential exam disqualification.
                </CardDescription>
              </div>
              <Badge variant="destructive" className="rounded-md px-2 py-0.5 text-[11px]">
                High Priority
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground">Student Name</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Class & Roll</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Attendance %</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Total Absences</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground text-right">Intervention</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="border-b border-border/50 hover:bg-muted/30">
                    <TableCell>
                      <div className="font-medium text-xs text-foreground">Tamim Iqbal</div>
                      <div className="text-[10px] text-muted-foreground">Guardian: Farhad Iqbal (01711223344)</div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      Class 10 &bull; Sec A &bull; Roll #07
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-destructive font-mono">72.4%</span>
                        <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-destructive rounded-full w-[72%]" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-destructive font-semibold">
                      8 Days
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => alert("Notification sent to Guardian: Farhad Iqbal (01711223344)")}
                        className="h-7 px-2.5 text-[11px] rounded-md border-destructive/30 text-destructive hover:bg-destructive/10 cursor-pointer"
                      >
                        Notify Guardian
                      </Button>
                    </TableCell>
                  </TableRow>
                  <TableRow className="border-b border-border/50 hover:bg-muted/30">
                    <TableCell>
                      <div className="font-medium text-xs text-foreground">Sadia Sultana</div>
                      <div className="text-[10px] text-muted-foreground">Guardian: Sultana Razia (01822334455)</div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">
                      Class 9 &bull; Sec B &bull; Roll #14
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-amber-600 dark:text-amber-400 font-mono">79.1%</span>
                        <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-amber-500 rounded-full w-[79%]" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-amber-600 dark:text-amber-400 font-semibold">
                      6 Days
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => alert("Notification sent to Guardian: Sultana Razia (01822334455)")}
                        className="h-7 px-2.5 text-[11px] rounded-md border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
                      >
                        Notify Guardian
                      </Button>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Admin Edit Attendance Dialog */}
      <FormDialog
        open={!!editingRecord}
        onOpenChange={(open) => !open && setEditingRecord(null)}
        title={`Edit ${editingRecord?._type === "STAFF" ? "Faculty" : "Student"} Attendance`}
        description="Modify attendance status or time logs. System automatically preserves institutional audit trail."
        icon={WithiconsEditDuo}
        badgeText="Admin Override"
        maxWidth="md"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Attendance Status</Label>
            <ShadcnSelect
              value={editStatus}
              onValueChange={(val) => setEditStatus(val as AttendanceStatus)}
              options={[
                { value: "PRESENT", label: "PRESENT (Attended)" },
                { value: "ABSENT", label: "ABSENT (Unexcused)" },
                { value: "LATE", label: "LATE (Delayed arrival)" },
                { value: "HALF_DAY", label: "HALF_DAY (Half-day session)" },
                { value: "EXCUSED", label: "EXCUSED (Medical / Approved Leave)" },
              ]}
            />
          </div>

          {editingRecord?._type === "STAFF" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Check-in Time</Label>
                <Input
                  type="time"
                  value={editCheckIn}
                  onChange={(e) => setEditCheckIn(e.target.value)}
                  className="h-9 rounded-lg text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Check-out Time</Label>
                <Input
                  type="time"
                  value={editCheckOut}
                  onChange={(e) => setEditCheckOut(e.target.value)}
                  className="h-9 rounded-lg text-xs"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Remarks / Admin Note</Label>
            <Input
              placeholder="e.g. Approved medical certificate submitted, or biometric sync correction."
              value={editRemarks}
              onChange={(e) => setEditRemarks(e.target.value)}
              className="h-9 rounded-lg text-xs"
            />
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingRecord(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isUpdating}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isUpdating ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Admin Delete Attendance Confirmation Dialog */}
      <FormDialog
        open={!!deletingRecord}
        onOpenChange={(open) => !open && setDeletingRecord(null)}
        title="Delete Attendance Entry"
        description="Are you sure you want to permanently remove this attendance record?"
        icon={IcTwotoneDelete}
        badgeText="Destructive Action"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            This will remove the entry for{" "}
            <span className="font-semibold text-foreground">{deletingRecord?.label}</span> from the
            institutional database. Roll counts and monthly percentages will recalculate automatically.
          </p>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingRecord(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDeleteRecord}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
