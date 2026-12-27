"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import toast from "react-hot-toast";
import { useTableRowAnimation } from "@/hooks/useMotion";
import { TableRowsSkeleton } from "@/components/common/PageSkeletons";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStudentsQuery,
  useGetClassesQuery,
  useDeleteStudentMutation,
  useResetStudentPasswordMutation,
} from "@/redux/api/baseApi";
import {
  GraduationCap,
  Plus,
  Search,
  Users,
  Layers,
  SlidersHorizontal,
  X,
  KeyRound,
  Lock,
  CheckCircle2,
  Eye,
  EyeOff,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { KubaiDuotoneDownload } from "@/components/icons/KubaiDuotoneDownloadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { StudentAdmissionModal } from "@/components/modules/StudentAdmissionModal";
import { StudentImportModal } from "@/components/modules/StudentImportModal";
import { Label } from "@/components/ui/label";
import { FormCheckbox } from "@/components/ui/form-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const VARIABLE_CLASS_TONES = [
  "bg-chart-3/12 text-chart-3 border-chart-3/30",
  "bg-chart-2/12 text-chart-2 border-chart-2/30",
  "bg-chart-1/12 text-chart-1 border-chart-1/30",
  "bg-chart-5/12 text-chart-5 border-chart-5/30",
  "bg-chart-4/12 text-chart-4 border-chart-4/30",
];

function getClassVariableTone(orderIndex?: number, className?: string): string {
  const num =
    orderIndex ||
    parseInt((className || "").replace(/\D+/g, ""), 10) ||
    1;
  return VARIABLE_CLASS_TONES[Math.abs(num - 1) % VARIABLE_CLASS_TONES.length];
}

function getGenderVariableTone(gender?: string): string {
  if (gender === "FEMALE") return "bg-chart-5/12 text-chart-5 border-chart-5/25";
  if (gender === "OTHER") return "bg-chart-4/12 text-chart-4 border-chart-4/25";
  return "bg-chart-3/12 text-chart-3 border-chart-3/25";
}

function formatBloodGroup(bg?: string | null): string {
  if (!bg) return "O+";
  return bg
    .replace("_POSITIVE", "+")
    .replace("_NEGATIVE", "-")
    .replace("_", " ");
}

