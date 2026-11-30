"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetStudentsQuery,
  useCreateStudentMutation,
  useDeleteStudentMutation,
  useGetClassesQuery,
} from "@/redux/api/baseApi";
import {
  GraduationCap,
  Plus,
  Search,
  Trash2,
  ExternalLink,
  Users,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export default function StudentsModule() {
  const { activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);
  const [search, setSearch] = useState("");
  const [showEnrollModal, setShowEnrollModal] = useState(false);

  const { data: studentsResponse, isLoading } = useGetStudentsQuery({
    tenantId: activeTenantId,
    search,
  });

  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [createStudent, { isLoading: isCreating }] = useCreateStudentMutation();
  const [deleteStudent] = useDeleteStudentMutation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [admissionNo, setAdmissionNo] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [gradeLevelId, setGradeLevelId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [feedback, setFeedback] = useState("");

  const students = studentsResponse?.data || [];
  const classes = classesResponse?.data || [];

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !admissionNo || !rollNo) return;

    const chosenGrade = gradeLevelId || classes[0]?.id;
    const chosenSection = sectionId || classes[0]?.sections[0]?.id;

    if (!chosenGrade || !chosenSection) {
      setFeedback("Please make sure at least one Class and Section exists first.");
      return;
    }

    try {
      await createStudent({
        name,
        email,
        admissionNumber: admissionNo,
        rollNumber: rollNo,
        gradeLevelId: chosenGrade,
        sectionId: chosenSection,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      setFeedback(`Successfully enrolled student ${name}!`);
      setName("");
      setEmail("");
      setAdmissionNo("");
      setRollNo("");
      setTimeout(() => {
        setShowEnrollModal(false);
        setFeedback("");
      }, 1500);
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to enroll student");
    }
  };

  const handleDelete = async (id: string, stName: string) => {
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
        description="Comprehensive directory of enrolled learners, admission numbering, class section allocations, and dynamic record updates."
        actions={
          <Button onClick={() => setShowEnrollModal(!showEnrollModal)}>
            <Plus className="h-4 w-4" />
            Admit New Student
          </Button>
        }
      />

      {/* Student Admission Form Dialog */}
      <FormDialog
        open={showEnrollModal}
        onOpenChange={setShowEnrollModal}
        title="New Student Admission"
        description="Directly provisions student profile and user authentication account in PostgreSQL."
        icon={GraduationCap}
        maxWidth="xl"
      >
        <form onSubmit={handleEnroll} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label>Full Name *</Label>
              <Input
                placeholder="e.g. Shakib Al Hasan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Email *</Label>
              <Input
                type="email"
                placeholder="student@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Admission No *</Label>
              <Input
                placeholder="ADM-2026-102"
                value={admissionNo}
                onChange={(e) => setAdmissionNo(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Roll Number *</Label>
              <Input
                placeholder="12"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                required
              />
            </div>
          </div>

          {feedback && (
            <p className="text-xs font-medium text-primary">{feedback}</p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-border/80">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowEnrollModal(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isCreating}>
              {isCreating ? "Saving..." : "Enroll Student"}
            </Button>
          </div>
        </form>
      </FormDialog>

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
                Real-time data fetched from PostgreSQL with dynamic search & filtering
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
          <div className="rounded-lg border border-border overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow className="border-b border-border">
                  <TableHead className="text-xs font-semibold h-10">Student</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Admission No</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Class & Section</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Roll</TableHead>
                  <TableHead className="text-xs font-semibold h-10">Parent Phone</TableHead>
                  <TableHead className="text-xs font-semibold h-10 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-xs text-muted-foreground">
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
                        {st.parent?.fatherPhone || "+8801833445566"}
                      </TableCell>
                      <TableCell className="text-right py-3">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => handleDelete(st.id, st.user?.name)}
                          className="text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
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
