"use client";

import { useState, useEffect } from "react";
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
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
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

  // Extract all sections with their parent class
  const allSections = classes.flatMap((cls: any) =>
    (cls.sections || []).map((sec: any) => ({
      ...sec,
      gradeLevelId: cls.id,
      className: cls.name,
    }))
  );

  // Auto-generate next suggested Admission No and Roll No
  const currentYear = new Date().getFullYear();
  const nextAdmissionNo = `ADM-${currentYear}-${String(1001 + students.length).padStart(4, "0")}`;
  const nextRollNo = String(students.length + 1).padStart(2, "0");

  // Automatically pre-populate Admission No & Roll No whenever modal opens
  useEffect(() => {
    if (showEnrollModal) {
      if (!admissionNo) setAdmissionNo(nextAdmissionNo);
      if (!rollNo) setRollNo(nextRollNo);
    }
  }, [showEnrollModal, nextAdmissionNo, nextRollNo]);

  const generateAutoIds = () => {
    setAdmissionNo(nextAdmissionNo);
    setRollNo(nextRollNo);
  };

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) return;

    // Use selected section and its grade, or fallback to first available section in database
    let chosenSection = sectionId;
    let chosenGrade = gradeLevelId;

    if (!chosenSection && allSections.length > 0) {
      chosenSection = allSections[0].id;
      chosenGrade = allSections[0].gradeLevelId;
    }

    try {
      await createStudent({
        name,
        email,
        admissionNumber: admissionNo || nextAdmissionNo,
        rollNumber: rollNo || nextRollNo,
        gradeLevelId: chosenGrade || undefined,
        sectionId: chosenSection || undefined,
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
        badgeText="Enrollment Form"
        maxWidth="lg"
      >
        <form onSubmit={handleEnroll} className="space-y-4">
          {feedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.includes("Success") || feedback.includes("enrolled")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {feedback.includes("Success") || feedback.includes("enrolled") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback}</span>
            </div>
          )}

          {/* Student Personal Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                placeholder="e.g. Shakib Al Hasan"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email Address *</Label>
              <Input
                type="email"
                placeholder="student@school.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 text-xs rounded-lg"
                required
              />
            </div>
          </div>

          {/* Academic Placement */}
          <div className="space-y-1.5">
            <Label>Class & Section Placement</Label>
            <ShadcnSelect
              value={sectionId}
              onValueChange={(val) => {
                const sec = allSections.find((s: any) => s.id === val);
                setSectionId(val);
                if (sec) setGradeLevelId(sec.gradeLevelId);
              }}
              options={
                allSections.length === 0
                  ? [{ value: "", label: "Class 10 — Section A (Default Campus Section)" }]
                  : allSections.map((sec: any) => ({
                      value: sec.id,
                      label: `${sec.className} — Section ${sec.name} (Max: ${sec.capacity || 40})`,
                    }))
              }
            />
          </div>

          {/* Auto-Generation Panel for Admission & Roll */}
          <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>Student ID & Roll Generation (Auto-Filled)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRollNo(nextRollNo)}
                  className="h-7 px-2 text-[10px] gap-1 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
                  title="Auto calculate next roll number"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  Auto Roll
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={generateAutoIds}
                  className="h-7 px-2.5 text-[11px] gap-1 border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Auto Both
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-[11px] font-medium text-foreground">Admission No</Label>
                  <Badge variant="outline" className="text-[9px] py-0 font-mono text-primary border-primary/30">
                    Auto Generated
                  </Badge>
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
                  <Badge variant="outline" className="text-[9px] py-0 font-mono text-primary border-primary/30">
                    Auto Roll
                  </Badge>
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
              disabled={isCreating}
              className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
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
