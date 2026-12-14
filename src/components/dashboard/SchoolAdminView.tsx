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
  ChevronLeft,
  ChevronRight,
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
import { StudentAdmissionModal } from "@/components/modules/StudentAdmissionModal";
import { CreateClassModal } from "@/components/modules/CreateClassModal";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { currencyFormatter } from "@/utils/currencyFormatter";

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
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const { data: studentsResponse, isFetching: isFetchingStudents } = useGetStudentsQuery({
    tenantId: activeTenantId,
    search,
    page,
    limit: pageSize,
  });

  const [createStudent, { isLoading: isEnrolling }] = useCreateStudentMutation();

  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [showCreateClass, setShowCreateClass] = useState(false);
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
  const pagination = studentsResponse?.pagination || {
    page,
    limit: pageSize,
    total: students.length,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  };

  useEffect(() => {
    if (pagination.totalPages > 0 && page > pagination.totalPages) {
      setPage(pagination.totalPages);
    }
  }, [pagination.totalPages, page]);

  const currentYear = new Date().getFullYear();
  const totalStudentsCount = pagination.total ?? stats.totalStudents ?? students.length;
  const nextAdmissionNo = `ADM-${currentYear}-${String(1001 + totalStudentsCount).padStart(4, "0")}`;
  const nextRollNo = String(totalStudentsCount + 1).padStart(2, "0");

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
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowCreateClass(true)}
              className="shadow-xs cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create Class
            </Button>
            <Button
              onClick={() => setShowEnrollModal(!showEnrollModal)}
              className="shadow-xs cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Enroll New Student
            </Button>
          </div>
        }
      />

      {/* Enroll & Update Student Form Dialog (Shared Complete Admission Modal) */}
      <StudentAdmissionModal
        open={showEnrollModal || Boolean(editingStudent)}
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            setShowEnrollModal(false);
            setEditingStudent(null);
          }
        }}
        student={editingStudent}
      />

      <CreateClassModal
        open={showCreateClass}
        onOpenChange={setShowCreateClass}
      />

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
          value={currencyFormatter(stats.collectedRevenue)}
          subtitle={`Due: ${currencyFormatter(stats.pendingDues)}`}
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
                  Filtered directly from PostgreSQL for <code className="text-xs text-primary">{activeTenantName}</code>
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-60">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search students..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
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
                    <TableHead className="text-xs font-semibold h-10 text-right">Edit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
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
                        <TableCell className="text-xs text-muted-foreground py-3">
                          {st.admissionNumber}
                        </TableCell>
                        <TableCell className="text-xs py-3">
                          <Badge variant="outline" className="text-[10px]">
                            {st.gradeLevel?.name || "Class 10"} - {st.section?.name || "A"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs font-bold text-foreground py-3">
                          {st.rollNumber}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground py-3">
                          {st.parent?.fatherPhone || st.parent?.guardianPhone || "+8801833445566"}
                        </TableCell>
                        <TableCell className="text-right py-3">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={() => setEditingStudent(st)}
                            title={`Edit ${st.user?.name || "student"}`}
                            aria-label={`Edit ${st.user?.name || "student"}`}
                            className="text-primary border-primary/25 bg-primary/8 hover:bg-primary/15 cursor-pointer"
                          >
                            <WithiconsEditDuo className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Server-Backed Pagination Controls */}
            {(() => {
              const total = pagination.total || 0;
              const totalPages = Math.max(1, pagination.totalPages || 1);
              const startIdx = total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
              const endIdx = Math.min(total, pagination.page * pagination.limit);

              const visiblePages: Array<number | "ellipsis"> = [];
              for (let p = 1; p <= totalPages; p++) {
                if (
                  p === 1 ||
                  p === totalPages ||
                  Math.abs(p - pagination.page) <= 1
                ) {
                  visiblePages.push(p);
                } else if (visiblePages[visiblePages.length - 1] !== "ellipsis") {
                  visiblePages.push("ellipsis");
                }
              }

              return (
                <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-border/70">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>
                      Showing{" "}
                      <span className="font-semibold text-foreground">
                        {startIdx}&ndash;{endIdx}
                      </span>{" "}
                      of <span className="font-semibold text-foreground">{total}</span> students
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px]">Rows:</span>
                      <select
                        aria-label="Students per page"
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        className="h-7 rounded-md border border-border bg-background px-2 text-[11px] font-medium text-foreground cursor-pointer outline-none focus:ring-1 focus:ring-primary"
                      >
                        {[8, 10, 20, 50].map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!pagination.hasPrevPage || isFetchingStudents}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="h-8 px-2.5 text-xs gap-1 cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </Button>

                    {visiblePages.map((item, idx) =>
                      item === "ellipsis" ? (
                        <span
                          key={`ellipsis-${idx}`}
                          className="px-1.5 text-xs text-muted-foreground select-none"
                        >
                          &hellip;
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          disabled={isFetchingStudents}
                          onClick={() => setPage(item)}
                          className={`h-8 min-w-8 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                            item === pagination.page
                              ? "bg-primary text-primary-foreground border-primary shadow-xs"
                              : "bg-background text-muted-foreground border-border hover:text-foreground hover:bg-muted/60"
                          }`}
                        >
                          {item}
                        </button>
                      )
                    )}

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!pagination.hasNextPage || isFetchingStudents}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="h-8 px-2.5 text-xs gap-1 cursor-pointer"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })()}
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
                <span className="font-medium text-foreground">09:00 AM - 09:45 AM</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                <span className="text-muted-foreground">Class 10 - English</span>
                <span className="font-medium text-foreground">10:00 AM - 10:45 AM</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                <span className="text-muted-foreground">Class 9 - Physics</span>
                <span className="font-medium text-foreground">11:00 AM - 11:45 AM</span>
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
              <span className="text-xs font-bold text-foreground">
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
              <span>Collected: {currencyFormatter(stats.collectedRevenue)}</span>
              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                Dues: {currencyFormatter(stats.pendingDues)}
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
