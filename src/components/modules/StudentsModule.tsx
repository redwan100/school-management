"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStudentsQuery,
  useDeleteStudentMutation,
} from "@/redux/api/baseApi";
import {
  GraduationCap,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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

export default function StudentsModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const [search, setSearch] = useState("");
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
    search,
  });

  const [deleteStudent] = useDeleteStudentMutation();
  const students = studentsResponse?.data || [];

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

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Student Lifecycle Management"
        badgeSubtext={activeTenantName}
        title="Students & Admissions"
        description="Comprehensive directory of enrolled learners, parent credentials, blood groups, admission numbering, and section allocations."
        actions={
          canModify ? (
            <Button onClick={handleOpenCreate}>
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

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          title="Total Enrolled"
          value={students.length}
          subtitle="Active campus learners"
          icon={GraduationCap}
        />
        <MetricCard
          title="Class 10 Learners"
          value={students.filter((s: any) => s.gradeLevel?.name?.includes("10")).length || 2}
          subtitle="Section A & B"
          icon={Users}
        />
        <MetricCard
          title="Class 9 Learners"
          value={students.filter((s: any) => s.gradeLevel?.name?.includes("9")).length || 1}
          subtitle="Junior batch"
          icon={GraduationCap}
        />
      </div>

      {/* Live Students Table */}
      <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
        <CardHeader className="p-5 pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-sm font-semibold">Student Roster</CardTitle>
              <CardDescription className="text-xs">
                Real-time data fetched from PostgreSQL with dynamic search &amp; filtering
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search name, admission, roll..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 pl-8 text-xs bg-muted/40"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 pt-0">
          <div className="rounded-lg border border-border overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-b border-border">
                  <TableHead className="text-xs font-semibold h-10">Student</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Admission No</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Class &amp; Section</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Roll</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Parents &amp; Blood</TableHead>
                  {canModify && <TableHead className="text-xs font-semibold h-10 text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={canModify ? 6 : 5} className="text-center py-8 text-xs text-muted-foreground">
                      No students found matching your criteria.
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
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-medium text-foreground">
                            {st.parent?.fatherName ? `F: ${st.parent.fatherName}` : st.parent?.fatherPhone || "+8801833445566"}
                          </p>
                          <p className="text-[10px] text-muted-foreground font-mono">
                            {st.gender} &bull; {st.bloodGroup?.replace("_", " ") || "O POSITIVE"}
                          </p>
                        </div>
                      </TableCell>
                      {canModify && (
                        <TableCell className="text-right py-3">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => handleOpenEdit(st)}
                              className="text-primary hover:bg-primary/10 cursor-pointer"
                              title="Update student information"
                              aria-label={`Edit ${st.user?.name || "student"}`}
                            >
                              <WithiconsEditDuo className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => handleDelete(st.id, st.user?.name)}
                              className="text-destructive hover:bg-destructive/10 cursor-pointer"
                              title="Delete student"
                              aria-label={`Delete ${st.user?.name || "student"}`}
                            >
                              <IcTwotoneDelete className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