export default function StudentsModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector(
    (state) => state.auth
  );
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const [classFilter, setClassFilter] = useState("ALL");
  const [nameFilter, setNameFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);
  const [openCsvMenu, setOpenCsvMenu] = useState(false);
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [deletingStudent, setDeletingStudent] = useState<any | null>(null);
  const [resetTarget, setResetTarget] = useState<any | null>(null);
  const [resetMode, setResetMode] = useState<"DEFAULT" | "CUSTOM">("DEFAULT");
  const [customPassword, setCustomPassword] = useState("");
  const [showCustomPw, setShowCustomPw] = useState(false);
  const [allowOneTimeChange, setAllowOneTimeChange] = useState(false);
  const [resetError, setResetError] = useState("");

  const { data: studentsResponse, isLoading, isFetching, refetch: refetchStudents } =
    useGetStudentsQuery({
    tenantId: activeTenantId,
    gradeLevelId: classFilter !== "ALL" ? classFilter : undefined,
    name: nameFilter.trim() || undefined,
    search: search.trim() || undefined,
    page,
    limit: pageSize,
  });
  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [deleteStudent, { isLoading: isDeletingStudent }] = useDeleteStudentMutation();
  const [resetStudentPassword, { isLoading: isResettingPassword }] =
    useResetStudentPasswordMutation();
  const students: any[] = studentsResponse?.data || [];
  const classes: any[] = classesResponse?.data || [];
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

  const filteredStudents = students;
  const tableWrapRef = useRef<HTMLDivElement | null>(null);
  const { preparePageTransition } = useTableRowAnimation(tableWrapRef, {
    page,
    dataSignature: filteredStudents.map((s) => s.id).join("|"),
    isLoading: isLoading || isFetching,
  });

  const hasActiveFilters =
    classFilter !== "ALL" || Boolean(nameFilter.trim()) || Boolean(search.trim());

  const clearFilters = () => {
    setClassFilter("ALL");
    setNameFilter("");
    setSearch("");
    setPage(1);
  };

  const handleOpenCreate = () => {
    setEditingStudent(null);
    setShowEnrollModal(true);
  };

  const handleExportCsv = async () => {
    if (isExportingCsv) return;
    setIsExportingCsv(true);
    try {
      const params = new URLSearchParams();
      if (activeTenantId) params.append("tenantId", activeTenantId);
      if (classFilter !== "ALL") params.append("gradeLevelId", classFilter);
      if (nameFilter.trim()) params.append("name", nameFilter.trim());
      if (search.trim()) params.append("search", search.trim());

      const res = await fetch(`/api/students/export?${params.toString()}`, {
        headers: {
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || "Failed to export student admissions.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `student-admissions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Student admissions exported to CSV!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleOpenEdit = (st: any) => {
    setEditingStudent(st);
    setShowEnrollModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!canModify || !deletingStudent?.id) return;
    try {
      await deleteStudent(deletingStudent.id).unwrap();
      setDeletingStudent(null);
    } catch {
      // Handled by rtkQueryToastMiddleware
    }
  };

  const handleOpenResetModal = (st: any) => {
    setResetTarget(st);
    setResetMode("DEFAULT");
    setCustomPassword("");
    setShowCustomPw(false);
    setAllowOneTimeChange(false);
    setResetError("");
  };

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError("");

    if (resetMode === "CUSTOM" && customPassword.trim().length < 6) {
      setResetError("Custom password must be at least 6 characters.");
      return;
    }

    try {
      const res = await resetStudentPassword({
        studentId: resetTarget.id,
        mode: resetMode,
        customPassword: resetMode === "CUSTOM" ? customPassword.trim() : undefined,
        allowOneTimeChange: resetMode === "CUSTOM" ? allowOneTimeChange : true,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setResetTarget(null);
        setCustomPassword("");
      }
    } catch (err: any) {
      setResetError(err?.data?.message || "Failed to reset student password.");
    }
  };

  const totalEnrolled =
    studentsResponse?.summary?.totalEnrolled ?? pagination.total ?? students.length;
  const class10Count =
    studentsResponse?.summary?.class10Count ??
    students.filter((s) => s.gradeLevel?.name?.includes("10")).length;
  const activeClassCount =
    studentsResponse?.summary?.activeClassCount ??
    new Set(students.map((s) => s.gradeLevelId).filter(Boolean)).size;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Student Lifecycle Management"
        badgeSubtext={activeTenantName}
        title="Students & Admissions"
        description="Comprehensive directory of enrolled learners, parent credentials, blood groups, admission numbering, and section allocations."
        actions={
          canModify ? (
            <Button onClick={handleOpenCreate} className="cursor-pointer">
              <Plus className="h-4 w-4" />
              Admit New Student
            </Button>
          ) : undefined
        }
      />

      {/* Bulk CSV Student Admission Import Modal */}
      <StudentImportModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        onImported={() => {
          setPage(1);
          refetchStudents();
        }}
      />

      {/* Reusable Full Student Admission / Update Modal */}
      <StudentAdmissionModal
        open={showEnrollModal}
        onOpenChange={(isOpen) => {
          setShowEnrollModal(isOpen);
          if (!isOpen) setEditingStudent(null);
        }}
        student={editingStudent}
      />

      {/* Variable-Color Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          title="Total Enrolled"
          value={totalEnrolled}
          subtitle="Active campus learners"
          icon={GraduationCap}
          iconColor="text-primary"
          iconBg="bg-primary/15"
          accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
        />
        <MetricCard
          title="Class 10 Learners"
          value={class10Count}
          subtitle="Senior batch examinees"
          icon={Users}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
          accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
        />
        <MetricCard
          title="Classes Represented"
          value={activeClassCount}
          subtitle={`Out of ${classes.length} configured classes`}
          icon={Layers}
          iconColor="text-chart-5"
          iconBg="bg-chart-5/15"
          accentClass="border-t-2 border-t-chart-5 bg-gradient-to-br from-chart-5/[0.06] to-card"
        />
      </div>

      {/* Live Students Roster Card */}
      <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs overflow-hidden">
        <CardHeader className="flex flex-col p-5 pb-4 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-bold text-foreground">Student Roster</CardTitle>
                <Badge
                  variant="outline"
                  className="text-[11px] bg-primary/12 text-primary border-primary/25"
                >
                  {pagination.total} / {totalEnrolled} students
                </Badge>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Real-time directory from PostgreSQL with Class, Name, Roll, and Admission filtering.
              </CardDescription>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="h-8 px-3 text-xs font-medium gap-1.5 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer self-start sm:self-center"
              >
                <X className="h-3.5 w-3.5" />
                Reset Filters
              </Button>
            )}
          </div>

          {/* Quick Filters Bar + Import/Export Popover Trigger */}
          <div className="w-full p-3 rounded-xl border border-primary/20 bg-card/90 shadow-xs flex flex-col lg:flex-row lg:items-center gap-2.5">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
              <div className="sm:col-span-4 flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-chart-3/15 text-chart-3 border border-chart-3/25 flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <ShadcnSelect
                    value={classFilter}
                    onValueChange={(val) => {
                      setClassFilter(val);
                      setPage(1);
                    }}
                    className="h-9 bg-background border-border/80 rounded-lg text-xs"
                    options={[
                      { value: "ALL", label: "All Classes" },
                      ...classes.map((cls: any) => ({
                        value: cls.id,
                        label: cls.name,
                      })),
                    ]}
                  />
                </div>
              </div>

              <div className="relative sm:col-span-4">
                <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-chart-2 pointer-events-none" />
                <Input
                  placeholder="Filter by Student Name..."
                  value={nameFilter}
                  onChange={(e) => {
                    setNameFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 pl-9 text-xs rounded-lg bg-background border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
                />
              </div>

              <div className="relative sm:col-span-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-chart-5 pointer-events-none" />
                <Input
                  placeholder="Search admission no, roll, or email..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 pl-9 text-xs rounded-lg bg-background border-border/80 focus-visible:border-chart-5 focus-visible:ring-chart-5/25"
                />
              </div>
            </div>

            {canModify && (
              <div className="flex items-center justify-end lg:pl-2 lg:border-l border-border/60 shrink-0">
                <Popover open={openCsvMenu} onOpenChange={setOpenCsvMenu}>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Import / Export Student CSV"
                        aria-label="Import or Export Student CSV"
                        className={cn(
                          "h-9 w-9 rounded-lg cursor-pointer transition-colors shadow-xs",
                          openCsvMenu
                            ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                            : "bg-background border-primary/30 text-primary hover:bg-primary/10 hover:border-primary/45"
                        )}
                      >
                        {isExportingCsv ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CooliconsDownloadDuocolorRound className="h-4 w-4" />
                        )}
                      </Button>
                    }
                  />
                  <PopoverContent
                    align="end"
                    sideOffset={6}
                    className="w-64 p-0 rounded-2xl border border-border/80 bg-popover shadow-xl overflow-hidden"
                  >
                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/[0.07] via-card to-card border-b border-border/70">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                        Admission CSV Tools
                      </p>
                      <p className="text-xs font-semibold text-foreground mt-0.5">
                        Bulk Import or Export Roster
                      </p>
                    </div>
                    <div className="p-1.5 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCsvMenu(false);
                          setShowImportModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                      >
                        <div className="h-8 w-8 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                          <KubaiDuotoneUpload className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">Import CSV</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            Upload spreadsheet to enroll or update
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isExportingCsv}
                        onClick={() => {
                          setOpenCsvMenu(false);
                          handleExportCsv();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <div className="h-8 w-8 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                          <KubaiDuotoneDownload className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            {isExportingCsv ? "Exporting CSV..." : "Export CSV"}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            Download current filtered student list
                          </p>
                        </div>
                      </button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div ref={tableWrapRef} className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                <TableRow className="border-b border-border hover:bg-transparent">
                  {canModify && (
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                      Actions
                    </TableHead>
                  )}
                  <TableHead
                    className={cn(
                      "text-[11px] font-bold uppercase tracking-wider text-foreground/80",
                      !canModify && "pl-5"
                    )}
                  >
                    Student
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Admission No
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Class &amp; Section
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Roll
                  </TableHead>
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                    Parents &amp; Blood
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRowsSkeleton rows={6} columns={canModify ? 6 : 5} hasAvatar />
                ) : filteredStudents.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canModify ? 6 : 5}
                      className="text-center py-10 text-xs text-muted-foreground"
                    >
                      No students found matching the active class or name filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStudents.map((st: any, idx: number) => {
                    const sName = st.user?.name || "Student";
                    const initials = sName
                      .split(" ")
                      .map((p: string) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    const classTone = getClassVariableTone(
                      st.gradeLevel?.orderIndex,
                      st.gradeLevel?.name
                    );
                    const genderTone = getGenderVariableTone(st.gender);

                    return (
                      <TableRow
                        key={st.id}
                        className={`border-b border-border/50 last:border-none transition-colors hover:bg-primary/[0.04] ${
                          idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                        }`}
                      >
                        {canModify && (
                          <TableCell className="py-3 pl-5 text-center">
                            <Popover
                              open={openActionRowId === st.id}
                              onOpenChange={(open) =>
                                setOpenActionRowId(open ? st.id : null)
                              }
                            >
                              <PopoverTrigger
                                render={
                                  <button
                                    type="button"
                                    aria-label={`Actions for ${sName}`}
                                    title="Student actions"
                                    className={cn(
                                      "h-8 w-8 rounded-xl border inline-flex items-center justify-center transition-all duration-150 cursor-pointer shadow-2xs mx-auto",
                                      openActionRowId === st.id
                                        ? "bg-primary text-primary-foreground border-primary shadow-sm scale-105"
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
                                className="w-60 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                              >
                                <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                      Student Actions
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                    >
                                      Roll {st.rollNumber}
                                    </Badge>
                                  </div>
                                  <p className="text-xs font-semibold text-foreground truncate">
                                    {sName}
                                  </p>
                                </div>

                                <div className="p-1.5 space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionRowId(null);
                                      handleOpenEdit(st);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer group/item"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-primary/12 flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                      <WithiconsEditDuo className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-foreground">
                                        Edit Student Info
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Update profile, parent &amp; class
                                      </p>
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionRowId(null);
                                      handleOpenResetModal(st);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-amber-500/12 transition-colors cursor-pointer group/item"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                      <KeyRound className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                                        Reset Password
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Set default or custom password
                                      </p>
                                    </div>
                                  </button>

                                  <div className="pt-1.5 mt-1 border-t border-border/70">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionRowId(null);
                                        setDeletingStudent(st);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer group/item"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0 group-hover/item:scale-105 transition-transform">
                                        <IcTwotoneDelete className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-destructive">
                                          Delete Student
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Remove student account
                                        </p>
                                      </div>
                                    </button>
                                  </div>
                                </div>
                              </PopoverContent>
                            </Popover>
                          </TableCell>
                        )}
                        <TableCell className={cn("py-3", !canModify && "pl-5")}>
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0 overflow-hidden">
                              {st.user?.avatarUrl ? (
                                <img
                                  src={st.user.avatarUrl}
                                  alt={sName}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-semibold text-xs text-foreground truncate">
                                  {sName}
                                </p>
                                {(st.user?.documents?.length || 0) > 0 && (
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1.5 py-0 bg-chart-3/10 text-chart-3 border-chart-3/25 shrink-0"
                                  >
                                    {st.user.documents.length} Doc{st.user.documents.length === 1 ? "" : "s"}
                                  </Badge>
                                )}
                                {st.user?.isDefaultPassword && (
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1.5 py-0 bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25 shrink-0"
                                  >
                                    Default PW
                                  </Badge>
                                )}
                              </div>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {st.user?.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-medium bg-chart-3/10 text-chart-3 border-chart-3/25"
                          >
                            {st.admissionNumber}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge variant="outline" className={`text-[11px] font-semibold ${classTone}`}>
                            {st.gradeLevel?.name || "Class 10"} &bull; {st.section?.name || "Section A"}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="text-[11px] font-bold bg-chart-5/12 text-chart-5 border-chart-5/25"
                          >
                            Roll {st.rollNumber}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3 pr-5">
                          <div className="space-y-1">
                            <p className="text-[11px] font-medium text-foreground">
                              {st.parent?.fatherName
                                ? `F: ${st.parent.fatherName}`
                                : st.parent?.fatherPhone || st.user?.phone || "No Guardian Info"}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-semibold px-1.5 py-0 ${genderTone}`}
                              >
                                {st.gender || "MALE"}
                              </Badge>
                              <Badge
                                variant="outline"
                                className="text-[10px] font-bold px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/25"
                              >
                                {formatBloodGroup(st.bloodGroup)}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Server-Backed Pagination Bar */}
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
              <div className="px-5 py-3.5 border-t border-border bg-muted/20 flex flex-col sm:flex-row items-center justify-between gap-3">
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
                      options={[10, 20, 50].map((size) => ({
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
                    disabled={!pagination.hasPrevPage || isFetching}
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
                        disabled={isFetching}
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
                    disabled={!pagination.hasNextPage || isFetching}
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

      {/* Admin Student Password Reset Modal */}
      <FormDialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => !open && setResetTarget(null)}
        title="Reset Student Password"
        description={`Reset portal login password for ${resetTarget?.user?.name || "Student"}.`}
        icon={KeyRound}
        badgeText="Admin Control"
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setResetTarget(null)}
              className="h-9 rounded-lg px-4 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="reset-student-password-form"
              size="sm"
              disabled={isResettingPassword}
              className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer gap-1.5"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {isResettingPassword
                ? "Resetting..."
                : resetMode === "DEFAULT"
                ? "Reset to 'student123'"
                : "Set Custom Password"}
            </Button>
          </div>
        }
      >
        <form id="reset-student-password-form" onSubmit={handleConfirmResetPassword} className="space-y-4">
          {resetError && (
            <div className="p-2.5 rounded-lg text-xs font-medium bg-destructive/10 text-destructive border border-destructive/25">
              {resetError}
            </div>
          )}

          <div className="rounded-xl border border-border bg-muted/30 p-3 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-bold text-foreground truncate">{resetTarget?.user?.name}</p>
              <p className="text-[11px] text-muted-foreground truncate">{resetTarget?.user?.email}</p>
            </div>
            <Badge variant="outline" className="text-[10px] shrink-0">
              {resetTarget?.gradeLevel?.name} &bull; Roll {resetTarget?.rollNumber}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setResetMode("DEFAULT");
                setResetError("");
              }}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                resetMode === "DEFAULT"
                  ? "border-primary bg-primary/8 ring-1 ring-primary/30"
                  : "border-border bg-background hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Default Password</span>
                {resetMode === "DEFAULT" && <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Sets <span className="font-semibold text-foreground">student123</span> &amp; unlocks 1-time student change.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setResetMode("CUSTOM");
                setResetError("");
              }}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                resetMode === "CUSTOM"
                  ? "border-primary bg-primary/8 ring-1 ring-primary/30"
                  : "border-border bg-background hover:bg-muted/40"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Custom Password</span>
                {resetMode === "CUSTOM" && <CheckCircle2 className="h-3.5 w-3.5 text-primary" />}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Set a specific password directly as Administrator.
              </p>
            </button>
          </div>

          {resetMode === "DEFAULT" ? (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <Lock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <p className="leading-relaxed">
                The student&apos;s password will be reset to{" "}
                <span className="font-bold">student123</span>. On next login, they can change it{" "}
                <span className="font-semibold">one time</span> from their Profile page.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">New Custom Password *</Label>
                <div className="relative">
                  <Input
                    type={showCustomPw ? "text" : "password"}
                    value={customPassword}
                    onChange={(e) => setCustomPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                    className="h-9 pr-9 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustomPw((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showCustomPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <FormCheckbox
                label="Also allow student 1-time password change from their profile"
                checked={allowOneTimeChange}
                onCheckedChange={(checked) => setAllowOneTimeChange(checked)}
              />
            </div>
          )}
        </form>
      </FormDialog>

      {/* Reusable Shadcn Confirm Delete Student Dialog */}
      <ConfirmDialog
        open={Boolean(deletingStudent)}
        onOpenChange={(open) => !open && setDeletingStudent(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Student Account"
        description="Are you sure you want to permanently remove this student record?"
        badgeText="Irreversible Action"
        itemName={deletingStudent?.user?.name || "Student"}
        itemMeta={[
          deletingStudent?.gradeLevel?.name,
          deletingStudent?.rollNumber ? `Roll #${deletingStudent.rollNumber}` : null,
          deletingStudent?.user?.email,
        ]
          .filter(Boolean)
          .join(" • ")}
        warningText="This action cannot be undone. All linked enrollment, attendance, and student portal access records will be permanently removed."
        confirmLabel={isDeletingStudent ? "Deleting..." : "Delete Student"}
        cancelLabel="Cancel"
        variant="destructive"
        isLoading={isDeletingStudent}
      />
    </div>
  );
}
