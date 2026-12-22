"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetExamsQuery,
  useGetStudentsQuery,
  useGetClassesQuery,
  useCreateExamScheduleMutation,
  useUpdateExamScheduleMutation,
  useDeleteExamEntityMutation,
} from "@/redux/api/baseApi";
import {
  Plus,
  Award,
  FileSpreadsheet,
  TrendingUp,
  Check,
  Search,
  X,
  Users,
  Layers,
  SlidersHorizontal,
  Eye,
  BookOpen,
  AlertCircle,
  MoreVertical,
  Loader2,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { KubaiDuotoneUpload } from "@/components/icons/KubaiDuotoneUploadIcon";
import { KubaiDuotoneDownload } from "@/components/icons/KubaiDuotoneDownloadIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { printClassExamRoutine } from "@/lib/print-exam-routine";
import {
  printStudentMarksheets,
  type PrintableMarksheetEntry,
} from "@/lib/print-exam-marksheet";
import { downloadMarksheetPdf } from "@/lib/download-academic-pdf";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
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
import { CreateExamModal } from "@/components/modules/CreateExamModal";
import { ExamMarksImportModal } from "@/components/modules/ExamMarksImportModal";
import { calculateOverallGradeFromSubjects } from "@/lib/grading";

const CLASS_BADGE_TONES = [
  "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25",
  "bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25",
  "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
  "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
  "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
  "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
];

function getClassBadgeTone(orderIndex?: number, className?: string): string {
  const num =
    orderIndex ||
    parseInt((className || "").replace(/\D+/g, ""), 10) ||
    1;
  return CLASS_BADGE_TONES[Math.abs(num - 1) % CLASS_BADGE_TONES.length];
}

function getGradeBadgeTone(letter?: string): string {
  switch (letter) {
    case "A+":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    case "A":
      return "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30";
    case "A-":
      return "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30";
    case "B":
      return "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30";
    case "C":
    case "D":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    case "F":
      return "bg-destructive/15 text-destructive border-destructive/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

function getProgressBarColor(percentage: number): string {
  if (percentage >= 80) return "bg-emerald-500";
  if (percentage >= 60) return "bg-sky-500";
  if (percentage >= 33) return "bg-amber-500";
  return "bg-destructive";
}

function formatDurationHours(minutesRaw?: number | string | null): string {
  const totalMins = Math.max(0, Math.round(Number(minutesRaw) || 0));
  if (totalMins === 0) return "0m";
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function computeEndTime(
  startTimeRaw?: string | null,
  durationMinsRaw?: number | string | null
): string {
  const raw = String(startTimeRaw || "10:00 AM").trim();
  const durationMins = Math.max(0, Math.round(Number(durationMinsRaw) || 120));
  const match = raw.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!match) return "";

  let hours = parseInt(match[1], 10);
  const mins = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem) {
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
  }

  const totalStartMins = hours * 60 + mins;
  const totalEndMins = (totalStartMins + durationMins) % (24 * 60);
  const endHour24 = Math.floor(totalEndMins / 60);
  const endMin = totalEndMins % 60;
  const endMeridiem = endHour24 >= 12 ? "PM" : "AM";
  const endHour12 = endHour24 % 12 === 0 ? 12 : endHour24 % 12;
  return `${String(endHour12).padStart(2, "0")}:${String(endMin).padStart(2, "0")} ${endMeridiem}`;
}

export default function ExamsModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector((state) => state.auth);
  const canManageExams = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const canCreateOrEditExams = canManageExams || activeRole === "TEACHER";
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";
  const [activeTab, setActiveTab] = useState<"marks_ledger" | "schedules" | "online_exam">(
    "marks_ledger"
  );

  const { data: examsResponse, isLoading, refetch } = useGetExamsQuery({
    tenantId: activeTenantId,
  });

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });

  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [createExamSchedule, { isLoading: isCreatingSchedule }] = useCreateExamScheduleMutation();
  const [updateExamSchedule, { isLoading: isUpdatingSchedule }] = useUpdateExamScheduleMutation();
  const [deleteExamEntity, { isLoading: isDeletingExamEntity }] = useDeleteExamEntityMutation();

  // Directory Filter States (Class, Subject, Student Name, Roll)
  const [classFilter, setClassFilter] = useState("ALL");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [studentNameFilter, setStudentNameFilter] = useState("");
  const [rollFilter, setRollFilter] = useState("");

  // Create Exam Modal & Student Marks Details Modal
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [showImportMarksModal, setShowImportMarksModal] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [openCsvToolsMenu, setOpenCsvToolsMenu] = useState(false);
  const [openMarkActionRowId, setOpenMarkActionRowId] = useState<string | null>(null);
  const [viewingStudentId, setViewingStudentId] = useState<string | null>(null);

  // Create / Edit Subject Exam Schedule Modal State
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<any | null>(null);
  const [schedExamGroupId, setSchedExamGroupId] = useState("");
  const [schedGradeLevelId, setSchedGradeLevelId] = useState("");
  const [schedSubjectId, setSchedSubjectId] = useState("");
  const [schedExamDate, setSchedExamDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [schedStartTime, setSchedStartTime] = useState("10:00 AM");
  const [schedDuration, setSchedDuration] = useState("120");
  const [schedTotalMarks, setSchedTotalMarks] = useState("100");
  const [schedPassMarks, setSchedPassMarks] = useState("33");
  const [schedError, setSchedError] = useState("");

  // Delete Session / Schedule Confirmation State
  const [deletingTarget, setDeletingTarget] = useState<{
    type: "schedule" | "group";
    id: string;
    label: string;
  } | null>(null);

  // Online Exam Quiz States
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(0);

  const quizQuestions = [
    {
      id: 1,
      q: "What is the discriminant formula for the quadratic equation ax² + bx + c = 0?",
      options: ["b² - 4ac", "b² + 4ac", "2a / b", "4ac - b²"],
      correct: 0,
    },
    {
      id: 2,
      q: "If the roots of a quadratic equation are real and equal, then the discriminant must be:",
      options: ["Greater than 0", "Equal to 0", "Less than 0", "Undefined"],
      correct: 1,
    },
    {
      id: 3,
      q: "What is the acceleration due to gravity (g) near Earth's surface?",
      options: ["8.9 m/s²", "9.8 m/s²", "10.5 m/s²", "12.0 m/s²"],
      correct: 1,
    },
  ];

  const handleQuizOptionSelect = (qIndex: number, optIndex: number) => {
    if (quizSubmitted) return;
    setQuizAnswers((prev) => ({ ...prev, [qIndex]: optIndex }));
  };

  const handleQuizSubmit = () => {
    let score = 0;
    quizQuestions.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correct) {
        score += 33.33;
      }
    });
    setQuizScore(Math.round(score));
    setQuizSubmitted(true);
  };

  const examGroups: any[] = examsResponse?.data || [];
  const students: any[] = studentsResponse?.data || [];
  const classes: any[] = classesResponse?.data || [];

  const allSchedules = useMemo(
    () =>
      examGroups.flatMap((group: any) =>
        (group.schedules || []).map((s: any) => ({
          ...s,
          groupName: group.name,
        }))
      ),
    [examGroups]
  );

  const meanRecordedGpa = useMemo(() => {
    const allMarks = allSchedules.flatMap((s: any) => s.marks || []);
    if (allMarks.length === 0) return "4.85 GPA";
    const avg =
      allMarks.reduce((sum: number, m: any) => sum + Number(m.gradePoint || 0), 0) /
      allMarks.length;
    return `${avg.toFixed(2)} GPA`;
  }, [allSchedules]);

  // Matching students when filtering by Student Name or Roll
  const hasStudentFilter = Boolean(studentNameFilter.trim() || rollFilter.trim());
  const matchingStudents = useMemo(() => {
    if (!hasStudentFilter) return students;
    const nameQ = studentNameFilter.trim().toLowerCase();
    const rollQ = rollFilter.trim().toLowerCase();
    return students.filter((st) => {
      const nameOk = !nameQ || (st.user?.name || "").toLowerCase().includes(nameQ);
      const rollOk = !rollQ || (st.rollNumber || "").toLowerCase().includes(rollQ);
      return nameOk && rollOk;
    });
  }, [students, hasStudentFilter, studentNameFilter, rollFilter]);

  const matchingStudentClassIds = useMemo(
    () => new Set(matchingStudents.map((s) => s.gradeLevelId).filter(Boolean)),
    [matchingStudents]
  );

  const matchesMarkStudent = (mark: any) => {
    const nameQ = studentNameFilter.trim().toLowerCase();
    const rollQ = rollFilter.trim().toLowerCase();
    if (!nameQ && !rollQ) return true;
    const mName = (mark.student?.user?.name || "").toLowerCase();
    const mRoll = (mark.student?.rollNumber || "").toLowerCase();
    return (!nameQ || mName.includes(nameQ)) && (!rollQ || mRoll.includes(rollQ));
  };

  const filteredExamGroups = useMemo(() => {
    const subQ = subjectSearch.trim().toLowerCase();

    return examGroups
      .map((group) => {
        const filteredSchedules = (group.schedules || []).filter((sch: any) => {
          if (classFilter !== "ALL" && sch.gradeLevelId !== classFilter) return false;

          if (subQ) {
            const sName = (sch.subject?.name || "").toLowerCase();
            const sCode = (sch.subject?.code || "").toLowerCase();
            const cName = (sch.gradeLevel?.name || "").toLowerCase();
            if (!sName.includes(subQ) && !sCode.includes(subQ) && !cName.includes(subQ)) {
              return false;
            }
          }

          if (hasStudentFilter) {
            const hasMatchingMark = (sch.marks || []).some((m: any) => matchesMarkStudent(m));
            const inMatchingStudentClass = matchingStudentClassIds.has(sch.gradeLevelId);
            if (!hasMatchingMark && !inMatchingStudentClass) return false;
          }

          return true;
        });

        return { ...group, filteredSchedules };
      })
      .sort((a, b) => {
        const aHas = a.filteredSchedules.length > 0 ? 1 : 0;
        const bHas = b.filteredSchedules.length > 0 ? 1 : 0;
        return bHas - aHas;
      });
  }, [
    examGroups,
    classFilter,
    subjectSearch,
    hasStudentFilter,
    matchingStudentClassIds,
    studentNameFilter,
    rollFilter,
  ]);

  const filteredMarksLedger = useMemo(() => {
    const subQ = subjectSearch.trim().toLowerCase();
    const rows: any[] = [];

    for (const group of examGroups) {
      if (isStudentOrParent) {
        const hasFinalizedReportCard = (group.reportCards || []).some(
          (rc: any) => Boolean(rc?.isFinalized)
        );
        if (!group.isPublished && !hasFinalizedReportCard) continue;
      }

      for (const sch of group.schedules || []) {
        if (classFilter !== "ALL" && sch.gradeLevelId !== classFilter) continue;

        if (subQ) {
          const sName = (sch.subject?.name || "").toLowerCase();
          const sCode = (sch.subject?.code || "").toLowerCase();
          if (!sName.includes(subQ) && !sCode.includes(subQ)) continue;
        }

        for (const mark of sch.marks || []) {
          if (!matchesMarkStudent(mark)) continue;
          rows.push({
            ...mark,
            examGroupName: group.name,
            schedule: sch,
          });
        }
      }
    }

    return rows;
  }, [examGroups, classFilter, subjectSearch, studentNameFilter, rollFilter, isStudentOrParent]);

  const groupedStudentMarks = useMemo(() => {
    const map = new Map<
      string,
      {
        studentId: string;
        student: any;
        marks: any[];
        examNames: string[];
        totalObtained: number;
        totalMax: number;
        percentage: number;
        gpa: number;
        letterGrade: string;
      }
    >();

    for (const row of filteredMarksLedger) {
      const sid = row.student?.id || row.studentId || row.id;
      const existing = map.get(sid);
      if (existing) {
        existing.marks.push(row);
        if (row.examGroupName && !existing.examNames.includes(row.examGroupName)) {
          existing.examNames.push(row.examGroupName);
        }
      } else {
        map.set(sid, {
          studentId: sid,
          student: row.student,
          marks: [row],
          examNames: row.examGroupName ? [row.examGroupName] : [],
          totalObtained: 0,
          totalMax: 0,
          percentage: 0,
          gpa: 0,
          letterGrade: "F",
        });
      }
    }

    const entries = Array.from(map.values()).map((entry) => {
      const subjectInputs = entry.marks.map((m: any) => ({
        obtained: Number(m.marksObtained || 0),
        max: Number(m.schedule?.totalMarks || 100),
      }));
      const totalMax = subjectInputs.reduce((sum, s) => sum + s.max, 0);
      const summary = calculateOverallGradeFromSubjects(subjectInputs);
      const percentage =
        totalMax > 0 ? Math.min(100, Math.round((summary.totalMarks / totalMax) * 100)) : 0;

      return {
        ...entry,
        totalObtained: summary.totalMarks,
        totalMax,
        percentage,
        gpa: summary.gpa,
        letterGrade: summary.letterGrade,
      };
    });

    entries.sort((a, b) => {
      const classA = a.student?.gradeLevel?.orderIndex ?? 99;
      const classB = b.student?.gradeLevel?.orderIndex ?? 99;
      if (classA !== classB) return classA - classB;
      const rollA = parseInt(String(a.student?.rollNumber || "0"), 10) || 0;
      const rollB = parseInt(String(b.student?.rollNumber || "0"), 10) || 0;
      return rollA - rollB;
    });

    return entries;
  }, [filteredMarksLedger]);

  const viewingStudentMarks = useMemo(
    () => groupedStudentMarks.find((item) => item.studentId === viewingStudentId) || null,
    [groupedStudentMarks, viewingStudentId]
  );

  const hasActiveFilters =
    classFilter !== "ALL" ||
    Boolean(subjectSearch.trim()) ||
    Boolean(studentNameFilter.trim()) ||
    Boolean(rollFilter.trim());

  const clearAllFilters = () => {
    setClassFilter("ALL");
    setSubjectSearch("");
    setStudentNameFilter("");
    setRollFilter("");
  };

  const handleExportMarksCsv = async (studentIdOverride?: string) => {
    if (isExportingCsv) return;
    setIsExportingCsv(true);
    try {
      const params = new URLSearchParams();
      if (activeTenantId) params.set("tenantId", activeTenantId);
      if (studentIdOverride) {
        params.set("studentId", studentIdOverride);
      } else {
        if (classFilter !== "ALL") params.set("gradeLevelId", classFilter);
        if (subjectSearch.trim()) params.set("subjectSearch", subjectSearch.trim());
        if (studentNameFilter.trim()) params.set("studentName", studentNameFilter.trim());
        if (rollFilter.trim()) params.set("rollNumber", rollFilter.trim());
      }

      const res = await fetch(`/api/exams/export?${params.toString()}`, {
        headers: {
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || "Failed to export exam marks CSV.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = studentIdOverride
        ? `student-marksheet-${studentIdOverride.slice(-6)}.csv`
        : `exam-marks-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Exam marks exported to CSV!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handlePrintAllMarksheets = () => {
    if (groupedStudentMarks.length === 0) {
      toast.error("No student marksheets available to print for the current filter.");
      return;
    }
    printStudentMarksheets(
      groupedStudentMarks as PrintableMarksheetEntry[],
      activeTenantName || "Ideal International School"
    );
  };

  const handlePrintSingleMarksheet = (entry: PrintableMarksheetEntry | null) => {
    if (!entry) return;
    printStudentMarksheets([entry], activeTenantName || "Ideal International School");
  };

  const handleDownloadSingleMarksheet = (entry: PrintableMarksheetEntry | null) => {
    if (!entry) return;
    downloadMarksheetPdf(entry, activeTenantName || "Ideal International School");
    toast.success("Marksheet PDF downloaded!");
  };

  const subjectsForScheduleClass = useMemo(() => {
    const cls = classes.find((c: any) => c.id === schedGradeLevelId);
    return cls?.subjects || [];
  }, [classes, schedGradeLevelId]);

  const openCreateScheduleModal = (presetGroupId?: string) => {
    const defaultGroupId = presetGroupId || examGroups[0]?.id || "";
    const defaultClass =
      (classFilter !== "ALL" && classes.find((c: any) => c.id === classFilter)) || classes[0];
    const defaultSubjects = defaultClass?.subjects || [];

    setEditingSchedule(null);
    setSchedExamGroupId(defaultGroupId);
    setSchedGradeLevelId(defaultClass?.id || "");
    setSchedSubjectId(defaultSubjects[0]?.id || "");
    setSchedExamDate(new Date().toISOString().split("T")[0]);
    setSchedStartTime("10:00 AM");
    setSchedDuration("120");
    setSchedTotalMarks("100");
    setSchedPassMarks("33");
    setSchedError("");
    setShowScheduleModal(true);
  };

  const openEditScheduleModal = (schedule: any, groupId: string) => {
    setEditingSchedule(schedule);
    setSchedExamGroupId(groupId);
    setSchedGradeLevelId(schedule.gradeLevelId || schedule.gradeLevel?.id || "");
    setSchedSubjectId(schedule.subjectId || schedule.subject?.id || "");
    setSchedExamDate(
      schedule.examDate
        ? new Date(schedule.examDate).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0]
    );
    setSchedStartTime(schedule.startTime || "10:00 AM");
    setSchedDuration(String(schedule.durationMinutes || 120));
    setSchedTotalMarks(String(schedule.totalMarks || 100));
    setSchedPassMarks(String(schedule.passMarks || 33));
    setSchedError("");
    setShowScheduleModal(true);
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSchedError("");

    if (!editingSchedule && (!schedExamGroupId || !schedGradeLevelId || !schedSubjectId)) {
      setSchedError("Please select an exam session, class, and subject.");
      return;
    }
    if (!schedExamDate) {
      setSchedError("Please select an exam date.");
      return;
    }

    try {
      if (editingSchedule) {
        await updateExamSchedule({
          id: editingSchedule.id,
          examDate: schedExamDate,
          startTime: schedStartTime,
          durationMinutes: Number(schedDuration) || 120,
          totalMarks: Number(schedTotalMarks) || 100,
          passMarks: Number(schedPassMarks) || 33,
        }).unwrap();
      } else {
        await createExamSchedule({
          examGroupId: schedExamGroupId,
          gradeLevelId: schedGradeLevelId,
          subjectId: schedSubjectId,
          examDate: schedExamDate,
          startTime: schedStartTime,
          durationMinutes: Number(schedDuration) || 120,
          totalMarks: Number(schedTotalMarks) || 100,
          passMarks: Number(schedPassMarks) || 33,
          tenantId: activeTenantId || "ideal-school",
        }).unwrap();
      }
      setShowScheduleModal(false);
      refetch();
    } catch (err: any) {
      const msg = err?.data?.message || "Failed to save exam schedule.";
      setSchedError(msg);
    }
  };

  const handleConfirmDeleteExamEntity = async () => {
    if (!deletingTarget) return;
    try {
      await deleteExamEntity({
        id: deletingTarget.id,
        type: deletingTarget.type,
      }).unwrap();
      setDeletingTarget(null);
      refetch();
    } catch {
      // Error toast is handled globally by rtkQueryToastMiddleware
    }
  };

  const totalVisibleSchedules = filteredExamGroups.reduce(
    (sum, g) => sum + (g.filteredSchedules?.length || 0),
    0
  );

  const getTabBadgeClass = (isActive: boolean) =>
    `ml-1 text-[10px] px-1.5 py-0 ${
      isActive
        ? "bg-primary-foreground/20 border-primary-foreground/35 text-primary-foreground"
        : "bg-muted text-foreground border-border"
    }`;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Academic Evaluation"
        title="Examinations, Schedules & Marks Overview"
        description={`Examination term creation, subject exam timetables, student marks directory, and online mock testing for ${activeTenantName}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canCreateOrEditExams && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateExamModal(true)}
                  className="h-9 rounded-lg px-3 text-xs font-medium gap-1.5 cursor-pointer border-primary/30 hover:bg-primary/10"
                >
                  <Plus className="h-3.5 w-3.5 text-primary" />
                  Create Exam Session
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openCreateScheduleModal()}
                  disabled={examGroups.length === 0}
                  className="h-9 rounded-lg px-3 text-xs font-medium gap-1.5 cursor-pointer border-chart-5/30 text-chart-5 hover:bg-chart-5/10"
                >
                  <UimCalender className="h-3.5 w-3.5" />
                  Add Schedule
                </Button>
              </>
            )}
            <Link href="/dashboard/results">
              <Button
                size="sm"
                className="h-9 rounded-lg px-3.5 text-xs font-medium gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Manage Result Sheets
              </Button>
            </Link>
          </div>
        }
      />

      {/* Colorful Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Exam Terms"
          value={examGroups.length.toString()}
          description="Active & scheduled sessions"
          icon={UimCalender}
          iconColor="text-indigo-600 dark:text-indigo-400"
          iconBg="bg-indigo-500/15"
          accentClass="border-t-2 border-t-indigo-500 bg-gradient-to-br from-indigo-500/[0.05] to-card"
        />
        <MetricCard
          title="Scheduled Papers"
          value={allSchedules.length.toString()}
          description="Subject exam timetables"
          icon={FileSpreadsheet}
          iconColor="text-sky-600 dark:text-sky-400"
          iconBg="bg-sky-500/15"
          accentClass="border-t-2 border-t-sky-500 bg-gradient-to-br from-sky-500/[0.05] to-card"
        />
        <MetricCard
          title={isStudentOrParent ? "My Enrolled Class" : "Enrolled Candidates"}
          value={isStudentOrParent ? classes[0]?.name || "My Class" : students.length.toString()}
          description={
            isStudentOrParent
              ? students[0]?.rollNumber
                ? `Roll ${students[0].rollNumber} • ${students[0]?.section?.name || "Section A"}`
                : "Class-scoped evaluation view"
              : "Examinees in active sections"
          }
          icon={Users}
          iconColor="text-emerald-600 dark:text-emerald-400"
          iconBg="bg-emerald-500/15"
          accentClass="border-t-2 border-t-emerald-500 bg-gradient-to-br from-emerald-500/[0.05] to-card"
        />
        <MetricCard
          title="Mean Evaluation"
          value={meanRecordedGpa}
          description="Institutional mark average"
          icon={TrendingUp}
          iconColor="text-violet-600 dark:text-violet-400"
          iconBg="bg-violet-500/15"
          accentClass="border-t-2 border-t-violet-500 bg-gradient-to-br from-violet-500/[0.05] to-card"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <Button
          type="button"
          variant={activeTab === "marks_ledger" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("marks_ledger")}
          className="h-9 px-3.5 rounded-lg text-xs font-semibold gap-2 cursor-pointer"
        >
          <Users className="h-4 w-4" />
          Student Marks &amp; Roll
          <Badge
            variant={activeTab === "marks_ledger" ? "ghost" : "outline"}
            className={getTabBadgeClass(activeTab === "marks_ledger")}
          >
            {groupedStudentMarks.length}
          </Badge>
        </Button>
        <Button
          type="button"
          variant={activeTab === "schedules" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("schedules")}
          className="h-9 px-3.5 rounded-lg text-xs font-semibold gap-2 cursor-pointer"
        >
          <UimCalender className="h-4 w-4" />
          Examination Sessions &amp; Schedules
          <Badge
            variant={activeTab === "schedules" ? "ghost" : "outline"}
            className={getTabBadgeClass(activeTab === "schedules")}
          >
            {totalVisibleSchedules}
          </Badge>
        </Button>
        <Button
          type="button"
          variant={activeTab === "online_exam" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("online_exam")}
          className="h-9 px-3.5 rounded-lg text-xs font-semibold gap-2 cursor-pointer"
        >
          <Award className="h-4 w-4" />
          Online Exam / Quiz Portal
        </Button>
      </div>

      {/* Vibrant Class, Subject, Student Name & Roll Filter Bar */}
      {activeTab !== "online_exam" && (
        <Card className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.04] via-card to-indigo-500/[0.04] p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-6 w-6 rounded-md bg-primary/15 text-primary flex items-center justify-center">
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                Quick Filters (Class, Subject, Student Name &amp; Roll)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearAllFilters}
                  className="h-8 px-2.5 text-[11px] font-medium gap-1 rounded-lg bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  Reset Filters
                </Button>
              )}

              <Popover open={openCsvToolsMenu} onOpenChange={setOpenCsvToolsMenu}>
                <PopoverTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      title="Import / Export Marks CSV & Print Marksheets"
                      aria-label="Import or Export Exam Marks"
                      className={cn(
                        "h-8 w-8 rounded-lg cursor-pointer transition-colors shadow-xs",
                        openCsvToolsMenu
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
                  sideOffset={8}
                  className="w-64 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                >
                  <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                      Exams CSV &amp; Marksheets
                    </p>
                    <p className="text-xs font-semibold text-foreground mt-0.5">
                      Import, Export &amp; Print Tools
                    </p>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    {canCreateOrEditExams && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCsvToolsMenu(false);
                          setShowImportMarksModal(true);
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                      >
                        <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                          <KubaiDuotoneUpload className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">Import Marks CSV</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            Upload spreadsheet to record marks
                          </p>
                        </div>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isExportingCsv || filteredMarksLedger.length === 0}
                      onClick={() => {
                        setOpenCsvToolsMenu(false);
                        handleExportMarksCsv();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <div className="h-7 w-7 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <KubaiDuotoneDownload className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                          {isExportingCsv ? "Exporting CSV..." : "Export Marks CSV"}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          Download filtered marks spreadsheet
                        </p>
                      </div>
                    </button>

                    <div className="pt-1.5 mt-1 border-t border-border/70">
                      <button
                        type="button"
                        disabled={groupedStudentMarks.length === 0}
                        onClick={() => {
                          setOpenCsvToolsMenu(false);
                          handlePrintAllMarksheets();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-3/10 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <div className="h-7 w-7 rounded-lg bg-chart-3/12 text-chart-3 flex items-center justify-center shrink-0">
                          <KubaiDuotonePrinter className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">
                            Print All Marksheets ({groupedStudentMarks.length})
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            One A4 transcript page per student
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
            {!isStudentOrParent && (
              <div className="lg:col-span-3 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0 hidden sm:block" />
                <div className="flex-1">
                  <ShadcnSelect
                    value={classFilter}
                    onValueChange={setClassFilter}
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
            )}

            <div className={`relative ${isStudentOrParent ? "sm:col-span-2 lg:col-span-12" : "lg:col-span-3"}`}>
              <Search className="h-3.5 w-3.5 text-indigo-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Filter subject or code..."
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                className="h-9 pl-8 text-xs rounded-lg bg-card"
              />
            </div>

            {!isStudentOrParent && (
              <>
                <div className="relative lg:col-span-4">
                  <Users className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Filter by Student Name..."
                    value={studentNameFilter}
                    onChange={(e) => setStudentNameFilter(e.target.value)}
                    className="h-9 pl-8 text-xs rounded-lg bg-card"
                  />
                </div>

                <div className="relative lg:col-span-2">
                  <span className="text-[11px] font-bold text-violet-600 dark:text-violet-400 absolute left-2.5 top-1/2 -translate-y-1/2">
                    #
                  </span>
                  <Input
                    placeholder="Roll No"
                    value={rollFilter}
                    onChange={(e) => setRollFilter(e.target.value)}
                    className="h-9 pl-6 text-xs rounded-lg bg-card"
                    title="Filter by Student Roll Number"
                  />
                </div>
              </>
            )}
          </div>

          {hasStudentFilter && (
            <div className="pt-2.5 border-t border-border/60 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-[11px] font-semibold text-muted-foreground mr-1">
                Matching Student(s):
              </span>
              {matchingStudents.length === 0 ? (
                <Badge variant="destructive" className="text-[11px]">
                  No enrolled student matches &ldquo;{studentNameFilter || rollFilter}&rdquo;
                </Badge>
              ) : (
                matchingStudents.slice(0, 8).map((st: any) => (
                  <Badge
                    key={st.id}
                    variant="outline"
                    className={`text-[11px] font-medium ${getClassBadgeTone(
                      st.gradeLevel?.orderIndex,
                      st.gradeLevel?.name
                    )}`}
                  >
                    {st.user?.name} • Roll {st.rollNumber} ({st.gradeLevel?.name || "Class"})
                  </Badge>
                ))
              )}
              {matchingStudents.length > 8 && (
                <span className="text-[11px] text-muted-foreground">
                  +{matchingStudents.length - 8} more
                </span>
              )}
            </div>
          )}
        </Card>
      )}

      {activeTab === "marks_ledger" ? (
        /* Tab 1: Read-Only Student Marks & Roll Ledger */
        <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <CardHeader className="pb-3.5 border-b border-border bg-gradient-to-r from-emerald-500/[0.06] via-card to-sky-500/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Student Subject Marks Ledger
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                High-visibility breakdown of recorded marks filtered by Class, Student Name, and Roll Number.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={groupedStudentMarks.length === 0}
                onClick={handlePrintAllMarksheets}
                className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer border-chart-3/30 text-chart-3 bg-chart-3/8 hover:bg-chart-3/15 disabled:opacity-50"
              >
                <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                Print Marksheets ({groupedStudentMarks.length})
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExportingCsv || filteredMarksLedger.length === 0}
                onClick={() => handleExportMarksCsv()}
                className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15 disabled:opacity-50"
              >
                {isExportingCsv ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                )}
                Export CSV
              </Button>
              <Link href="/dashboard/results">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer border-primary/30 text-primary hover:bg-primary/10"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Result Sheets Portal
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {groupedStudentMarks.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <p className="text-sm font-semibold text-foreground">No Matching Marks Found</p>
                <p className="text-xs text-muted-foreground">
                  No recorded subject marks match the current Class, Student Name, or Roll filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-emerald-500/[0.08] via-muted/60 to-sky-500/[0.08]">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                        Actions
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Student &amp; Roll
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Class
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Subjects &amp; Exam
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Total Score
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                        Grade &amp; GPA
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {groupedStudentMarks.map((entry, idx) => {
                      const sName = entry.student?.user?.name || "Student";
                      const initials = sName
                        .split(" ")
                        .map((p: string) => p[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase();
                      const firstMark = entry.marks[0];
                      const className =
                        entry.student?.gradeLevel?.name ||
                        firstMark?.schedule?.gradeLevel?.name ||
                        "Class";
                      const classTone = getClassBadgeTone(
                        entry.student?.gradeLevel?.orderIndex ||
                          firstMark?.schedule?.gradeLevel?.orderIndex,
                        className
                      );
                      const isRowMenuOpen = openMarkActionRowId === entry.studentId;

                      return (
                        <TableRow
                          key={entry.studentId}
                          className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                            idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                          }`}
                        >
                          <TableCell className="py-3 pl-5 text-center">
                            <Popover
                              open={isRowMenuOpen}
                              onOpenChange={(open) =>
                                setOpenMarkActionRowId(open ? entry.studentId : null)
                              }
                            >
                              <PopoverTrigger
                                render={
                                  <button
                                    type="button"
                                    aria-label={`Marksheet actions for ${sName}`}
                                    title="View, download or print marksheet"
                                    className={cn(
                                      "h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs mx-auto",
                                      isRowMenuOpen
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
                                      Marksheet Actions
                                    </span>
                                    <Badge
                                      variant="outline"
                                      className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                    >
                                      Roll {entry.student?.rollNumber || "-"}
                                    </Badge>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-xs font-semibold text-foreground truncate">
                                      {sName}
                                    </p>
                                    <Badge
                                      variant="outline"
                                      className={`text-[9px] px-1.5 py-0 font-bold shrink-0 ${getGradeBadgeTone(
                                        entry.letterGrade
                                      )}`}
                                    >
                                      {entry.letterGrade} ({entry.gpa.toFixed(2)})
                                    </Badge>
                                  </div>
                                </div>

                                <div className="p-1.5 space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMarkActionRowId(null);
                                      setViewingStudentId(entry.studentId);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-primary/12 text-primary flex items-center justify-center shrink-0">
                                      <Eye className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-foreground">
                                        View Marksheet
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Inspect subject marks &amp; GPA details
                                      </p>
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMarkActionRowId(null);
                                      handlePrintSingleMarksheet(entry as PrintableMarksheetEntry);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-chart-3/10 transition-colors cursor-pointer"
                                  >
                                    <div className="h-7 w-7 rounded-lg bg-chart-3/12 text-chart-3 flex items-center justify-center shrink-0">
                                      <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-foreground">
                                        Print Marksheet
                                      </p>
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        Print official A4 marksheet transcript
                                      </p>
                                    </div>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMarkActionRowId(null);
                                      handleDownloadSingleMarksheet(entry as PrintableMarksheetEntry);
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
                                        Save official A4 PDF marksheet
                                      </p>
                                    </div>
                                  </button>

                                  <div className="pt-1.5 mt-1 border-t border-border/70">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMarkActionRowId(null);
                                        handleExportMarksCsv(entry.studentId);
                                      }}
                                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-emerald-500/10 transition-colors cursor-pointer"
                                    >
                                      <div className="h-7 w-7 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                        <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                          Export Marks CSV
                                        </p>
                                        <p className="text-[10px] text-muted-foreground truncate">
                                          Download student marks spreadsheet
                                        </p>
                                      </div>
                                    </button>
                                  </div>
                                </div>
                              </PopoverContent>
                            </Popover>
                          </TableCell>
                          <TableCell className="py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-indigo-500/20 text-primary font-bold text-[11px] flex items-center justify-center shrink-0 border border-primary/20">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-foreground truncate">
                                  {sName}
                                </div>
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0 bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25"
                                  >
                                    Roll {entry.student?.rollNumber || "-"}
                                  </Badge>
                                  <span className="text-[10px] text-muted-foreground">
                                    {entry.student?.admissionNumber || ""}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`text-[11px] font-semibold ${classTone}`}>
                              {className}
                            </Badge>
                            {entry.student?.section?.name && (
                              <span className="block text-[10px] text-muted-foreground mt-0.5">
                                {entry.student.section.name}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className="text-[10px] font-semibold px-2 py-0.5 bg-primary/10 text-primary border-primary/25 gap-1"
                              >
                                <BookOpen className="h-3 w-3" />
                                {entry.marks.length}{" "}
                                {entry.marks.length === 1 ? "Subject" : "Subjects"}
                              </Badge>
                              {entry.marks.slice(0, 2).map((m: any) => (
                                <Badge
                                  key={m.id}
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 bg-muted/60 text-muted-foreground border-border"
                                >
                                  {m.schedule?.subject?.code || m.schedule?.subject?.name || "SUB"}
                                </Badge>
                              ))}
                              {entry.marks.length > 2 && (
                                <span className="text-[10px] font-medium text-muted-foreground">
                                  +{entry.marks.length - 2} more
                                </span>
                              )}
                            </div>
                            <span className="block text-[11px] text-muted-foreground truncate max-w-[230px] mt-0.5">
                              {entry.examNames.join(" • ") || "Examination"}
                            </span>
                          </TableCell>
                          <TableCell className="min-w-[145px]">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="font-bold text-foreground">
                                {entry.totalObtained}
                                <span className="text-muted-foreground font-normal text-[11px]">
                                  {" "}
                                  / {entry.totalMax}
                                </span>
                              </span>
                              <span className="text-[11px] font-semibold text-primary">
                                {entry.percentage}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                              <div
                                className={`h-full rounded-full ${getProgressBarColor(entry.percentage)}`}
                                style={{ width: `${entry.percentage}%` }}
                              />
                            </div>
                          </TableCell>
                          <TableCell className="pr-5">
                            <div className="inline-flex items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className={`text-[11px] font-bold px-2 ${getGradeBadgeTone(
                                  entry.letterGrade
                                )}`}
                              >
                                {entry.letterGrade}
                              </Badge>
                              <span className="text-xs font-bold text-foreground">
                                {entry.gpa.toFixed(2)}
                              </span>
                            </div>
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
      ) : activeTab === "schedules" ? (
        /* Tab 2: Examination Sessions & Schedules Management */
        <div className="space-y-6">
          {canCreateOrEditExams && (
            <Card className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.05] via-card to-chart-5/[0.05] p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <UimCalender className="h-4 w-4 text-primary" />
                  Manage Examination Sessions &amp; Subject Schedules
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Create examination sessions (e.g. Half-Yearly, Annual) and add class-wise subject exam timetables.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link href="/dashboard/exam-routine">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-lg px-3 text-xs font-semibold gap-1.5 cursor-pointer border-chart-2/35 text-chart-2 hover:bg-chart-2/12 bg-card"
                  >
                    <KubaiDuotonePrinter className="h-4 w-4" />
                    Class-Wise Exam Routine &amp; Print
                  </Button>
                </Link>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCreateExamModal(true)}
                  className="h-9 rounded-lg px-3 text-xs font-semibold gap-1.5 cursor-pointer border-primary/30 text-primary hover:bg-primary/10 bg-card"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create Session
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openCreateScheduleModal()}
                  disabled={examGroups.length === 0}
                  className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Subject Schedule
                </Button>
              </div>
            </Card>
          )}

          {isLoading ? (
            <Card className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
              Loading examination schedules...
            </Card>
          ) : examGroups.length === 0 ? (
            <Card className="rounded-xl border border-border bg-card p-12 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">
                No examination sessions created yet.
              </p>
              <p className="text-xs text-muted-foreground">
                Schedule mid-term or annual exams to manage examination routines and terms.
              </p>
              {canCreateOrEditExams && (
                <div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setShowCreateExamModal(true)}
                    className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create First Exam Session
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            filteredExamGroups.map((group: any, groupIdx: number) => {
              const stripeTone =
                groupIdx % 3 === 0
                  ? "border-t-2 border-t-primary"
                  : groupIdx % 3 === 1
                  ? "border-t-2 border-t-chart-2"
                  : "border-t-2 border-t-chart-5";

              return (
                <Card
                  key={group.id}
                  className={`rounded-2xl border border-border/80 ${stripeTone} bg-card shadow-xs overflow-hidden`}
                >
                  <CardHeader className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.05]">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            groupIdx % 2 === 0 ? "bg-chart-2" : "bg-primary"
                          }`}
                        />
                        <CardTitle className="text-base font-bold text-foreground">
                          {group.name}
                        </CardTitle>
                        <Badge
                          variant="outline"
                          className="rounded-md px-2 py-0.5 text-[10px] font-semibold bg-chart-2/12 text-chart-2 border-chart-2/30"
                        >
                          {group.isPublished ? "Active Term" : "Draft Term"}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25"
                        >
                          {group.filteredSchedules.length} paper(s)
                        </Badge>
                      </div>
                      <CardDescription className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-muted/60 border border-border/70 text-[11px] text-foreground/80">
                          <UimClock className="h-3 w-3 text-primary" />
                          {new Date(group.startDate).toLocaleDateString()} &mdash;{" "}
                          {new Date(group.endDate).toLocaleDateString()}
                        </span>
                      </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
                      {group.filteredSchedules.length > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const selectedClsName =
                              classFilter !== "ALL"
                                ? classes.find((c: any) => c.id === classFilter)?.name || "Selected Class"
                                : "All Classes";
                            printClassExamRoutine({
                              schoolName: group.tenant?.name || activeTenantName || "Ideal International School",
                              schoolAddress: [group.tenant?.address, group.tenant?.city, group.tenant?.country]
                                .filter(Boolean)
                                .join(", "),
                              schoolContact: [group.tenant?.phone, group.tenant?.email]
                                .filter(Boolean)
                                .join(" • "),
                              examName: group.name,
                              examDateRange: `${new Date(group.startDate).toLocaleDateString()} – ${new Date(
                                group.endDate
                              ).toLocaleDateString()}`,
                              classTitle: selectedClsName,
                              showClassColumn: classFilter === "ALL",
                              rows: group.filteredSchedules.map((sch: any, i: number) => ({
                                sl: i + 1,
                                className: sch.gradeLevel?.name || "Class",
                                subjectName: sch.subject?.name || "Subject",
                                subjectCode: sch.subject?.code || "",
                                examDate: new Date(sch.examDate).toLocaleDateString("en-GB", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                }),
                                dayName: new Date(sch.examDate).toLocaleDateString("en-US", {
                                  weekday: "long",
                                }),
                                startTime: sch.startTime || "10:00 AM",
                                endTime: computeEndTime(sch.startTime, sch.durationMinutes || 120),
                                durationLabel: formatDurationHours(sch.durationMinutes || 120),
                                roomNumber: sch.roomNumber || "",
                                totalMarks: Number(sch.totalMarks || 100),
                                passMarks: Number(sch.passMarks || 33),
                                instructions: sch.instructions || "",
                              })),
                            });
                          }}
                          className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer border-chart-2/35 text-chart-2 hover:bg-chart-2/12 bg-card"
                        >
                          <KubaiDuotonePrinter className="h-4 w-4" />
                          Print Routine
                        </Button>
                      )}
                      {canCreateOrEditExams && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openCreateScheduleModal(group.id)}
                            className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground bg-card"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Schedule
                          </Button>
                          {canManageExams && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              title="Delete Exam Session"
                              onClick={() =>
                                setDeletingTarget({
                                  type: "group",
                                  id: group.id,
                                  label: group.name,
                                })
                              }
                              className="h-8 w-8 p-0 rounded-lg text-destructive/80 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                            >
                              <IcTwotoneDelete className="h-4 w-4" />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader className="bg-gradient-to-r from-primary/[0.07] via-muted/60 to-chart-5/[0.07]">
                          <TableRow className="border-b border-border hover:bg-transparent">
                            <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
                              Subject
                            </TableHead>
                            <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                              Class
                            </TableHead>
                            <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                              Date &amp; Time Slot
                            </TableHead>
                            <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right">
                              Max / Pass
                            </TableHead>
                            {canCreateOrEditExams && (
                              <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                                Actions
                              </TableHead>
                            )}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {group.filteredSchedules.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={canCreateOrEditExams ? 5 : 4}
                                className="text-center py-8 text-xs text-muted-foreground"
                              >
                                {hasActiveFilters
                                  ? "No exam schedules match the active class, student, or roll filter."
                                  : "No subject schedules assigned to this exam yet."}
                              </TableCell>
                            </TableRow>
                          ) : (
                            group.filteredSchedules.map((schedule: any, idx: number) => {
                              const classTone = getClassBadgeTone(
                                schedule.gradeLevel?.orderIndex,
                                schedule.gradeLevel?.name
                              );
                              const durationLabel = formatDurationHours(
                                schedule.durationMinutes || 120
                              );
                              const endTimeLabel = computeEndTime(
                                schedule.startTime,
                                schedule.durationMinutes || 120
                              );

                              return (
                                <TableRow
                                  key={schedule.id}
                                  className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                                    idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                                  }`}
                                >
                                  <TableCell className="py-3.5 pl-5">
                                    <div className="font-semibold text-xs text-foreground">
                                      {schedule.subject?.name || "General Subject"}
                                    </div>
                                    <Badge
                                      variant="outline"
                                      className="mt-1 text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/25"
                                    >
                                      {schedule.subject?.code || "SUB-01"}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>
                                    <Badge
                                      variant="outline"
                                      className={`text-[11px] font-semibold ${classTone}`}
                                    >
                                      {schedule.gradeLevel?.name || "Class"}
                                    </Badge>
                                  </TableCell>
                                  <TableCell className="py-3.5">
                                    <div className="space-y-1.5">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/70 border border-border/80 text-[11px] font-semibold text-foreground">
                                          <UimCalender className="h-3 w-3 text-primary" />
                                          {new Date(schedule.examDate).toLocaleDateString()}
                                        </span>
                                        <Badge
                                          variant="outline"
                                          className="text-[10px] font-bold px-1.5 py-0 bg-chart-5/12 text-chart-5 border-chart-5/25"
                                        >
                                          {durationLabel}
                                        </Badge>
                                      </div>
                                      <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground/85">
                                        <UimClock className="h-3 w-3 text-chart-2 shrink-0" />
                                        <span>
                                          {schedule.startTime || "10:00 AM"}
                                          {endTimeLabel ? ` – ${endTimeLabel}` : ""}
                                        </span>
                                      </div>
                                    </div>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <div className="inline-flex items-center justify-end gap-1.5 text-[11px]">
                                      <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 font-bold">
                                        Max {schedule.totalMarks}
                                      </span>
                                      <span className="px-2 py-0.5 rounded-md bg-chart-2/12 text-chart-2 border border-chart-2/25 font-bold">
                                        Pass {schedule.passMarks}
                                      </span>
                                    </div>
                                  </TableCell>
                                  {canCreateOrEditExams && (
                                    <TableCell className="text-right pr-5">
                                      <div className="inline-flex items-center justify-end gap-1.5">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          title="Edit Schedule"
                                          onClick={() => openEditScheduleModal(schedule, group.id)}
                                          className="h-8 w-8 p-0 rounded-lg text-primary hover:bg-primary/10 cursor-pointer"
                                        >
                                          <WithiconsEditDuo className="h-4 w-4" />
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          title="Delete Schedule"
                                          onClick={() =>
                                            setDeletingTarget({
                                              type: "schedule",
                                              id: schedule.id,
                                              label: `${schedule.subject?.name || "Subject"} (${schedule.gradeLevel?.name || "Class"})`,
                                            })
                                          }
                                          className="h-8 w-8 p-0 rounded-lg text-destructive/80 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                        >
                                          <IcTwotoneDelete className="h-4 w-4" />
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
              );
            })
          )}
        </div>
      ) : (
        /* Tab 3: Online Exam & Quiz Portal */
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-4 border-b border-border bg-gradient-to-r from-violet-500/[0.06] via-card to-primary/[0.05]">
            <div className="flex items-center justify-between">
              <div>
                <Badge variant="outline" className="text-[10px] text-primary bg-primary/10 border-primary/25">
                  Interactive Evaluation
                </Badge>
                <CardTitle className="text-base font-bold text-foreground pt-1">
                  General Mathematics &amp; Physics Mid-Term Online Quiz
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Answer the multiple-choice questions below and submit to receive instant automated
                  grade evaluation.
                </CardDescription>
              </div>
              {quizSubmitted && (
                <div className="text-right">
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                    Your Score
                  </span>
                  <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {quizScore} / 100 (
                    {quizScore >= 80
                      ? "A+ (GPA 5.0)"
                      : quizScore >= 60
                      ? "A (GPA 4.0)"
                      : "Pass"}
                    )
                  </div>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {quizQuestions.map((q, idx) => (
              <div key={q.id} className="p-4 rounded-xl border border-border bg-muted/20 space-y-3">
                <span className="font-semibold text-xs text-foreground">
                  Question {idx + 1}: {q.q}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = quizAnswers[idx] === optIdx;
                    const isCorrect = q.correct === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => handleQuizOptionSelect(idx, optIdx)}
                        disabled={quizSubmitted}
                        className={`p-3 rounded-lg text-xs text-left border transition-all cursor-pointer flex items-center justify-between ${
                          quizSubmitted
                            ? isCorrect
                              ? "bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-semibold"
                              : isSelected
                              ? "bg-destructive/15 border-destructive text-destructive font-semibold"
                              : "border-border text-muted-foreground opacity-60"
                            : isSelected
                            ? "bg-primary text-primary-foreground border-primary font-semibold"
                            : "border-border text-foreground hover:bg-muted"
                        }`}
                      >
                        <span>{opt}</span>
                        {quizSubmitted && isCorrect && (
                          <Check className="h-4 w-4 text-emerald-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                {quizSubmitted
                  ? "Quiz completed and evaluated!"
                  : `${Object.keys(quizAnswers).length} of 3 questions answered`}
              </span>
              {!quizSubmitted ? (
                <Button
                  onClick={handleQuizSubmit}
                  disabled={Object.keys(quizAnswers).length === 0}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Submit Online Exam
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQuizAnswers({});
                    setQuizSubmitted(false);
                    setQuizScore(0);
                  }}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer"
                >
                  Retake Exam
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Student Subject Marks Details Modal */}
      <FormDialog
        open={Boolean(viewingStudentMarks)}
        onOpenChange={(open) => {
          if (!open) setViewingStudentId(null);
        }}
        title={
          viewingStudentMarks
            ? `${viewingStudentMarks.student?.user?.name || "Student"} — Subject Marks`
            : "Student Subject Marks"
        }
        description="Complete subject-wise examination marks, percentage scores, and GPA breakdown."
        icon={Award}
        badgeText="Marks Breakdown"
        maxWidth="2xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <Link href="/dashboard/results">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer border-primary/30 text-primary hover:bg-primary/10"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Result Sheets Portal
              </Button>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  handleDownloadSingleMarksheet(viewingStudentMarks as PrintableMarksheetEntry)
                }
                className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
              >
                <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                Download PDF
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  handlePrintSingleMarksheet(viewingStudentMarks as PrintableMarksheetEntry)
                }
                className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer border-chart-3/30 text-chart-3 bg-chart-3/8 hover:bg-chart-3/15"
              >
                <KubaiDuotonePrinter className="h-4 w-4" />
                Print
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setViewingStudentId(null)}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Close
              </Button>
            </div>
          </div>
        }
      >
        {viewingStudentMarks && (
          <div className="space-y-4">
            {/* Student Summary Card */}
            <div className="p-4 rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h4 className="text-sm font-bold text-foreground">
                    {viewingStudentMarks.student?.user?.name || "Student"}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {viewingStudentMarks.student?.gradeLevel?.name || "Class"} &bull;{" "}
                    {viewingStudentMarks.student?.section?.name || "Section A"} &bull; Roll{" "}
                    {viewingStudentMarks.student?.rollNumber || "-"}
                    {viewingStudentMarks.student?.admissionNumber
                      ? ` • ${viewingStudentMarks.student.admissionNumber}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`text-xs font-bold px-2.5 py-1 ${getGradeBadgeTone(
                      viewingStudentMarks.letterGrade
                    )}`}
                  >
                    Grade {viewingStudentMarks.letterGrade}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="text-xs font-bold px-2.5 py-1 bg-primary/10 text-primary border-primary/25"
                  >
                    GPA {viewingStudentMarks.gpa.toFixed(2)}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-primary/15 text-xs">
                <div className="p-2.5 rounded-lg bg-card border border-border/70">
                  <span className="text-[10px] text-muted-foreground block">Subjects Recorded</span>
                  <span className="text-sm font-bold text-foreground">
                    {viewingStudentMarks.marks.length}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/70">
                  <span className="text-[10px] text-muted-foreground block">Total Marks</span>
                  <span className="text-sm font-bold text-primary">
                    {viewingStudentMarks.totalObtained} / {viewingStudentMarks.totalMax}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-card border border-border/70">
                  <span className="text-[10px] text-muted-foreground block">Overall Average</span>
                  <span className="text-sm font-bold text-chart-2">
                    {viewingStudentMarks.percentage}%
                  </span>
                </div>
              </div>
            </div>

            {/* Subject-wise Marks Table */}
            <div className="rounded-xl border border-border overflow-hidden">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Subject &amp; Code
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Exam Session
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                      Marks Score
                    </TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right">
                      Grade &amp; GPA
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {viewingStudentMarks.marks.map((row: any, idx: number) => {
                    const maxMarks = Number(row.schedule?.totalMarks || 100);
                    const obtained = Number(row.marksObtained || 0);
                    const pct =
                      maxMarks > 0 ? Math.min(100, Math.round((obtained / maxMarks) * 100)) : 0;

                    return (
                      <TableRow
                        key={row.id}
                        className={`border-b border-border/50 ${
                          idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                        }`}
                      >
                        <TableCell className="py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-foreground">
                              {row.schedule?.subject?.name || "Subject"}
                            </span>
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/25"
                            >
                              {row.schedule?.subject?.code || "SUB"}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.examGroupName || "Examination"}
                        </TableCell>
                        <TableCell className="min-w-[130px]">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="font-bold text-foreground">{obtained}</span>
                            <span className="text-muted-foreground text-[11px]">/ {maxMarks}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full ${getProgressBarColor(pct)}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Badge
                              variant="outline"
                              className={`text-[11px] font-bold px-2 ${getGradeBadgeTone(
                                row.gradeLetter
                              )}`}
                            >
                              {row.gradeLetter || "-"}
                            </Badge>
                            <span className="text-xs font-bold text-foreground">
                              {row.gradePoint ? Number(row.gradePoint).toFixed(2) : "-"}
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </FormDialog>

      {canCreateOrEditExams && (
        <>
          <CreateExamModal
            open={showCreateExamModal}
            onOpenChange={setShowCreateExamModal}
            onSuccess={() => refetch()}
          />
          <ExamMarksImportModal
            open={showImportMarksModal}
            onOpenChange={setShowImportMarksModal}
            examGroups={examGroups.map((g: any) => ({ id: g.id, name: g.name }))}
            onImported={() => refetch()}
          />
        </>
      )}

      {/* Create / Edit Exam Schedule Modal */}
      {canCreateOrEditExams && (
        <FormDialog
          open={showScheduleModal}
          onOpenChange={(val) => {
            setShowScheduleModal(val);
            if (!val) setSchedError("");
          }}
          title={editingSchedule ? "Edit Exam Schedule" : "Add Subject Exam Schedule"}
          description={
            editingSchedule
              ? "Update exam date, slot timing, duration, or pass/max marks."
              : "Schedule a subject paper under an exam session with date, timing, and marking criteria."
          }
          icon={UimCalender}
          badgeText={editingSchedule ? "Update Schedule" : "New Schedule"}
          maxWidth="lg"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowScheduleModal(false)}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="exam-schedule-form"
                disabled={isCreatingSchedule || isUpdatingSchedule}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isCreatingSchedule || isUpdatingSchedule
                  ? "Saving..."
                  : editingSchedule
                  ? "Update Schedule"
                  : "Save Schedule"}
              </Button>
            </div>
          }
        >
          <form id="exam-schedule-form" onSubmit={handleSaveSchedule} className="space-y-4">
            {schedError && (
              <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{schedError}</span>
              </div>
            )}

            <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/[0.04] space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Examination Session *</Label>
                <ShadcnSelect
                  value={schedExamGroupId}
                  onValueChange={setSchedExamGroupId}
                  disabled={Boolean(editingSchedule)}
                  className="bg-card border-border/80"
                  options={[
                    { value: "", label: "-- Select Examination Session --" },
                    ...examGroups.map((g: any) => ({ value: g.id, label: g.name })),
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Class *</Label>
                  <ShadcnSelect
                    value={schedGradeLevelId}
                    onValueChange={(val) => {
                      setSchedGradeLevelId(val);
                      const cls = classes.find((c: any) => c.id === val);
                      const subs = cls?.subjects || [];
                      setSchedSubjectId(subs[0]?.id || "");
                    }}
                    disabled={Boolean(editingSchedule)}
                    className="bg-card border-border/80"
                    options={[
                      { value: "", label: "-- Select Class --" },
                      ...classes.map((c: any) => ({ value: c.id, label: c.name })),
                    ]}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Subject *</Label>
                  <ShadcnSelect
                    value={schedSubjectId}
                    onValueChange={setSchedSubjectId}
                    disabled={Boolean(editingSchedule)}
                    className="bg-card border-border/80"
                    options={
                      subjectsForScheduleClass.length === 0
                        ? [{ value: "", label: "No subjects found for this class" }]
                        : subjectsForScheduleClass.map((s: any) => ({
                            value: s.id,
                            label: `${s.name} (${s.code || "SUB"})`,
                          }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-chart-5/20 bg-chart-5/[0.04] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Exam Date *</Label>
                  <DatePicker
                    value={schedExamDate}
                    onChange={setSchedExamDate}
                    placeholder="Select exam date"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Start Time *</Label>
                  <Input
                    placeholder="e.g. 10:00 AM"
                    value={schedStartTime}
                    onChange={(e) => setSchedStartTime(e.target.value)}
                    className="h-9 text-xs bg-card border-border/80"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Duration (Min)</Label>
                  <Input
                    type="number"
                    min="15"
                    value={schedDuration}
                    onChange={(e) => setSchedDuration(e.target.value)}
                    className="h-9 text-xs bg-card border-border/80"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Max Marks</Label>
                  <Input
                    type="number"
                    min="1"
                    value={schedTotalMarks}
                    onChange={(e) => setSchedTotalMarks(e.target.value)}
                    className="h-9 text-xs bg-card border-border/80"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Pass Marks</Label>
                  <Input
                    type="number"
                    min="0"
                    value={schedPassMarks}
                    onChange={(e) => setSchedPassMarks(e.target.value)}
                    className="h-9 text-xs bg-card border-border/80"
                    required
                  />
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-card border border-chart-5/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                  <UimClock className="h-3.5 w-3.5 text-chart-5" />
                  Exam Time Slot Preview
                </span>
                <span className="font-bold text-foreground">
                  {schedStartTime || "10:00 AM"}
                  {computeEndTime(schedStartTime, schedDuration)
                    ? ` – ${computeEndTime(schedStartTime, schedDuration)}`
                    : ""}{" "}
                  <span className="text-chart-5">({formatDurationHours(schedDuration)})</span>
                </span>
              </div>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Delete Confirmation Modal for Exam Session / Schedule */}
      {canCreateOrEditExams && (
        <FormDialog
          open={Boolean(deletingTarget)}
          onOpenChange={(open) => !open && setDeletingTarget(null)}
          title={
            deletingTarget?.type === "group" ? "Delete Exam Session" : "Delete Subject Schedule"
          }
          description="This action cannot be undone."
          icon={IcTwotoneDelete}
          badgeText="Destructive Action"
          maxWidth="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDeletingTarget(null)}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isDeletingExamEntity}
                onClick={handleConfirmDeleteExamEntity}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                {isDeletingExamEntity ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          }
        >
          {deletingTarget && (
            <div className="p-3 rounded-xl border border-destructive/25 bg-destructive/5 text-xs space-y-1">
              <p className="font-semibold text-foreground">{deletingTarget.label}</p>
              <p className="text-muted-foreground">
                {deletingTarget.type === "group"
                  ? "Removing this examination session will also delete all attached schedules and marks."
                  : "Removing this subject schedule will delete any marks linked to this paper."}
              </p>
            </div>
          )}
        </FormDialog>
      )}
    </div>
  );
}
