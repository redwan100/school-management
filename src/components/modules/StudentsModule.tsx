"use client";

import { useState, useMemo } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStudentsQuery,
  useGetClassesQuery,
  useDeleteStudentMutation,
} from "@/redux/api/baseApi";
import {
  GraduationCap,
  Plus,
  Search,
  Users,
  Layers,
  SlidersHorizontal,
  X,
} from "lucide-react";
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
import { StudentAdmissionModal } from "@/components/modules/StudentAdmissionModal";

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
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const [classFilter, setClassFilter] = useState("ALL");
  const [nameFilter, setNameFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);

  const { data: studentsResponse, isLoading } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });
  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [deleteStudent] = useDeleteStudentMutation();
  const students: any[] = studentsResponse?.data || [];
  const classes: any[] = classesResponse?.data || [];

  const filteredStudents = useMemo(() => {
    const nameQ = nameFilter.trim().toLowerCase();
    const searchQ = search.trim().toLowerCase();

    return students.filter((st) => {
      if (classFilter !== "ALL" && st.gradeLevelId !== classFilter && st.gradeLevel?.id !== classFilter) {
        return false;
      }

      if (nameQ && !(st.user?.name || "").toLowerCase().includes(nameQ)) {
        return false;
      }

      if (searchQ) {
        const matchesName = (st.user?.name || "").toLowerCase().includes(searchQ);
        const matchesEmail = (st.user?.email || "").toLowerCase().includes(searchQ);
        const matchesAdmission = (st.admissionNumber || "").toLowerCase().includes(searchQ);
        const matchesRoll = (st.rollNumber || "").toLowerCase().includes(searchQ);
        if (!matchesName && !matchesEmail && !matchesAdmission && !matchesRoll) {
          return false;
        }
      }

      return true;
    });
  }, [students, classFilter, nameFilter, search]);

  const hasActiveFilters =
    classFilter !== "ALL" || Boolean(nameFilter.trim()) || Boolean(search.trim());

  const clearFilters = () => {
    setClassFilter("ALL");
    setNameFilter("");
    setSearch("");
  };

  const handleOpenCreate = () => {
    setEditingStudent(null);
    setShowEnrollModal(true);
  };

  const handleOpenEdit = (st: any) => {
    setEditingStudent(st);
    setShowEnrollModal(true);
  };

  const handleDelete = async (id: string, stName: string) => {
    if (!canModify) return;
    if (confirm(`Are you sure you want to delete ${stName}?`)) {
      await deleteStudent(id);
    }
  };

  const class10Count = students.filter((s) => s.gradeLevel?.name?.includes("10")).length;
  const activeClassCount = new Set(students.map((s) => s.gradeLevelId).filter(Boolean)).size;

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
          value={students.length}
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
                  className="text-[11px] font-mono bg-primary/12 text-primary border-primary/25"
                >
                  {filteredStudents.length} / {students.length} students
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

          {/* Quick Filters Bar (Class, Student Name, Roll / Admission) */}
          <div className="w-full p-3 rounded-xl border border-primary/20 bg-card/85 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="sm:col-span-4 flex items-center gap-2">
              <div className="h-7 w-7 rounded-md bg-chart-3/15 text-chart-3 flex items-center justify-center shrink-0">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <ShadcnSelect
                  value={classFilter}
                  onValueChange={setClassFilter}
                  className="bg-background border-border/80"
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
              <Users className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-chart-2" />
              <Input
                placeholder="Filter by Student Name..."
                value={nameFilter}
                onChange={(e) => setNameFilter(e.target.value)}
                className="h-9 pl-8 text-xs bg-background border-border/80 focus-visible:border-chart-2 focus-visible:ring-chart-2/25"
              />
            </div>

            <div className="relative sm:col-span-4">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-chart-5" />
              <Input
                placeholder="Search admission no, roll, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 pl-8 text-xs bg-background border-border/80 focus-visible:border-chart-5 focus-visible:ring-chart-5/25"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                <TableRow className="border-b border-border hover:bg-transparent">
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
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
                  <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                    Parents &amp; Blood
                  </TableHead>
                  {canModify && (
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                      Actions
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={canModify ? 6 : 5}
                      className="text-center py-10 text-xs text-muted-foreground"
                    >
                      Loading student roster...
                    </TableCell>
                  </TableRow>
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
                        <TableCell className="py-3 pl-5">
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-xs text-foreground truncate">
                                {sName}
                              </p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {st.user?.email}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className="font-mono text-[11px] font-medium bg-chart-3/10 text-chart-3 border-chart-3/25"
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
                            className="font-mono text-[11px] font-bold bg-chart-5/12 text-chart-5 border-chart-5/25"
                          >
                            Roll {st.rollNumber}
                          </Badge>
                        </TableCell>
                        <TableCell className="py-3">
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
                                className="text-[10px] font-mono font-bold px-1.5 py-0 bg-destructive/10 text-destructive border-destructive/25"
                              >
                                {formatBloodGroup(st.bloodGroup)}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>
                        {canModify && (
                          <TableCell className="text-right py-3 pr-5">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                variant="outline"
                                size="icon-sm"
                                onClick={() => handleOpenEdit(st)}
                                className="text-primary border-primary/25 bg-primary/8 hover:bg-primary/15 cursor-pointer"
                                title="Update student information"
                                aria-label={`Edit ${sName}`}
                              >
                                <WithiconsEditDuo className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                variant="outline"
                                size="icon-sm"
                                onClick={() => handleDelete(st.id, sName)}
                                className="text-destructive border-destructive/25 bg-destructive/8 hover:bg-destructive/15 cursor-pointer"
                                title="Delete student"
                                aria-label={`Delete ${sName}`}
                              >
                                <IcTwotoneDelete className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        )}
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
  );
}
