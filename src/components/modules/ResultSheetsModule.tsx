"use client";

import { useState, useMemo } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import { TableBlockSkeleton } from "@/components/common/PageSkeletons";
import {
  useGetResultsQuery,
  useGetStudentsQuery,
  useCreateResultSheetMutation,
  useUpdateResultSheetMutation,
  useDeleteResultSheetMutation,
} from "@/redux/api/baseApi";
import {
  calculateGradeFromPercentage,
  calculateOverallGradeFromSubjects,
} from "@/lib/grading";
import {
  FileSpreadsheet,
  Plus,
  Search,
  Eye,
  Award,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  FileCheck2,
  GraduationCap,
  X,
  MoreVertical,
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { printResultSheet } from "@/lib/print-result-sheet";
import { downloadResultSheetPdf } from "@/lib/download-academic-pdf";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ShadcnSelect, FormSwitch } from "@/components/ui/form-field";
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
import { CreateExamModal } from "@/components/modules/CreateExamModal";

interface SubjectMarkInput {
  examScheduleId: string;
  selectedSubjectId?: string;
  subjectName: string;
  subjectCode: string;
  maxMarks: number;
  marksObtained: string;
  isCustom?: boolean;
  isTypingCustom?: boolean;
}

const LETTER_GRADE_OPTIONS = [
  { value: "A+", label: "A+ (5.00)" },
  { value: "A", label: "A (4.00)" },
  { value: "A-", label: "A- (3.50)" },
  { value: "B", label: "B (3.00)" },
  { value: "C", label: "C (2.00)" },
  { value: "D", label: "D (1.00)" },
  { value: "F", label: "F (0.00)" },
];

const GRADE_TO_POINT: Record<string, string> = {
  "A+": "5.00",
  A: "4.00",
  "A-": "3.50",
  B: "3.00",
  C: "2.00",
  D: "1.00",
  F: "0.00",
};

