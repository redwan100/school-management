"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useAppSelector } from "@/redux/hooks";
import { useTableRowAnimation } from "@/hooks/useMotion";
import {
  useGetDashboardStatsQuery,
  useGetStudentsQuery,
  useGetClassesQuery,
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
  DollarSign,
  ArrowRight,
  Sparkles,
  BookOpen,
  FileCheck2,
  TrendingUp,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Layers,
  X,
} from "lucide-react";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";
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
import { FormDialog } from "@/components/common/FormDialog";
import { StudentAdmissionModal } from "@/components/modules/StudentAdmissionModal";
import { CreateClassModal } from "@/components/modules/CreateClassModal";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { DashboardAnalyticsCharts } from "@/components/dashboard/DashboardAnalyticsCharts";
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
  const [classFilter, setClassFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const classes = useMemo(() => {
    const raw = classesResponse?.data || [];
    return [...raw].sort((a: any, b: any) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  }, [classesResponse?.data]);

  const { data: studentsResponse, isFetching: isFetchingStudents } = useGetStudentsQuery({
    tenantId: activeTenantId,
    search,
    gradeLevelId: classFilter,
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
    totalStudents: 0,
    totalStaff: 0,
    totalClasses: 0,
    dailyAttendanceRate: 0,
    totalRevenue: 0,
    collectedRevenue: 0,
    pendingDues: 0,
    notices: [],
  };

  const students = studentsResponse?.data || [];
  const studentTableWrapRef = useRef<HTMLDivElement | null>(null);
  const { preparePageTransition } = useTableRowAnimation(studentTableWrapRef, {
    page,
    dataSignature: students.map((s: any) => s.id).join("|"),
    isLoading: isFetchingStudents,
  });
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
      {/* Modern Institutional Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.09] via-card to-chart-2/[0.08] p-5 sm:p-6 shadow-xs">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-primary/12 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-chart-2/12 blur-2xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="hidden sm:flex h-12 w-12 rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground items-center justify-center shrink-0 shadow-sm ring-4 ring-primary/10">
              <GraduationCap className="h-6 w-6" />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold bg-primary/12 text-primary border-primary/25 px-2.5 py-0.5 rounded-full gap-1.5"
                >
                  <Sparkles className="h-3 w-3" />
                  School Administration Portal
                </Badge>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-muted/70 text-muted-foreground border border-border/70">
                  <UimCalender className="h-3 w-3 text-primary" />
                  Academic Year 2026-2027
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                {activeTenantName}
              </h1>

              <p className="text-xs text-muted-foreground leading-relaxed">
                Comprehensive administration of campus admissions, faculty schedules, tuition invoicing, student attendance, and circulars.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            <Button
              variant="outline"
              onClick={() => setShowCreateClass(true)}
              className="h-9.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer border-primary/30 bg-card/90 hover:bg-primary/10 hover:text-primary shadow-2xs transition-all"
            >
              <Plus className="h-4 w-4 mr-1 text-primary" />
              Create Class
            </Button>
            <Button
              onClick={() => setShowEnrollModal(!showEnrollModal)}
              className="h-9.5 rounded-xl px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-all"
            >
              <Plus className="h-4 w-4 mr-1" />
              Enroll New Student
            </Button>
          </div>
        </div>
      </div>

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

      {/* 4 Variable-Color KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.07] via-card to-card p-5 shadow-xs hover:border-primary/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Enrolled Students</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={stats.totalStudents ?? 0} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary border border-primary/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <GraduationCap className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-[10px] font-bold px-1.5 py-0 bg-chart-2/15 text-chart-2 border-chart-2/30"
            >
              +8%
            </Badge>
            <span className="text-[11px] text-muted-foreground truncate">
              Across {stats.totalClasses || 10} configured classes
            </span>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-5/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-5/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-5 via-chart-5/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Faculty &amp; Staff</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={stats.totalStaff ?? 0} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground truncate">
              Active academic departments
            </span>
            <Badge
              variant="outline"
              className="text-[10px] font-semibold px-1.5 py-0 bg-chart-5/10 text-chart-5 border-chart-5/25 shrink-0"
            >
              Staff
            </Badge>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-2/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-2/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-2 via-chart-2/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Daily Attendance Rate</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={`${stats.dailyAttendanceRate ?? 0}%`} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <CheckCircle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-[10px] font-bold px-1.5 py-0 bg-chart-2/15 text-chart-2 border-chart-2/30"
            >
              {stats.attendanceTotalLogs ?? 0} logs
            </Badge>
            <span className="text-[11px] text-muted-foreground truncate">
              Recorded campus attendance
            </span>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-4/[0.08] via-card to-card p-5 shadow-xs hover:border-chart-4/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-4 via-chart-4/70 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Fee Collections</p>
              <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={currencyFormatter(stats.collectedRevenue)} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-4/15 text-chart-4 border border-chart-4/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-[10px] font-bold px-1.5 py-0 bg-chart-2/15 text-chart-2 border-chart-2/30"
            >
              +14%
            </Badge>
            <span className="text-[11px] text-muted-foreground truncate">
              Due: {currencyFormatter(stats.pendingDues)}
            </span>
          </div>
        </div>
      </div>

      {/* Quick Operations Launchpad */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          onClick={() => onNavigate?.("attendance")}
          className="group relative overflow-hidden flex items-center gap-3.5 p-4 rounded-2xl border border-border/80 bg-gradient-to-br from-chart-2/[0.05] via-card to-card hover:border-chart-2/40 hover:shadow-sm hover:-translate-y-0.5 transition-all text-left cursor-pointer"
        >
          <div className="h-10 w-10 rounded-xl bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <CheckCircle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground flex items-center justify-between gap-1">
              <span className="truncate">Roll Call Sheet</span>
              <ArrowRight className="h-3.5 w-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-chart-2 shrink-0" />
            </div>
            <div className="text-[11px] text-muted-foreground truncate mt-0.5">
              Daily attendance logs
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.("finance")}
          className="group relative overflow-hidden flex items-center gap-3.5 p-4 rounded-2xl border border-border/80 bg-gradient-to-br from-chart-4/[0.06] via-card to-card hover:border-chart-4/40 hover:shadow-sm hover:-translate-y-0.5 transition-all text-left cursor-pointer"
        >
          <div className="h-10 w-10 rounded-xl bg-chart-4/15 text-chart-4 border border-chart-4/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <DollarSign className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground flex items-center justify-between gap-1">
              <span className="truncate">Fee Collections</span>
              <ArrowRight className="h-3.5 w-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-chart-4 shrink-0" />
            </div>
            <div className="text-[11px] text-muted-foreground truncate mt-0.5">
              Invoicing &amp; bKash pay
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.("academics")}
          className="group relative overflow-hidden flex items-center gap-3.5 p-4 rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.06] via-card to-card hover:border-primary/40 hover:shadow-sm hover:-translate-y-0.5 transition-all text-left cursor-pointer"
        >
          <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground flex items-center justify-between gap-1">
              <span className="truncate">Classes &amp; Routine</span>
              <ArrowRight className="h-3.5 w-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary shrink-0" />
            </div>
            <div className="text-[11px] text-muted-foreground truncate mt-0.5">
              Timetable &amp; subjects
            </div>
          </div>
        </button>

        <button
          onClick={() => onNavigate?.("exams")}
          className="group relative overflow-hidden flex items-center gap-3.5 p-4 rounded-2xl border border-border/80 bg-gradient-to-br from-chart-5/[0.06] via-card to-card hover:border-chart-5/40 hover:shadow-sm hover:-translate-y-0.5 transition-all text-left cursor-pointer"
        >
          <div className="h-10 w-10 rounded-xl bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <FileCheck2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground flex items-center justify-between gap-1">
              <span className="truncate">Exams &amp; Marksheet</span>
              <ArrowRight className="h-3.5 w-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-chart-5 shrink-0" />
            </div>
            <div className="text-[11px] text-muted-foreground truncate mt-0.5">
              GPA &amp; report cards
            </div>
          </div>
        </button>
      </div>

      {/* Real-Data Interactive Dashboard Charts */}
      <DashboardAnalyticsCharts charts={statsResponse?.charts} />

      {/* Main Grid: Student Directory + Notice Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Student Directory Table */}
        <Card className="lg:col-span-2 rounded-xl border border-border bg-card text-card-foreground shadow-xs">
          <CardHeader className="p-5 pb-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm font-semibold">Active Student Directory</CardTitle>
                  <Badge
                    variant="outline"
                    className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25"
                  >
                    {pagination.total} students
                  </Badge>
                </div>
                <CardDescription className="text-xs mt-0.5">
                  Filtered directly from PostgreSQL for <code className="text-xs text-primary">{activeTenantName}</code>
                </CardDescription>
              </div>
              {(search.trim() !== "" || classFilter !== "ALL") && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setClassFilter("ALL");
                    setPage(1);
                  }}
                  className="h-8 px-2.5 text-xs gap-1 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer self-start sm:self-center"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-5 flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-primary/12 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                  <Layers className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={classFilter}
                    onValueChange={(val) => {
                      setClassFilter(val);
                      setPage(1);
                    }}
                    className="bg-muted/50 border-border/80"
                    options={[
                      { value: "ALL", label: "All Classes" },
                      ...classes.map((c: any) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </div>
              </div>

              <div className="relative sm:col-span-7">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search students by name, roll, admission no..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 pl-8 pr-7 text-xs bg-muted/50 border-border/80"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setPage(1);
                    }}
                    aria-label="Clear student search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-0">
            <div ref={studentTableWrapRef} className="rounded-lg border border-border overflow-hidden">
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
                      <ShadcnSelect
                        size="sm"
                        value={String(pageSize)}
                        onValueChange={(val) => {
                          setPageSize(Number(val));
                          setPage(1);
                        }}
                        className="w-[68px] text-xs font-medium bg-background border-border/80 rounded-lg"
                        options={[8, 10, 20, 50].map((size) => ({
                          value: String(size),
                          label: String(size),
                        }))}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!pagination.hasPrevPage || isFetchingStudents}
                      onClick={() => {
                        const next = Math.max(1, page - 1);
                        preparePageTransition(next);
                        setPage(next);
                      }}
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
                          onClick={() => {
                            preparePageTransition(item);
                            setPage(item);
                          }}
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
                      onClick={() => {
                        const next = Math.min(totalPages, page + 1);
                        preparePageTransition(next);
                        setPage(next);
                      }}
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
                  <UimCalender className="h-4 w-4 text-primary" />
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
