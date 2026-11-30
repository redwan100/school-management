"use client";

import { useState, useEffect } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetDashboardStatsQuery,
  useGetStudentsQuery,
  useCreateStudentMutation,
} from "@/redux/api/baseApi";
import {
  GraduationCap,
  Users,
  CheckCircle,
  Receipt,
  Plus,
  Search,
  Bell,
  Calendar,
  DollarSign,
  ArrowRight,
  Sparkles,
  BookOpen,
  CalendarDays,
  FileCheck2,
  Clock,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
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

interface SchoolAdminViewProps {
  onNavigate?: (tab: string) => void;
}

export default function SchoolAdminView({ onNavigate }: SchoolAdminViewProps) {
  const { activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);

  const { data: statsResponse } = useGetDashboardStatsQuery({
    tenantId: activeTenantId,
    role: "SCHOOL_ADMIN",
  });

  const [search, setSearch] = useState("");
  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
    search,
  });

  const [createStudent, { isLoading: isEnrolling }] = useCreateStudentMutation();

  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [admissionNo, setAdmissionNo] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [gender, setGender] = useState("MALE");
  const [formMsg, setFormMsg] = useState("");

  const stats = statsResponse?.stats || {
    totalStudents: 2,
    totalStaff: 2,
    totalClasses: 2,
    dailyAttendanceRate: 94.6,
    totalRevenue: 185000,
    collectedRevenue: 142000,
    pendingDues: 43000,
    notices: [],
  };

  const students = studentsResponse?.data || [];

  const currentYear = new Date().getFullYear();
  const nextAdmissionNo = `ADM-${currentYear}-${String(1001 + students.length).padStart(4, "0")}`;
  const nextRollNo = String(students.length + 1).padStart(2, "0");

  useEffect(() => {
    if (showEnrollModal) {
      if (!admissionNo) setAdmissionNo(nextAdmissionNo);
      if (!rollNo) setRollNo(nextRollNo);
    }
  }, [showEnrollModal, nextAdmissionNo, nextRollNo]);

  const handleEnrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName || !studentEmail) return;

    try {
      const res = await createStudent({
        name: studentName,
        email: studentEmail,
        admissionNumber: admissionNo || nextAdmissionNo,
        rollNumber: rollNo || nextRollNo,
        gender,
        tenantId: activeTenantId || "ideal-school",
        gradeLevelId: statsResponse?.tenant?.id ? undefined : "class-10-id",
      }).unwrap();

      if (res?.success) {
        setFormMsg(`Successfully enrolled ${studentName}!`);
        setStudentName("");
        setStudentEmail("");
        setAdmissionNo("");
        setRollNo("");
        setTimeout(() => {
          setShowEnrollModal(false);
          setFormMsg("");
        }, 1500);
      }
    } catch (err: any) {
      setFormMsg(err?.data?.message || "Failed to enroll student.");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Banner */}
      <DashboardBanner
        badgeText="School Administration Portal"
        badgeSubtext="Academic Year 2026-2027"
        title={activeTenantName}
        description="Comprehensive administration of campus admissions, faculty schedules, tuition invoicing, student attendance, and circulars."
        actions={
          <Button
            onClick={() => setShowEnrollModal(!showEnrollModal)}
            className="shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Enroll New Student
          </Button>
        }
      />

      {/* Enroll Student Form Dialog */}
      <FormDialog
        open={showEnrollModal}
        onOpenChange={setShowEnrollModal}
        title="Direct Student Admission"
        description="Creates student record, admission number, and links them to the active tenant database."
        icon={GraduationCap}
        badgeText="Enrollment Form"
        maxWidth="lg"
      >
        <form onSubmit={handleEnrollStudent} className="space-y-4">
          {formMsg && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              formMsg.includes("Success") || formMsg.includes("enrolled")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {formMsg.includes("Success") || formMsg.includes("enrolled") ? (
                <CheckCircle className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{formMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                placeholder="e.g. Tanvir Hasan"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email Address *</Label>
              <Input
                type="email"
                placeholder="student@school.edu"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Gender</Label>
              <ShadcnSelect
                value={gender}
                onValueChange={setGender}
                options={[
                  { value: "MALE", label: "Male" },
                  { value: "FEMALE", label: "Female" },
                  { value: "OTHER", label: "Other" },
                ]}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Target Academic Class</Label>
              <ShadcnSelect
                defaultValue="class-10"
                options={[
                  { value: "class-10", label: "Class 10 — Section A (Active Term)" },
                  { value: "class-9", label: "Class 9 — Section A" },
                ]}
              />
            </div>
          </div>

          {/* Auto-Generation Panel for Admission & Roll */}
          <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>Student Identification & Roll System</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setAdmissionNo(nextAdmissionNo);
                  setRollNo(nextRollNo);
                }}
                className="h-7 px-2.5 text-[11px] gap-1.5 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" />
                Auto-Generate ID
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-medium text-foreground">Admission No</Label>
                  <span className="text-[10px] text-muted-foreground font-mono">Suggested: {nextAdmissionNo}</span>
                </div>
                <Input
                  placeholder={nextAdmissionNo}
                  value={admissionNo}
                  onChange={(e) => setAdmissionNo(e.target.value)}
                  className="h-9 text-xs rounded-lg font-mono bg-card"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-medium text-foreground">Roll Number</Label>
                  <span className="text-[10px] text-muted-foreground font-mono">Suggested: {nextRollNo}</span>
                </div>
                <Input
                  placeholder={nextRollNo}
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  className="h-9 text-xs rounded-lg font-mono bg-card"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowEnrollModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isEnrolling}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isEnrolling ? "Saving to Database..." : "Complete Admission"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* 4 Standardized Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Enrolled Students"
          value={stats.totalStudents}
          subtitle="Across Class 9 & Class 10"
          icon={GraduationCap}
          trend="+8%"
          trendPositive={true}
        />
        <MetricCard
          title="Faculty & Staff"
          value={stats.totalStaff}
          subtitle="Active departments"
          icon={Users}
        />
        <MetricCard
          title="Daily Attendance Rate"
          value={`${stats.dailyAttendanceRate}%`}
          subtitle="Campus average today"
          icon={CheckCircle}
          trend="+2.1%"
          trendPositive={true}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBg="bg-emerald-500/10"
        />
        <MetricCard
          title="Fee Collections"
          value={`৳ ${Number(stats.collectedRevenue).toLocaleString()}`}
          subtitle={`Due: ৳ ${Number(stats.pendingDues).toLocaleString()}`}
          icon={Receipt}
          trend="+14%"
          trendPositive={true}
          iconColor="text-amber-600 dark:text-amber-400"
          iconBg="bg-amber-500/10"
        />
      </div>

      {/* Quick Operations Launchpad */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => onNavigate?.("attendance")}
          className="flex items-center gap-3 p-3.5 rounded-xl border border-border bg-card hover:bg-accent/50 hover:border-primary/40 transition-all text-left group cursor-pointer shadow-2xs"
        >
          <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
            <CheckCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground flex items-center gap-1">
              Roll Call Sheet
              <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary" />
            </div>
            <div className="text-[11px] text-muted-foreground">Daily attendance logs</div>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.("finance")}
          className="flex items-center gap-3 p-3.5 rounded-xl border border-border bg-card hover:bg-accent/50 hover:border-primary/40 transition-all text-left group cursor-pointer shadow-2xs"
        >
          <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform">
            <DollarSign className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground flex items-center gap-1">
              Fee Collections
              <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary" />
            </div>
            <div className="text-[11px] text-muted-foreground">Invoicing & bKash pay</div>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.("academics")}
          className="flex items-center gap-3 p-3.5 rounded-xl border border-border bg-card hover:bg-accent/50 hover:border-primary/40 transition-all text-left group cursor-pointer shadow-2xs"
        >
          <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground flex items-center gap-1">
              Classes & Routine
              <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary" />
            </div>
            <div className="text-[11px] text-muted-foreground">Timetable & subjects</div>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.("exams")}
          className="flex items-center gap-3 p-3.5 rounded-xl border border-border bg-card hover:bg-accent/50 hover:border-primary/40 transition-all text-left group cursor-pointer shadow-2xs"
        >
          <div className="p-2.5 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-foreground flex items-center gap-1">
              Exams & Marksheet
              <ArrowRight className="h-3 w-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary" />
            </div>
            <div className="text-[11px] text-muted-foreground">GPA & report cards</div>
          </div>
        </button>
      </div>

      {/* Main Grid: Student Directory + Notice Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Student Directory Table */}
        <Card className="lg:col-span-2 rounded-xl border border-border bg-card text-card-foreground shadow-xs">
          <CardHeader className="p-5 pb-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm font-semibold">Active Student Directory</CardTitle>
                <CardDescription className="text-xs">
                  Filtered directly from PostgreSQL for <code className="font-mono text-xs text-primary">{activeTenantName}</code>
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-60">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search students..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 pl-8 text-xs bg-muted/50"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-b border-border">
                    <TableHead className="text-xs font-semibold h-10">Student</TableHead>
                    <TableHead className="text-xs font-semibold h-10">Admission No</TableHead>
                    <TableHead className="text-xs font-semibold h-10">Class / Section</TableHead>
                    <TableHead className="text-xs font-semibold h-10">Roll</TableHead>
                    <TableHead className="text-xs font-semibold h-10">Parent Contact</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                        No students found matching your search.
                      </TableCell>
                    </TableRow>
                  ) : (
                    students.map((st: any) => (
                      <TableRow key={st.id} className="hover:bg-muted/40 border-b border-border last:border-none">
                        <TableCell className="font-medium text-xs text-foreground py-3">
                          <div>
                            <p className="font-semibold text-xs text-foreground">{st.user?.name}</p>
                            <p className="text-[10px] text-muted-foreground">{st.user?.email}</p>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground py-3">
                          {st.admissionNumber}
                        </TableCell>
                        <TableCell className="text-xs py-3">
                          <Badge variant="outline" className="text-[10px]">
                            {st.gradeLevel?.name || "Class 10"} - {st.section?.name || "A"}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-foreground py-3">
                          {st.rollNumber}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground py-3">
                          {st.parent?.fatherPhone || "+8801833445566"}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Notices & Academic Schedule Overview */}
        <div className="space-y-6">
          <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-500" />
                Notice Board & Circulars
              </CardTitle>
              <CardDescription className="text-xs">
                Announcements published for teachers, students & parents
              </CardDescription>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-3">
              <div className="p-3.5 rounded-lg border border-amber-500/25 bg-amber-500/10 space-y-1.5">
                <div className="flex items-center justify-between">
                  <Badge variant="warning" className="text-[10px] h-4.5 px-1.5">Pinned</Badge>
                  <span className="text-[10px] text-muted-foreground">Nov 2026</span>
                </div>
                <h4 className="font-semibold text-xs text-foreground">
                  Annual Sports Day & Cultural Fest 2026
                </h4>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  All students, teachers, and respected parents are warmly invited to the Annual Sports Meet.
                </p>
              </div>

              <div className="p-3.5 rounded-lg border border-border bg-muted/40 space-y-1.5">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] h-4.5 px-1.5">Exam Notice</Badge>
                  <span className="text-[10px] text-muted-foreground">Next Week</span>
                </div>
                <h4 className="font-semibold text-xs text-foreground">
                  First Term Examination Schedule Published
                </h4>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  The examination routine has been generated and published for Class 9 and 10 students.
                </p>
              </div>
            </CardContent>
            <CardFooter className="p-5 pt-0 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate?.("notices")}
                className="w-full text-xs mt-3 cursor-pointer hover:bg-accent"
              >
                Post New Announcement
              </Button>
            </CardFooter>
          </Card>

          {/* Quick Routine Shortcut Card */}
          <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
            <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-primary" />
                  Academic Schedule Overview
                </CardTitle>
                <CardDescription className="text-xs">Live classroom periods today</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigate?.("academics")}
                className="h-7 text-[11px] px-2 text-primary hover:text-primary/80 cursor-pointer"
              >
                View Full
              </Button>
            </CardHeader>
            <CardContent className="p-5 pt-0 space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                <span className="text-muted-foreground">Class 10 - Math</span>
                <span className="font-mono font-medium text-foreground">09:00 AM - 09:45 AM</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                <span className="text-muted-foreground">Class 10 - English</span>
                <span className="font-mono font-medium text-foreground">10:00 AM - 10:45 AM</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                <span className="text-muted-foreground">Class 9 - Physics</span>
                <span className="font-mono font-medium text-foreground">11:00 AM - 11:45 AM</span>
              </div>
            </CardContent>
          </Card>

          {/* Quick Institutional Summary */}
          <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Tuition Recovery Standing
              </span>
              <span className="text-xs font-mono font-bold text-foreground">
                {Math.round((Number(stats.collectedRevenue) / (Number(stats.totalRevenue) || 1)) * 100)}%
              </span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{
                  width: `${Math.min(100, Math.round((Number(stats.collectedRevenue) / (Number(stats.totalRevenue) || 1)) * 100))}%`,
                }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-muted-foreground pt-1">
              <span>Collected: ৳ {Number(stats.collectedRevenue).toLocaleString()}</span>
              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                Dues: ৳ {Number(stats.pendingDues).toLocaleString()}
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