export default function ResultSheetsModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector(
    (state) => state.auth
  );

  const canCreateUpdate =
    activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "TEACHER";
  const canDelete = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const canManageExams = canDelete;
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";

  const { data: resultsResponse, isLoading } = useGetResultsQuery({
    tenantId: activeTenantId,
    email: isStudentOrParent && user?.email ? user.email : undefined,
  });

  const { data: studentsResponse } = useGetStudentsQuery(
    { tenantId: activeTenantId },
    { skip: isStudentOrParent }
  );

  const [createResultSheet, { isLoading: isCreating }] = useCreateResultSheetMutation();
  const [updateResultSheet, { isLoading: isUpdating }] = useUpdateResultSheetMutation();
  const [deleteResultSheet, { isLoading: isDeleting }] = useDeleteResultSheetMutation();

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [rollFilter, setRollFilter] = useState("");
  const [gradeFilter, setGradeFilter] = useState("ALL");
  const [examFilter, setExamFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);

  // Create / Edit Modal states
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingResult, setEditingResult] = useState<any | null>(null);
  const [modalClassFilter, setModalClassFilter] = useState("ALL");
  const [examGroupId, setExamGroupId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [totalMarks, setTotalMarks] = useState("");
  const [gpa, setGpa] = useState("5.00");
  const [letterGrade, setLetterGrade] = useState("A+");
  const [meritRank, setMeritRank] = useState("");
  const [attendanceRatio, setAttendanceRatio] = useState("");
  const [remarks, setRemarks] = useState("");
  const [isFinalized, setIsFinalized] = useState(true);
  const [subjectMarkInputs, setSubjectMarkInputs] = useState<SubjectMarkInput[]>([]);
  const [formFeedback, setFormFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // View / Print & Delete states
  const [viewingResult, setViewingResult] = useState<any | null>(null);
  const [deletingResult, setDeletingResult] = useState<any | null>(null);

  const reportCards: any[] = resultsResponse?.data || [];
  const examGroups: any[] = resultsResponse?.examGroups || [];
  const allSubjects: any[] = resultsResponse?.subjects || [];
  const gradeLevels: any[] = resultsResponse?.classes || [];
  const students: any[] = studentsResponse?.data || [];

  const filteredModalStudents = useMemo(() => {
    if (modalClassFilter === "ALL") return students;
    return students.filter((s) => s.gradeLevelId === modalClassFilter);
  }, [students, modalClassFilter]);

  const selectedStudentObj = useMemo(
    () => students.find((s) => s.id === studentId) || editingResult?.student || null,
    [students, studentId, editingResult]
  );

  const classSubjectOptions = useMemo(() => {
    const gradeId = selectedStudentObj?.gradeLevelId;
    if (!gradeId) return [];

    const activeGroup = examGroups.find((g) => g.id === examGroupId);
    const list: Array<{
      id: string;
      name: string;
      code: string;
      examScheduleId: string;
      maxMarks: number;
    }> = [];
    const seenNames = new Set<string>();

    for (const sch of activeGroup?.schedules || []) {
      if (sch.gradeLevelId !== gradeId) continue;
      const name = (sch.subject?.name || "").trim();
      if (!name || seenNames.has(name.toLowerCase())) continue;
      seenNames.add(name.toLowerCase());
      list.push({
        id: sch.subject?.id || sch.subjectId || sch.id,
        name,
        code: sch.subject?.code || "SUB",
        examScheduleId: sch.id,
        maxMarks: Number(sch.totalMarks || 100),
      });
    }

    for (const sub of allSubjects) {
      if (gradeId && sub.gradeLevelId !== gradeId) continue;
      const name = (sub.name || "").trim();
      if (!name || seenNames.has(name.toLowerCase())) continue;
      seenNames.add(name.toLowerCase());
      list.push({
        id: sub.id,
        name,
        code: sub.code || "SUB",
        examScheduleId: "",
        maxMarks: 100,
      });
    }

    return list;
  }, [selectedStudentObj, examGroups, examGroupId, allSubjects]);

  const filteredResults = useMemo(() => {
    return reportCards.filter((rc) => {
      if (examFilter !== "ALL" && rc.examGroupId !== examFilter) return false;
      if (classFilter !== "ALL" && rc.student?.gradeLevelId !== classFilter) return false;
      if (gradeFilter !== "ALL" && rc.letterGrade !== gradeFilter) return false;
      if (statusFilter === "FINALIZED" && !rc.isFinalized) return false;
      if (statusFilter === "DRAFT" && rc.isFinalized) return false;

      if (rollFilter.trim()) {
        const rf = rollFilter.trim().toLowerCase();
        const roll = (rc.student?.rollNumber || "").toLowerCase();
        if (!roll.includes(rf)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const name = rc.student?.user?.name?.toLowerCase() || "";
        const email = rc.student?.user?.email?.toLowerCase() || "";
        const roll = rc.student?.rollNumber?.toLowerCase() || "";
        const adm = rc.student?.admissionNumber?.toLowerCase() || "";
        const exam = rc.examGroup?.name?.toLowerCase() || "";
        const cls = rc.student?.gradeLevel?.name?.toLowerCase() || "";
        const sec = rc.student?.section?.name?.toLowerCase() || "";
        const grade = rc.letterGrade?.toLowerCase() || "";
        return (
          name.includes(q) ||
          email.includes(q) ||
          roll.includes(q) ||
          adm.includes(q) ||
          exam.includes(q) ||
          cls.includes(q) ||
          sec.includes(q) ||
          grade.includes(q)
        );
      }
      return true;
    });
  }, [reportCards, examFilter, classFilter, gradeFilter, statusFilter, rollFilter, searchQuery]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(rollFilter.trim()) ||
    classFilter !== "ALL" ||
    gradeFilter !== "ALL" ||
    examFilter !== "ALL" ||
    statusFilter !== "ALL";

  const clearAllFilters = () => {
    setSearchQuery("");
    setClassFilter("ALL");
    setRollFilter("");
    setGradeFilter("ALL");
    setExamFilter("ALL");
    setStatusFilter("ALL");
  };

  // Metrics
  const totalCount = reportCards.length;
  const finalizedCount = reportCards.filter((r) => r.isFinalized).length;
  const avgGpa =
    totalCount > 0
      ? (reportCards.reduce((sum, r) => sum + Number(r.gpa || 0), 0) / totalCount).toFixed(2)
      : "0.00";
  const passCount = reportCards.filter((r) => r.letterGrade !== "F").length;
  const passRate = totalCount > 0 ? Math.round((passCount / totalCount) * 100) : 100;

  const populateSubjectInputs = (
    selectedExamId: string,
    selectedStudId: string,
    existingMarks: any[] = []
  ) => {
    if (!selectedStudId) {
      setSubjectMarkInputs([]);
      return;
    }

    const group = examGroups.find((g) => g.id === selectedExamId);
    const student =
      students.find((s) => s.id === selectedStudId) ||
      reportCards.find((r) => r.studentId === selectedStudId)?.student;
    const gradeLevelId = student?.gradeLevelId;

    if (!gradeLevelId) {
      setSubjectMarkInputs([]);
      return;
    }

    const matchingSchedules = (group?.schedules || []).filter(
      (s: any) => s.gradeLevelId === gradeLevelId
    );
    const classSubjects = allSubjects.filter((sub: any) => sub.gradeLevelId === gradeLevelId);

    const merged: SubjectMarkInput[] = [];
    const seenSubjectIds = new Set<string>();
    const seenSubjectNames = new Set<string>();

    // 1. Add all scheduled exam papers for the student's class
    for (const sch of matchingSchedules) {
      const subId = sch.subjectId || sch.subject?.id;
      const subName = (sch.subject?.name || "Subject").trim();
      const foundMark = existingMarks.find((m: any) => m.examScheduleId === sch.id);
      if (subId) seenSubjectIds.add(subId);
      seenSubjectNames.add(subName.toLowerCase());
      merged.push({
        examScheduleId: sch.id,
        subjectName: subName,
        subjectCode: sch.subject?.code || "SUB",
        maxMarks: Number(sch.totalMarks || 100),
        marksObtained: foundMark ? String(Number(foundMark.marksObtained)) : "",
      });
    }

    // 2. Include any remaining subjects registered for that student's class
    for (const sub of classSubjects) {
      if (seenSubjectIds.has(sub.id) || seenSubjectNames.has(sub.name.trim().toLowerCase())) {
        continue;
      }
      seenSubjectIds.add(sub.id);
      seenSubjectNames.add(sub.name.trim().toLowerCase());
      merged.push({
        examScheduleId: "",
        subjectName: sub.name,
        subjectCode: sub.code || "SUB",
        maxMarks: 100,
        marksObtained: "",
      });
    }

    if (merged.length > 0) {
      setSubjectMarkInputs(merged);
      const hasFilled = merged.some((m) => m.marksObtained !== "");
      if (hasFilled) recalculateTotalsFromSubjects(merged);
      return;
    }

    const defaultSubjects = ["Bangla", "English", "Mathematics", "Science", "ICT"];
    setSubjectMarkInputs(
      defaultSubjects.map((name, idx) => ({
        examScheduleId: "",
        subjectName: name,
        subjectCode: `SUB-${idx + 1}`,
        maxMarks: 100,
        marksObtained: "",
      }))
    );
  };

  const recalculateTotalsFromSubjects = (items: SubjectMarkInput[]) => {
    const filled = items.filter((i) => i.marksObtained !== "" && !isNaN(Number(i.marksObtained)));
    if (filled.length === 0) return;

    const computed = calculateOverallGradeFromSubjects(
      filled.map((i) => ({
        obtained: Number(i.marksObtained),
        max: i.maxMarks || 100,
      }))
    );

    setTotalMarks(String(computed.totalMarks));
    setGpa(computed.gpa.toFixed(2));
    setLetterGrade(computed.letterGrade);
  };

  const openCreateModal = () => {
    const defaultExamId = examGroups[0]?.id || "";
    const availableStudent =
      students.find(
        (s) => !reportCards.some((r) => r.examGroupId === defaultExamId && r.studentId === s.id)
      ) || students[0];
    const defaultStudentId = availableStudent?.id || "";
    setEditingResult(null);
    setModalClassFilter("ALL");
    setExamGroupId(defaultExamId);
    setStudentId(defaultStudentId);
    setTotalMarks("");
    setGpa("5.00");
    setLetterGrade("A+");
    setMeritRank("");
    setAttendanceRatio("88/90 days");
    setRemarks("Passed with consistent academic progress.");
    setIsFinalized(true);
    setFormFeedback(null);
    populateSubjectInputs(defaultExamId, defaultStudentId);
    setShowFormModal(true);
  };

  const openEditModal = (rc: any) => {
    setEditingResult(rc);
    setModalClassFilter(rc.student?.gradeLevelId || "ALL");
    setExamGroupId(rc.examGroupId);
    setStudentId(rc.studentId);
    setTotalMarks(String(Number(rc.totalMarks)));
    setGpa(Number(rc.gpa).toFixed(2));
    setLetterGrade(rc.letterGrade || "A+");
    setMeritRank(rc.meritRank ? String(rc.meritRank) : "");
    setAttendanceRatio(rc.attendanceRatio || "");
    setRemarks(rc.remarks || "");
    setIsFinalized(Boolean(rc.isFinalized));
    setFormFeedback(null);

    const existingMarks = (rc.student?.examMarks || []).filter(
      (m: any) => m.examSchedule?.examGroupId === rc.examGroupId
    );
    populateSubjectInputs(rc.examGroupId, rc.studentId, existingMarks);
    setShowFormModal(true);
  };

  const handleModalClassFilterChange = (nextClassId: string) => {
    setModalClassFilter(nextClassId);
    const matchingStudents =
      nextClassId === "ALL"
        ? students
        : students.filter((s) => s.gradeLevelId === nextClassId);
    const nextStud =
      matchingStudents.find((s) => s.id === studentId) || matchingStudents[0] || null;
    const nextStudId = nextStud?.id || "";
    setStudentId(nextStudId);
    if (nextStudId) {
      const matchingExisting = reportCards.find(
        (r) => r.examGroupId === examGroupId && r.studentId === nextStudId
      );
      const existingMarks = (matchingExisting?.student?.examMarks || []).filter(
        (m: any) => m.examSchedule?.examGroupId === examGroupId
      );
      populateSubjectInputs(examGroupId, nextStudId, existingMarks);
    } else {
      setSubjectMarkInputs([]);
    }
  };

  const handleSubjectMarkChange = (index: number, val: string) => {
    const updated = subjectMarkInputs.map((item, idx) =>
      idx === index ? { ...item, marksObtained: val } : item
    );
    setSubjectMarkInputs(updated);
    recalculateTotalsFromSubjects(updated);
  };

  const handleAddCustomSubject = () => {
    setSubjectMarkInputs((prev) => [
      ...prev,
      {
        examScheduleId: "",
        selectedSubjectId: "",
        subjectName: "",
        subjectCode: `SUB-${prev.length + 1}`,
        maxMarks: 100,
        marksObtained: "",
        isCustom: true,
        isTypingCustom: false,
      },
    ]);
  };

  const handleSelectRowSubject = (index: number, value: string) => {
    if (value === "__CUSTOM__") {
      setSubjectMarkInputs((prev) =>
        prev.map((item, idx) =>
          idx === index
            ? {
                ...item,
                selectedSubjectId: "",
                examScheduleId: "",
                subjectName: "",
                isTypingCustom: true,
              }
            : item
        )
      );
      return;
    }

    const picked = classSubjectOptions.find((opt) => opt.id === value);
    if (!picked) return;

    const updated = subjectMarkInputs.map((item, idx) =>
      idx === index
        ? {
            ...item,
            selectedSubjectId: picked.id,
            examScheduleId: picked.examScheduleId,
            subjectName: picked.name,
            subjectCode: picked.code,
            maxMarks: picked.maxMarks,
            isTypingCustom: false,
          }
        : item
    );
    setSubjectMarkInputs(updated);
    recalculateTotalsFromSubjects(updated);
  };

  const handleCustomSubjectFieldChange = (
    index: number,
    field: "subjectName" | "maxMarks",
    value: string
  ) => {
    const updated = subjectMarkInputs.map((item, idx) =>
      idx === index
        ? {
            ...item,
            [field]: field === "maxMarks" ? Math.max(1, Number(value) || 100) : value,
          }
        : item
    );
    setSubjectMarkInputs(updated);
    recalculateTotalsFromSubjects(updated);
  };

  const handleRemoveSubjectRow = (index: number) => {
    const updated = subjectMarkInputs.filter((_, idx) => idx !== index);
    setSubjectMarkInputs(updated);
    recalculateTotalsFromSubjects(updated);
  };

  const hasStudentsForSelection =
    Boolean(editingResult) || (filteredModalStudents.length > 0 && Boolean(studentId));
  const selectedModalClassName =
    modalClassFilter === "ALL"
      ? "any class"
      : gradeLevels.find((g) => g.id === modalClassFilter)?.name || "this class";

  const handleExamOrStudentChange = (nextExamId: string, nextStudentId: string) => {
    setExamGroupId(nextExamId);
    setStudentId(nextStudentId);
    setFormFeedback(null);
    if (!nextStudentId) {
      setSubjectMarkInputs([]);
      return;
    }
    const matchingExisting = reportCards.find(
      (r) => r.examGroupId === nextExamId && r.studentId === nextStudentId
    );
    const existingMarks = (matchingExisting?.student?.examMarks || []).filter(
      (m: any) => m.examSchedule?.examGroupId === nextExamId
    );
    populateSubjectInputs(nextExamId, nextStudentId, existingMarks);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);

    if (!editingResult && filteredModalStudents.length === 0) {
      setFormFeedback({
        type: "error",
        text: `Cannot create result sheet: no students enrolled in ${selectedModalClassName}.`,
      });
      return;
    }

    if (!examGroupId || !studentId) {
      setFormFeedback({ type: "error", text: "Please select both an Exam Term and a Student." });
      return;
    }

    const payload = {
      ...(editingResult ? { id: editingResult.id } : { examGroupId, studentId }),
      totalMarks: totalMarks === "" ? undefined : Number(totalMarks),
      gpa: gpa === "" ? undefined : Number(gpa),
      letterGrade,
      meritRank: meritRank === "" ? null : Number(meritRank),
      attendanceRatio,
      remarks,
      isFinalized,
      subjectMarks: subjectMarkInputs
        .filter((s) => s.marksObtained !== "" && (s.examScheduleId || s.subjectName.trim()))
        .map((s) => ({
          examScheduleId: s.examScheduleId || undefined,
          subjectName: s.subjectName.trim() || undefined,
          subjectCode: s.subjectCode || undefined,
          maxMarks: s.maxMarks || 100,
          marksObtained: Number(s.marksObtained),
        })),
      tenantId: activeTenantId || "ideal-school",
    };

    try {
      const res = editingResult
        ? await updateResultSheet(payload).unwrap()
        : await createResultSheet(payload).unwrap();

      setFormFeedback({
        type: "success",
        text: res?.message || (editingResult ? "Result sheet updated!" : "Result sheet created!"),
      });
      setTimeout(() => {
        setShowFormModal(false);
        setFormFeedback(null);
      }, 900);
    } catch (err: any) {
      setFormFeedback({
        type: "error",
        text: err?.data?.message || "Failed to save result sheet.",
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingResult) return;
    try {
      await deleteResultSheet({ id: deletingResult.id }).unwrap();
      setDeletingResult(null);
    } catch {
      setDeletingResult(null);
    }
  };

  const getViewingSubjectMarks = (rc: any) => {
    if (!rc?.student?.examMarks) return [];
    return rc.student.examMarks.filter(
      (m: any) => m.examSchedule?.examGroupId === rc.examGroupId
    );
  };

  const handlePrintResultSheet = (rc: any) => {
    if (!rc) return;
    printResultSheet(
      rc,
      getViewingSubjectMarks(rc),
      activeTenantName || "Ideal International School"
    );
  };

  const handleDownloadResultSheetPdf = (rc: any) => {
    if (!rc) return;
    downloadResultSheetPdf(
      rc,
      getViewingSubjectMarks(rc),
      activeTenantName || "Ideal International School"
    );
    toast.success("Result sheet PDF downloaded!");
  };

  const subjectSummary = useMemo(() => {
    const filled = subjectMarkInputs.filter(
      (i) => i.marksObtained !== "" && !isNaN(Number(i.marksObtained))
    );
    const totalObtained = filled.reduce((acc, i) => acc + Number(i.marksObtained), 0);
    const totalMax = filled.reduce((acc, i) => acc + (i.maxMarks || 100), 0);
    const percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
    return {
      filledCount: filled.length,
      totalCount: subjectMarkInputs.length,
      totalObtained,
      totalMax,
      percentage,
    };
  }, [subjectMarkInputs]);

  const quickRemarks = [
    "Excellent performance with consistent academic merit.",
    "Good progress this term; keep up the steady effort.",
    "Satisfactory result; encouraged to practice core subjects further.",
  ];

  const isSaving = isCreating || isUpdating;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Academic Transcripts"
        badgeSubtext={activeTenantName}
        title="Result Sheets & Marksheet Management"
        description={
          isStudentOrParent
            ? "View your published examination result sheets, GPA standings, and subject-wise marksheets."
            : "Create, update, publish, and manage student examination result sheets and GPA transcripts."
        }
        actions={
          canCreateUpdate ? (
            <div className="flex flex-wrap items-center gap-2">
              {canManageExams && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCreateExamModal(true)}
                  className="h-9 px-3.5 text-xs font-semibold gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="h-4 w-4 text-primary" />
                  Create Exam
                </Button>
              )}
              <Button
                size="sm"
                onClick={openCreateModal}
                className="h-9 px-3.5 text-xs font-semibold gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Create Result Sheet
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Result Sheets"
          value={totalCount.toString()}
          description="Generated student transcripts"
          icon={FileSpreadsheet}
        />
        <MetricCard
          title="Published / Finalized"
          value={finalizedCount.toString()}
          description="Official finalized report cards"
          icon={FileCheck2}
        />
        <MetricCard
          title="Institutional Mean GPA"
          value={avgGpa}
          description="Cumulative grade point average"
          icon={Award}
        />
        <MetricCard
          title="Overall Pass Rate"
          value={`${passRate}%`}
          description="Qualified across active terms"
          icon={TrendingUp}
        />
      </div>

      {/* Filters & Table Card */}
      <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
        <CardHeader className="pb-4 border-b border-border space-y-3.5 bg-card">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Student Result Sheets Directory
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                {canDelete
                  ? "Full Admin access: create, view, update, and delete student result sheets."
                  : canCreateUpdate
                  ? "Faculty access: create and update result sheets (deletion restricted to Admins)."
                  : "Read-only transcript access for your enrolled student record."}
              </CardDescription>
            </div>

            {/* Quick Status Segmented Pills */}
            <div className="inline-flex items-center p-1 rounded-lg bg-muted/60 border border-border self-start md:self-auto">
              {[
                { key: "ALL", label: `All (${totalCount})` },
                { key: "FINALIZED", label: `Published (${finalizedCount})` },
                { key: "DRAFT", label: `Drafts (${totalCount - finalizedCount})` },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStatusFilter(pill.key)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                    statusFilter === pill.key
                      ? "bg-card text-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sleek Single-Strip Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search by student name, roll, ID, or grade..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-8 text-xs rounded-lg bg-background"
              />
            </div>

            <Input
              placeholder="Roll #"
              value={rollFilter}
              onChange={(e) => setRollFilter(e.target.value)}
              className="h-9 w-24 text-xs rounded-lg bg-background"
              title="Filter by Roll Number"
            />

            <div className="w-36">
              <ShadcnSelect
                value={classFilter}
                onValueChange={setClassFilter}
                options={[
                  { value: "ALL", label: "All Classes" },
                  ...gradeLevels.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>

            <div className="w-48">
              <ShadcnSelect
                value={examFilter}
                onValueChange={setExamFilter}
                options={[
                  { value: "ALL", label: "All Exam Terms" },
                  ...examGroups.map((g) => ({ value: g.id, label: g.name })),
                ]}
              />
            </div>

            <div className="w-28">
              <ShadcnSelect
                value={gradeFilter}
                onValueChange={setGradeFilter}
                options={[
                  { value: "ALL", label: "All Grades" },
                  ...LETTER_GRADE_OPTIONS.map((g) => ({
                    value: g.value,
                    label: `Grade ${g.value}`,
                  })),
                ]}
              />
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearAllFilters}
                className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <TableBlockSkeleton rows={5} columns={6} hasAvatar />
          ) : filteredResults.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">No Result Sheets Found</p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {hasActiveFilters
                    ? "Try clearing or adjusting your active search, class, or roll filters."
                    : canCreateUpdate
                    ? "Click 'Create Result Sheet' to generate or record a student's examination marksheet."
                    : "No result sheets have been published for your account yet."}
                </p>
              </div>
              {hasActiveFilters ? (
                <Button size="sm" variant="outline" onClick={clearAllFilters} className="h-8 text-xs gap-1.5 cursor-pointer">
                  <X className="h-3.5 w-3.5" />
                  Reset Filters
                </Button>
              ) : (
                canCreateUpdate && (
                  <Button size="sm" onClick={openCreateModal} className="h-8 text-xs gap-1.5 cursor-pointer">
                    <Plus className="h-3.5 w-3.5" />
                    Create First Result Sheet
                  </Button>
                )
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs font-semibold text-muted-foreground pl-5 w-[74px] text-center">
                      Actions
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Student &amp; Class</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Exam Term</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">Marks &amp; Rank</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">GPA &amp; Grade</TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground pr-5">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredResults.map((rc) => {
                    const studentName = rc.student?.user?.name || "Student";
                    const initials = studentName
                      .split(" ")
                      .map((p: string) => p[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    const subCount = getViewingSubjectMarks(rc).length;
                    const isMenuOpen = openActionRowId === rc.id;

                    return (
                      <TableRow key={rc.id} className="border-b border-border/50 hover:bg-muted/25 transition-colors">
                        <TableCell className="pl-5 text-center">
                          <Popover
                            open={isMenuOpen}
                            onOpenChange={(open) => setOpenActionRowId(open ? rc.id : null)}
                          >
                            <PopoverTrigger
                              render={
                                <button
                                  type="button"
                                  aria-label={`Actions for ${studentName}`}
                                  title="Result sheet actions"
                                  className={cn(
                                    "h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs mx-auto",
                                    isMenuOpen
                                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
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
                              className="w-64 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                            >
                              <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                    Result Sheet Actions
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                  >
                                    Roll {rc.student?.rollNumber || "-"}
                                  </Badge>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-foreground truncate">
                                    {studentName}
                                  </p>
                                  <Badge
                                    variant={rc.letterGrade === "F" ? "destructive" : "success"}
                                    className="text-[9px] px-1.5 py-0 font-bold shrink-0"
                                  >
                                    {rc.letterGrade} ({Number(rc.gpa).toFixed(2)})
                                  </Badge>
                                </div>
                              </div>

                              <div className="p-1.5 space-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    setViewingResult(rc);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                                    <Eye className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      View Result Sheet
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Inspect transcript, rank &amp; remarks
                                    </p>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    handleDownloadResultSheetPdf(rc);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-2/12 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-chart-2/15 text-chart-2 flex items-center justify-center shrink-0">
                                    <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      Download PDF
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Save official A4 PDF result sheet
                                    </p>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenActionRowId(null);
                                    handlePrintResultSheet(rc);
                                  }}
                                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-3/10 transition-colors cursor-pointer"
                                >
                                  <div className="h-7 w-7 rounded-lg bg-chart-3/12 text-chart-3 flex items-center justify-center shrink-0">
                                    <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-foreground">
                                      Print Result Sheet
                                    </p>
                                    <p className="text-[10px] text-muted-foreground truncate">
                                      Open clean A4 print view
                                    </p>
                                  </div>
                                </button>

                                {canCreateUpdate && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionRowId(null);
                                      openEditModal(rc);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-5/10 transition-colors cursor-pointer"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-chart-5/12 flex items-center justify-center shrink-0">
                                      <WithiconsEditDuo className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-foreground">
                                        Edit Result &amp; Marks
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Modify subject scores &amp; publish status
                                      </p>
                                    </div>
                                  </button>
                                )}

                                {canDelete && (
                                  <div className="pt-1.5 mt-1 border-t border-border/70">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionRowId(null);
                                        setDeletingResult(rc);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0">
                                        <IcTwotoneDelete className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-destructive">
                                          Delete Result Sheet
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Permanently remove report card
                                        </p>
                                      </div>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-bold text-[11px] flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-xs text-foreground truncate">
                                {studentName}
                              </div>
                              <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-foreground/80">
                                  {rc.student?.gradeLevel?.name || "Class"}
                                  {rc.student?.section?.name ? ` • ${rc.student.section.name}` : ""}
                                </span>
                                <span>•</span>
                                <span className="">Roll {rc.student?.rollNumber || "-"}</span>
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs font-medium text-foreground">
                            {rc.examGroup?.name || "Examination"}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {subCount > 0 ? `${subCount} subject(s) graded` : "Summary score"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-foreground">
                              {Number(rc.totalMarks).toFixed(0)}
                            </span>
                            {rc.meritRank && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                Rank #{rc.meritRank}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={rc.letterGrade === "F" ? "destructive" : "success"}
                              className="text-[10px] font-bold min-w-7 justify-center"
                            >
                              {rc.letterGrade}
                            </Badge>
                            <span className="text-xs font-semibold text-foreground">
                              {Number(rc.gpa).toFixed(2)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="pr-5">
                          <Badge
                            variant={rc.isFinalized ? "success" : "warning"}
                            className="text-[10px]"
                          >
                            {rc.isFinalized ? "Published" : "Draft"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Result Sheet Modal */}
      <FormDialog
        open={showFormModal}
        onOpenChange={setShowFormModal}
        title={editingResult ? "Update Student Result Sheet" : "Create New Result Sheet"}
        description="Select a student to load all class-wise subjects automatically, enter marks, and publish."
        icon={FileSpreadsheet}
        maxWidth="2xl"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowFormModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="result-sheet-form"
              disabled={isSaving || !hasStudentsForSelection}
              title={
                !hasStudentsForSelection
                  ? `No students enrolled in ${selectedModalClassName}`
                  : undefined
              }
              className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving
                ? "Saving..."
                : editingResult
                ? "Update Result Sheet"
                : "Create Result Sheet"}
            </Button>
          </div>
        }
      >
        <form id="result-sheet-form" onSubmit={handleSubmitForm} className="space-y-4">
          {formFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                formFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}
            >
              {formFeedback.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{formFeedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Exam Term *</Label>
                {canManageExams && !editingResult && (
                  <button
                    type="button"
                    onClick={() => setShowCreateExamModal(true)}
                    className="text-[11px] font-semibold text-primary hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    New Exam
                  </button>
                )}
              </div>
              <ShadcnSelect
                value={examGroupId}
                onValueChange={(val) => handleExamOrStudentChange(val, studentId)}
                disabled={Boolean(editingResult)}
                placeholder="Select exam term"
                options={examGroups.map((g) => ({
                  value: g.id,
                  label: g.name,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Filter by Class</Label>
              <ShadcnSelect
                value={modalClassFilter}
                onValueChange={handleModalClassFilterChange}
                disabled={Boolean(editingResult)}
                placeholder="All Classes"
                options={[
                  { value: "ALL", label: "All Classes" },
                  ...gradeLevels.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Student *</Label>
              <ShadcnSelect
                value={studentId}
                onValueChange={(val) => handleExamOrStudentChange(examGroupId, val)}
                disabled={Boolean(editingResult) || filteredModalStudents.length === 0}
                placeholder={
                  filteredModalStudents.length === 0
                    ? "No students in class"
                    : "Select student"
                }
                options={filteredModalStudents.map((s) => ({
                  value: s.id,
                  label: `${s.user?.name || "Student"} (Roll: ${s.rollNumber} • ${s.gradeLevel?.name || "Class"})`,
                }))}
              />
            </div>
          </div>

          {!editingResult && filteredModalStudents.length === 0 && (
            <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                No students are enrolled in <strong>{selectedModalClassName}</strong>. Result sheet creation is disabled until a student is admitted to this class.
              </span>
            </div>
          )}

          {selectedStudentObj && (
            <div className="px-3.5 py-2.5 rounded-lg border border-primary/20 bg-primary/5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary shrink-0" />
                <span className="font-semibold text-foreground">
                  {selectedStudentObj.user?.name}
                </span>
                <span className="text-muted-foreground">
                  • {selectedStudentObj.gradeLevel?.name || "Class"}
                  {selectedStudentObj.section?.name
                    ? ` (${selectedStudentObj.section.name})`
                    : ""}
                </span>
              </div>
              <div className="text-[11px] text-muted-foreground">
                Roll: <span className="text-foreground font-semibold">{selectedStudentObj.rollNumber}</span> • ID:{" "}
                {selectedStudentObj.admissionNumber}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-border bg-muted/20 overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-border/80 bg-muted/30 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label className="text-xs font-semibold text-foreground">
                  Class-Wise Subject Marks Entry
                </Label>
                {selectedStudentObj?.gradeLevel?.name && (
                  <Badge variant="info" className="text-[10px] font-semibold">
                    {selectedStudentObj.gradeLevel.name} ({subjectMarkInputs.length} Subjects)
                  </Badge>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCustomSubject}
                disabled={!hasStudentsForSelection}
                className="h-7 px-2.5 text-[11px] font-medium gap-1 bg-card cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Plus className="h-3 w-3" />
                Add Subject
              </Button>
            </div>

            {subjectMarkInputs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-5 text-center">
                Select a student or click &ldquo;+ Add Subject&rdquo; to enter subject marks.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-3.5 py-1.5 bg-muted/20 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <div className="col-span-5">Subject</div>
                  <div className="col-span-2 text-right">Max</div>
                  <div className="col-span-2 text-right">Marks</div>
                  <div className="col-span-2 text-center">Grade</div>
                  <div className="col-span-1 text-right"></div>
                </div>
                {subjectMarkInputs.map((sub, idx) => {
                  const hasScore = sub.marksObtained !== "" && !isNaN(Number(sub.marksObtained));
                  const pct =
                    hasScore && sub.maxMarks > 0
                      ? (Number(sub.marksObtained) / sub.maxMarks) * 100
                      : 0;
                  const subGrade = hasScore ? calculateGradeFromPercentage(pct) : null;

                  return (
                    <div
                      key={`${sub.examScheduleId || "custom"}-${idx}`}
                      className="grid grid-cols-12 items-center gap-2 px-3.5 py-2 bg-card/70 hover:bg-muted/20 transition-colors"
                    >
                      <div className="col-span-12 sm:col-span-5 min-w-0">
                        {sub.isCustom ? (
                          sub.isTypingCustom ? (
                            <div className="flex items-center gap-1.5">
                              <Input
                                placeholder="New subject name (e.g. Chemistry)"
                                value={sub.subjectName}
                                onChange={(e) =>
                                  handleCustomSubjectFieldChange(idx, "subjectName", e.target.value)
                                }
                                className="h-8 text-xs flex-1"
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setSubjectMarkInputs((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? { ...item, isTypingCustom: false, subjectName: "" }
                                        : item
                                    )
                                  )
                                }
                                title="Choose from class subjects"
                                className="h-8 px-2 text-[10px] shrink-0 cursor-pointer"
                              >
                                List
                              </Button>
                            </div>
                          ) : (
                            <ShadcnSelect
                              value={sub.selectedSubjectId || ""}
                              onValueChange={(val) => handleSelectRowSubject(idx, val)}
                              placeholder={`Select ${selectedStudentObj?.gradeLevel?.name || "class"} subject...`}
                              options={[
                                ...classSubjectOptions.map((opt) => {
                                  const alreadyAdded = subjectMarkInputs.some(
                                    (other, otherIdx) =>
                                      otherIdx !== idx &&
                                      other.subjectName.trim().toLowerCase() ===
                                        opt.name.toLowerCase()
                                  );
                                  return {
                                    value: opt.id,
                                    label: alreadyAdded
                                      ? `${opt.name} (${opt.code}) — Added`
                                      : `${opt.name} (${opt.code})`,
                                    disabled: alreadyAdded,
                                  };
                                }),
                                {
                                  value: "__CUSTOM__",
                                  label: "+ Type Custom Subject Name...",
                                },
                              ]}
                            />
                          )
                        ) : (
                          <div className="flex items-center justify-between sm:block">
                            <span className="text-xs font-semibold text-foreground truncate block">
                              {sub.subjectName}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {sub.subjectCode}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="col-span-3 sm:col-span-2 flex justify-end">
                        {sub.isCustom ? (
                          <Input
                            type="number"
                            min={1}
                            placeholder="100"
                            title="Maximum Marks"
                            value={sub.maxMarks}
                            onChange={(e) =>
                              handleCustomSubjectFieldChange(idx, "maxMarks", e.target.value)
                            }
                            className="h-8 w-full text-xs text-right"
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            {sub.maxMarks}
                          </span>
                        )}
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <Input
                          type="number"
                          min={0}
                          max={sub.maxMarks}
                          step="0.5"
                          placeholder={`0-${sub.maxMarks}`}
                          value={sub.marksObtained}
                          onChange={(e) => handleSubjectMarkChange(idx, e.target.value)}
                          className="h-8 w-full text-xs text-right"
                        />
                      </div>

                      <div className="col-span-3 sm:col-span-2 flex justify-center">
                        {subGrade ? (
                          <Badge
                            variant={subGrade.gradePoint === 0 ? "destructive" : "success"}
                            className="text-[10px] px-2 justify-center"
                          >
                            {subGrade.letterGrade} ({subGrade.gradePoint.toFixed(1)})
                          </Badge>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">--</span>
                        )}
                      </div>

                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveSubjectRow(idx)}
                          title="Remove subject row"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {subjectSummary.filledCount > 0 && (
              <div className="px-3.5 py-2 border-t border-border/80 bg-muted/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-muted-foreground">
                  Graded:{" "}
                  <strong className="text-foreground">
                    {subjectSummary.filledCount}/{subjectSummary.totalCount}
                  </strong>{" "}
                  subjects
                </span>
                <div className="flex items-center gap-3">
                  <span>
                    Score:{" "}
                    <strong className="text-foreground">
                      {subjectSummary.totalObtained}/{subjectSummary.totalMax}
                    </strong>{" "}
                    ({subjectSummary.percentage}%)
                  </span>
                  <span>
                    GPA: <strong className="text-primary">{gpa}</strong> ({letterGrade})
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label>Total Marks *</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="e.g. 460"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                className="h-9 text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Letter Grade *</Label>
              <ShadcnSelect
                value={letterGrade}
                onValueChange={(val) => {
                  setLetterGrade(val);
                  if (GRADE_TO_POINT[val]) setGpa(GRADE_TO_POINT[val]);
                }}
                options={LETTER_GRADE_OPTIONS}
              />
            </div>

            <div className="space-y-1.5">
              <Label>GPA (0.00 - 5.00) *</Label>
              <Input
                type="number"
                step="0.01"
                min={0}
                max={5}
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                className="h-9 text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Merit Rank</Label>
              <Input
                type="number"
                min={1}
                placeholder="e.g. 1"
                value={meritRank}
                onChange={(e) => setMeritRank(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label>Attendance Standing</Label>
              <Input
                placeholder="e.g. 88/90 days"
                value={attendanceRatio}
                onChange={(e) => setAttendanceRatio(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex items-end">
              <FormSwitch
                label="Finalize & Publish Result"
                description="Make this official marksheet visible in student portal"
                checked={isFinalized}
                onCheckedChange={setIsFinalized}
                className="w-full py-2"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Teacher / Principal Remarks</Label>
              <div className="flex flex-wrap gap-1">
                {quickRemarks.map((preset, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setRemarks(preset)}
                    className="text-[10px] px-2 py-0.5 rounded-full border border-border bg-muted/50 hover:bg-primary/10 hover:border-primary/30 text-muted-foreground hover:text-primary transition-colors cursor-pointer"
                  >
                    + {preset.split(" ").slice(0, 2).join(" ")}...
                  </button>
                ))}
              </div>
            </div>
            <Textarea
              rows={2}
              placeholder="Academic performance evaluation comments..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="text-xs resize-none"
            />
          </div>
        </form>
      </FormDialog>

      {/* View / Print Result Sheet Dialog */}
      <FormDialog
        open={Boolean(viewingResult)}
        onOpenChange={(open) => !open && setViewingResult(null)}
        title="Official Academic Result Sheet"
        description={viewingResult?.examGroup?.name || "Examination Transcript"}
        icon={GraduationCap}
        badgeText={viewingResult?.isFinalized ? "PUBLISHED" : "DRAFT"}
        maxWidth="2xl"
        footer={
          viewingResult ? (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full print:hidden">
              <div>
                {canCreateUpdate && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const target = viewingResult;
                      setViewingResult(null);
                      openEditModal(target);
                    }}
                    className="h-9 px-3.5 text-xs gap-1.5 cursor-pointer"
                  >
                    <WithiconsEditDuo className="h-3.5 w-3.5 text-primary" />
                    Edit Marks
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadResultSheetPdf(viewingResult)}
                  className="h-9 px-3.5 text-xs gap-1.5 cursor-pointer border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
                >
                  <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                  Download PDF
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePrintResultSheet(viewingResult)}
                  className="h-9 px-3.5 text-xs gap-1.5 cursor-pointer border-chart-3/30 text-chart-3 bg-chart-3/8 hover:bg-chart-3/15"
                >
                  <KubaiDuotonePrinter className="h-4 w-4" />
                  Print
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setViewingResult(null)}
                  className="h-9 px-4 text-xs cursor-pointer"
                >
                  Close
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {viewingResult && (() => {
          const subjectRows = getViewingSubjectMarks(viewingResult);
          const fullMarksSum = subjectRows.reduce(
            (acc: number, m: any) => acc + Number(m.examSchedule?.totalMarks || 100),
            0
          );
          const pct =
            fullMarksSum > 0
              ? Math.round((Number(viewingResult.totalMarks) / fullMarksSum) * 1000) / 10
              : null;

          return (
            <div className="space-y-4">
              {/* Institutional Transcript Header */}
              <div className="p-4 rounded-xl border border-border bg-gradient-to-br from-primary/5 via-card to-muted/30 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-primary">
                        {activeTenantName}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        Academic Transcript
                      </Badge>
                    </div>
                    <h3 className="text-lg font-bold text-foreground">
                      {viewingResult.student?.user?.name || "Student"}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="px-3 py-1.5 rounded-lg border border-border bg-card text-center">
                      <span className="text-[10px] uppercase text-muted-foreground block">GPA</span>
                      <span className="text-base font-bold text-primary">
                        {Number(viewingResult.gpa).toFixed(2)}
                      </span>
                    </div>
                    <Badge
                      variant={viewingResult.letterGrade === "F" ? "destructive" : "success"}
                      className="text-xs px-3 py-1.5 font-bold"
                    >
                      Grade {viewingResult.letterGrade}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border/60 text-xs">
                  <div>
                    <span className="text-[10px] uppercase text-muted-foreground block">Class &amp; Section</span>
                    <span className="font-medium text-foreground">
                      {viewingResult.student?.gradeLevel?.name || "Class"} •{" "}
                      {viewingResult.student?.section?.name || "Sec A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-muted-foreground block">Roll Number</span>
                    <span className="font-semibold text-foreground">
                      {viewingResult.student?.rollNumber || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-muted-foreground block">Admission ID</span>
                    <span className="text-foreground">
                      {viewingResult.student?.admissionNumber || "-"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-muted-foreground block">Standing</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {viewingResult.letterGrade === "F" ? "Needs Improvement" : "PASSED"}
                    </span>
                  </div>
                </div>
              </div>

              {subjectRows.length > 0 && (
                <div className="rounded-xl border border-border overflow-hidden">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead className="text-xs font-semibold">Subject</TableHead>
                        <TableHead className="text-xs font-semibold text-right">Full</TableHead>
                        <TableHead className="text-xs font-semibold text-right">Obtained</TableHead>
                        <TableHead className="text-xs font-semibold text-center">Grade</TableHead>
                        <TableHead className="text-xs font-semibold text-right">GP</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {subjectRows.map((m: any) => (
                        <TableRow key={m.id} className="border-b border-border/50">
                          <TableCell className="text-xs font-medium text-foreground">
                            {m.examSchedule?.subject?.name || "Subject"}{" "}
                            <span className="text-[10px] text-muted-foreground">
                              ({m.examSchedule?.subject?.code || "SUB"})
                            </span>
                          </TableCell>
                          <TableCell className="text-xs text-right text-muted-foreground">
                            {Number(m.examSchedule?.totalMarks || 100)}
                          </TableCell>
                          <TableCell className="text-xs font-semibold text-right text-foreground">
                            {Number(m.marksObtained)}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant={m.gradeLetter === "F" ? "destructive" : "success"}
                              className="text-[10px] font-semibold"
                            >
                              {m.gradeLetter || "-"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-right text-foreground">
                            {m.gradePoint !== null && m.gradePoint !== undefined
                              ? Number(m.gradePoint).toFixed(2)
                              : "-"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="p-2.5 rounded-lg border border-border bg-card">
                  <span className="text-[10px] uppercase text-muted-foreground block">Total Marks</span>
                  <span className="text-sm font-bold text-foreground">
                    {Number(viewingResult.totalMarks).toFixed(0)}
                    {fullMarksSum > 0 ? ` / ${fullMarksSum}` : ""}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg border border-border bg-card">
                  <span className="text-[10px] uppercase text-muted-foreground block">Percentage</span>
                  <span className="text-sm font-bold text-foreground">
                    {pct !== null ? `${pct}%` : "N/A"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg border border-border bg-card">
                  <span className="text-[10px] uppercase text-muted-foreground block">Merit Rank</span>
                  <span className="text-sm font-bold text-foreground">
                    {viewingResult.meritRank ? `#${viewingResult.meritRank}` : "N/A"}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg border border-border bg-card">
                  <span className="text-[10px] uppercase text-muted-foreground block">Attendance</span>
                  <span className="text-sm font-bold text-foreground">
                    {viewingResult.attendanceRatio || "N/A"}
                  </span>
                </div>
              </div>

              {viewingResult.remarks && (
                <div className="p-3 rounded-lg border border-border bg-muted/20 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Teacher / Principal Remarks: </span>
                  {viewingResult.remarks}
                </div>
              )}
            </div>
          );
        })()}
      </FormDialog>

      {/* Delete Confirmation Dialog */}
      <FormDialog
        open={Boolean(deletingResult)}
        onOpenChange={(open) => !open && setDeletingResult(null)}
        title="Delete Result Sheet"
        description="This action permanently removes this student's generated report card."
        icon={IcTwotoneDelete}
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Are you sure you want to delete the result sheet for{" "}
            <span className="font-semibold text-foreground">
              {deletingResult?.student?.user?.name}
            </span>{" "}
            ({deletingResult?.examGroup?.name})?
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingResult(null)}
              className="h-8 text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="h-8 text-xs cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>

      {canManageExams && (
        <CreateExamModal
          open={showCreateExamModal}
          onOpenChange={setShowCreateExamModal}
          onSuccess={(createdExam) => {
            if (createdExam?.id) {
              setExamGroupId(createdExam.id);
              if (showFormModal && studentId) {
                handleExamOrStudentChange(createdExam.id, studentId);
              }
            }
          }}
        />
      )}
    </div>
  );
}
