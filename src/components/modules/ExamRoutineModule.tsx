"use client";

import { useState, useMemo, useEffect } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetExamsQuery,
  useGetClassesQuery,
  useSaveClassExamRoutineMutation,
  useUpdateExamScheduleMutation,
  useDeleteExamEntityMutation,
} from "@/redux/api/baseApi";
import {
  Plus,
  Search,
  Layers,
  BookOpen,
  DoorOpen,
  SlidersHorizontal,
  X,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileText,
  GraduationCap,
  MoreVertical,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
import {
  computeExamEndTime,
  formatExamDurationHours,
  printClassExamRoutine,
  type PrintableExamRoutinePayload,
} from "@/lib/print-exam-routine";

interface RoutineBuilderRow {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  included: boolean;
  examDate: string;
  startTime: string;
  durationMinutes: string;
  roomNumber: string;
  totalMarks: string;
  passMarks: string;
  instructions: string;
}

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

function addDaysSkipWeekend(isoDate: string, steps: number): string {
  const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return new Date().toISOString().split("T")[0];
  let remaining = steps;
  while (remaining > 0) {
    base.setDate(base.getDate() + 1);
    const day = base.getDay(); // 5 = Fri, 6 = Sat in Bangladesh week
    if (day !== 5 && day !== 6) {
      remaining--;
    }
  }
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDayName(dateVal: string | Date): string {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { weekday: "long" });
}

function PaperActionPopover({
  subjectName,
  subjectCode,
  onEdit,
  onDelete,
}: {
  subjectName: string;
  subjectCode?: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="icon-sm"
            variant="outline"
            aria-label={`Actions for ${subjectName}`}
            title="Actions"
            className={`h-8 w-8 rounded-xl border transition-all duration-150 cursor-pointer ${
              open
                ? "border-primary/45 bg-primary/12 text-primary shadow-xs ring-2 ring-primary/15"
                : "border-border/80 bg-card text-muted-foreground hover:text-primary hover:border-primary/35 hover:bg-primary/8"
            }`}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
        }
      />
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-56 p-2 rounded-2xl border border-border/80 bg-popover/95 backdrop-blur-md shadow-xl ring-1 ring-primary/10"
      >
        <div className="px-2.5 py-2 mb-1.5 rounded-xl bg-gradient-to-r from-primary/[0.08] via-muted/40 to-chart-5/[0.06] border border-border/60 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-wider text-primary">
              Paper Actions
            </p>
            <p className="text-xs font-bold text-foreground truncate">{subjectName}</p>
          </div>
          {subjectCode && (
            <Badge
              variant="outline"
              className="text-[9px] px-1.5 py-0 bg-card text-primary border-primary/25 shrink-0"
            >
              {subjectCode}
            </Badge>
          )}
        </div>

        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onEdit();
            }}
            className="group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all duration-150 hover:bg-primary/10 cursor-pointer"
          >
            <span className="h-7 w-7 rounded-lg bg-primary/12 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <WithiconsEditDuo className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                Edit Paper Slot
              </span>
              <span className="block text-[10px] text-muted-foreground truncate">
                Date, time, hall &amp; marks
              </span>
            </div>
          </button>

          <div className="my-1 border-t border-border/60" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
            className="group w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all duration-150 hover:bg-destructive/10 cursor-pointer"
          >
            <span className="h-7 w-7 rounded-lg bg-destructive/12 text-destructive border border-destructive/20 flex items-center justify-center shrink-0">
              <IcTwotoneDelete className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-destructive">
                Delete Paper
              </span>
              <span className="block text-[10px] text-destructive/75 truncate">
                Remove from class routine
              </span>
            </div>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default function ExamRoutineModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);

  const canManageExams = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const canCreateOrEditExams = canManageExams || activeRole === "TEACHER";
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";

  const { data: examsResponse, isLoading, refetch } = useGetExamsQuery({
    tenantId: activeTenantId,
  });
  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [saveClassExamRoutine, { isLoading: isSavingRoutine }] = useSaveClassExamRoutineMutation();
  const [updateExamSchedule, { isLoading: isUpdatingPaper }] = useUpdateExamScheduleMutation();
  const [deleteExamEntity, { isLoading: isDeletingEntity }] = useDeleteExamEntityMutation();

  const examGroups: any[] = examsResponse?.data || [];
  const classes: any[] = classesResponse?.data || [];

  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");
  const [subjectQuery, setSubjectQuery] = useState("");

  useEffect(() => {
    if (!selectedGroupId && examGroups.length > 0) {
      setSelectedGroupId(examGroups[0].id);
    } else if (
      selectedGroupId &&
      examGroups.length > 0 &&
      !examGroups.some((g) => g.id === selectedGroupId)
    ) {
      setSelectedGroupId(examGroups[0].id);
    }
  }, [examGroups, selectedGroupId]);

  const activeGroup = useMemo(
    () => examGroups.find((g) => g.id === selectedGroupId) || examGroups[0] || null,
    [examGroups, selectedGroupId]
  );

  // Create Session Modal
  const [showCreateSessionModal, setShowCreateSessionModal] = useState(false);

  // Class-Wise Routine Builder Modal States
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderGroupId, setBuilderGroupId] = useState("");
  const [builderClassId, setBuilderClassId] = useState("");
  const [builderRows, setBuilderRows] = useState<RoutineBuilderRow[]>([]);
  const [builderError, setBuilderError] = useState("");
  const [builderSuccess, setBuilderSuccess] = useState("");
  const [commonStartDate, setCommonStartDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [commonStartTime, setCommonStartTime] = useState("10:00 AM");
  const [commonDuration, setCommonDuration] = useState("120");
  const [commonRoom, setCommonRoom] = useState("Main Hall");
  const [commonTotalMarks, setCommonTotalMarks] = useState("100");
  const [commonPassMarks, setCommonPassMarks] = useState("33");

  // Single Paper Edit Modal States
  const [editingPaper, setEditingPaper] = useState<any | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editStartTime, setEditStartTime] = useState("10:00 AM");
  const [editDuration, setEditDuration] = useState("120");
  const [editRoom, setEditRoom] = useState("");
  const [editTotalMarks, setEditTotalMarks] = useState("100");
  const [editPassMarks, setEditPassMarks] = useState("33");
  const [editInstructions, setEditInstructions] = useState("");
  const [editError, setEditError] = useState("");

  // Delete Paper / Class Routine Confirmation
  const [deletingPaper, setDeletingPaper] = useState<any | null>(null);
  const [deletingClassRoutine, setDeletingClassRoutine] = useState<{
    examGroupId: string;
    gradeLevelId: string;
    className: string;
    paperCount: number;
  } | null>(null);

  // Official Print Preview Modal
  const [printPreviewPayload, setPrintPreviewPayload] =
    useState<PrintableExamRoutinePayload | null>(null);

  const hydrateBuilderRows = (groupId: string, gradeLevelId: string) => {
    const group = examGroups.find((g) => g.id === groupId);
    const cls = classes.find((c) => c.id === gradeLevelId);
    const subjects: any[] = cls?.subjects || [];
    const existingSchedules: any[] = (group?.schedules || []).filter(
      (s: any) => s.gradeLevelId === gradeLevelId
    );
    const existingBySubject = new Map(existingSchedules.map((s: any) => [s.subjectId, s]));

    const baseDate = group?.startDate
      ? new Date(group.startDate).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0];
    setCommonStartDate(baseDate);

    const rows: RoutineBuilderRow[] = subjects.map((sub: any, idx: number) => {
      const existing = existingBySubject.get(sub.id);
      return {
        subjectId: sub.id,
        subjectName: sub.name,
        subjectCode: sub.code || "SUB",
        included: existingSchedules.length > 0 ? Boolean(existing) : true,
        examDate: existing?.examDate
          ? new Date(existing.examDate).toISOString().split("T")[0]
          : addDaysSkipWeekend(baseDate, idx),
        startTime: existing?.startTime || commonStartTime || "10:00 AM",
        durationMinutes: String(existing?.durationMinutes || commonDuration || "120"),
        roomNumber: existing?.roomNumber || commonRoom || "",
        totalMarks: String(existing?.totalMarks || commonTotalMarks || "100"),
        passMarks: String(existing?.passMarks || commonPassMarks || "33"),
        instructions: existing?.instructions || "",
      };
    });

    setBuilderRows(rows);
  };

  const openClassRoutineBuilder = (presetClassId?: string, presetGroupId?: string) => {
    const gId = presetGroupId || activeGroup?.id || examGroups[0]?.id || "";
    const cId =
      presetClassId ||
      (selectedClassId !== "ALL" ? selectedClassId : classes[0]?.id || "");

    setBuilderError("");
    setBuilderSuccess("");
    setBuilderGroupId(gId);
    setBuilderClassId(cId);
    if (gId && cId) {
      hydrateBuilderRows(gId, cId);
    } else {
      setBuilderRows([]);
    }
    setBuilderOpen(true);
  };

  const handleApplyCommonToAllRows = () => {
    let dayStep = 0;
    setBuilderRows((prev) =>
      prev.map((row) => {
        if (!row.included) return row;
        const nextDate = addDaysSkipWeekend(commonStartDate, dayStep);
        dayStep += 1;
        return {
          ...row,
          examDate: nextDate,
          startTime: commonStartTime || "10:00 AM",
          durationMinutes: commonDuration || "120",
          roomNumber: commonRoom,
          totalMarks: commonTotalMarks || "100",
          passMarks: commonPassMarks || "33",
        };
      })
    );
  };

  const handleToggleAllBuilderSubjects = (checked: boolean) => {
    setBuilderRows((prev) => prev.map((r) => ({ ...r, included: checked })));
  };

  const handleSaveClassRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    setBuilderError("");
    setBuilderSuccess("");

    if (!builderGroupId || !builderClassId) {
      setBuilderError("Please select an Examination Session and Class.");
      return;
    }

    const selectedItems = builderRows.filter((r) => r.included);
    if (selectedItems.length === 0) {
      setBuilderError("Please include at least one subject to build the exam routine.");
      return;
    }

    const missingDate = selectedItems.find((r) => !r.examDate);
    if (missingDate) {
      setBuilderError(`Please pick an exam date for "${missingDate.subjectName}".`);
      return;
    }

    try {
      const res = await saveClassExamRoutine({
        examGroupId: builderGroupId,
        gradeLevelId: builderClassId,
        tenantId: activeTenantId || "ideal-school",
        items: selectedItems.map((r) => ({
          subjectId: r.subjectId,
          examDate: r.examDate,
          startTime: r.startTime.trim() || "10:00 AM",
          durationMinutes: Number(r.durationMinutes) || 120,
          roomNumber: r.roomNumber.trim() || null,
          totalMarks: Number(r.totalMarks) || 100,
          passMarks: Number(r.passMarks) || 33,
          instructions: r.instructions.trim() || null,
        })),
      }).unwrap();

      setSelectedGroupId(builderGroupId);
      setBuilderSuccess(res?.message || "Class exam routine saved successfully!");
      refetch();
      setTimeout(() => {
        setBuilderOpen(false);
        setBuilderSuccess("");
      }, 700);
    } catch (err: any) {
      setBuilderError(err?.data?.message || "Failed to save class exam routine.");
    }
  };

  const openEditSinglePaper = (paper: any) => {
    setEditingPaper(paper);
    setEditDate(
      paper.examDate
        ? new Date(paper.examDate).toISOString().split("T")[0]
        : new Date().toISOString().split("T")[0]
    );
    setEditStartTime(paper.startTime || "10:00 AM");
    setEditDuration(String(paper.durationMinutes || 120));
    setEditRoom(paper.roomNumber || "");
    setEditTotalMarks(String(paper.totalMarks || 100));
    setEditPassMarks(String(paper.passMarks || 33));
    setEditInstructions(paper.instructions || "");
    setEditError("");
  };

  const handleSaveEditedPaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPaper) return;
    setEditError("");
    if (!editDate) {
      setEditError("Please choose an exam date.");
      return;
    }

    try {
      await updateExamSchedule({
        id: editingPaper.id,
        examDate: editDate,
        startTime: editStartTime.trim() || "10:00 AM",
        durationMinutes: Number(editDuration) || 120,
        roomNumber: editRoom.trim() || null,
        totalMarks: Number(editTotalMarks) || 100,
        passMarks: Number(editPassMarks) || 33,
        instructions: editInstructions.trim() || null,
      }).unwrap();
      setEditingPaper(null);
      refetch();
    } catch (err: any) {
      setEditError(err?.data?.message || "Failed to update paper schedule.");
    }
  };

  const handleConfirmDeletePaper = async () => {
    if (deletingClassRoutine) {
      try {
        await deleteExamEntity({
          type: "class_routine",
          examGroupId: deletingClassRoutine.examGroupId,
          gradeLevelId: deletingClassRoutine.gradeLevelId,
        }).unwrap();
        setDeletingClassRoutine(null);
        refetch();
      } catch {
        // global toast handles error
      }
      return;
    }

    if (!deletingPaper) return;
    try {
      await deleteExamEntity({ id: deletingPaper.id, type: "schedule" }).unwrap();
      setDeletingPaper(null);
      refetch();
    } catch {
      // global toast handles error
    }
  };

  // Schedules under active session filtered by class & subject query
  const activeSchedules = useMemo(() => {
    if (!activeGroup) return [];
    const q = subjectQuery.trim().toLowerCase();
    return (activeGroup.schedules || [])
      .filter((sch: any) => {
        if (selectedClassId !== "ALL" && sch.gradeLevelId !== selectedClassId) return false;
        if (q) {
          const sName = (sch.subject?.name || "").toLowerCase();
          const sCode = (sch.subject?.code || "").toLowerCase();
          const cName = (sch.gradeLevel?.name || "").toLowerCase();
          const room = (sch.roomNumber || "").toLowerCase();
          if (
            !sName.includes(q) &&
            !sCode.includes(q) &&
            !cName.includes(q) &&
            !room.includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a: any, b: any) => {
        const ordA = a.gradeLevel?.orderIndex ?? 99;
        const ordB = b.gradeLevel?.orderIndex ?? 99;
        if (ordA !== ordB) return ordA - ordB;
        return new Date(a.examDate).getTime() - new Date(b.examDate).getTime();
      });
  }, [activeGroup, selectedClassId, subjectQuery]);

  // Group activeSchedules by Class (GradeLevel)
  const classGroupedRoutines = useMemo(() => {
    const map = new Map<
      string,
      { gradeLevelId: string; className: string; orderIndex: number; schedules: any[] }
    >();

    for (const sch of activeSchedules) {
      const gid = sch.gradeLevelId;
      if (!map.has(gid)) {
        map.set(gid, {
          gradeLevelId: gid,
          className: sch.gradeLevel?.name || "Class",
          orderIndex: sch.gradeLevel?.orderIndex ?? 99,
          schedules: [],
        });
      }
      map.get(gid)!.schedules.push(sch);
    }

    return Array.from(map.values()).sort((a, b) => a.orderIndex - b.orderIndex);
  }, [activeSchedules]);

  const buildPrintablePayload = (
    schedules: any[],
    classTitle: string,
    showClassColumn: boolean
  ): PrintableExamRoutinePayload => {
    const tenant = activeGroup?.tenant;
    const schoolAddress = [tenant?.address, tenant?.city, tenant?.country]
      .filter(Boolean)
      .join(", ");
    const schoolContact = [tenant?.phone, tenant?.email].filter(Boolean).join(" • ");

    const sorted = [...schedules].sort((a, b) => {
      if (showClassColumn) {
        const ordA = a.gradeLevel?.orderIndex ?? 99;
        const ordB = b.gradeLevel?.orderIndex ?? 99;
        if (ordA !== ordB) return ordA - ordB;
      }
      return new Date(a.examDate).getTime() - new Date(b.examDate).getTime();
    });

    return {
      schoolName: tenant?.name || activeTenantName || "Ideal International School",
      schoolAddress,
      schoolContact,
      examName: activeGroup?.name || "Examination Routine",
      examDateRange: activeGroup
        ? `${new Date(activeGroup.startDate).toLocaleDateString()} – ${new Date(
            activeGroup.endDate
          ).toLocaleDateString()}`
        : undefined,
      classTitle,
      showClassColumn,
      rows: sorted.map((sch, index) => ({
        sl: index + 1,
        className: sch.gradeLevel?.name || "Class",
        subjectName: sch.subject?.name || "Subject",
        subjectCode: sch.subject?.code || "",
        examDate: new Date(sch.examDate).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        dayName: formatDayName(sch.examDate),
        startTime: sch.startTime || "10:00 AM",
        endTime: computeExamEndTime(sch.startTime, sch.durationMinutes || 120),
        durationLabel: formatExamDurationHours(sch.durationMinutes || 120),
        roomNumber: sch.roomNumber || "",
        totalMarks: Number(sch.totalMarks || 100),
        passMarks: Number(sch.passMarks || 33),
        instructions: sch.instructions || "",
      })),
    };
  };

  const handleOpenPrintPreview = (schedules: any[], classTitle: string, showClassColumn: boolean) => {
    setPrintPreviewPayload(buildPrintablePayload(schedules, classTitle, showClassColumn));
  };

  const earliestExamDate = useMemo(() => {
    if (activeSchedules.length === 0) return "Not Set";
    const sorted = [...activeSchedules].sort(
      (a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime()
    );
    return new Date(sorted[0].examDate).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }, [activeSchedules]);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Academic Evaluation & Timetables"
        badgeSubtext={activeTenantName}
        title="Class-Wise Exam Routine & Print Center"
        description={
          isStudentOrParent
            ? `View and print your official class-wise examination timetable and room schedule for ${activeTenantName}.`
            : "Create class-wise examination routines across subjects, assign exam halls, and print official A4 routines."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {canCreateOrEditExams && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateSessionModal(true)}
                  className="h-9 rounded-lg px-3 text-xs font-medium gap-1.5 cursor-pointer border-primary/30 hover:bg-primary/10 bg-card flex-1 sm:flex-none"
                >
                  <Plus className="h-3.5 w-3.5 text-primary" />
                  Create Exam Session
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={examGroups.length === 0 || classes.length === 0}
                  onClick={() => openClassRoutineBuilder()}
                  className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs flex-1 sm:flex-none"
                >
                  <UimCalender className="h-3.5 w-3.5" />
                  Create Class Routine
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={activeSchedules.length === 0}
              onClick={() => {
                const chosenClass =
                  selectedClassId !== "ALL"
                    ? classes.find((c) => c.id === selectedClassId)?.name || "Selected Class"
                    : "All Classes";
                handleOpenPrintPreview(activeSchedules, chosenClass, selectedClassId === "ALL");
              }}
              className="h-9 rounded-lg px-3.5 text-xs font-semibold gap-1.5 cursor-pointer border-chart-2/35 text-chart-2 bg-chart-2/8 hover:bg-chart-2/15 w-full sm:w-auto"
            >
              <KubaiDuotonePrinter className="h-4 w-4" />
              Print Routine
            </Button>
          </div>
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Exam Sessions"
          value={examGroups.length.toString()}
          description="Configured exam terms"
          icon={UimCalender}
          iconColor="text-primary"
          iconBg="bg-primary/15"
          accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
        />
        <MetricCard
          title="Scheduled Papers"
          value={activeSchedules.length.toString()}
          description={activeGroup ? activeGroup.name : "No active exam term"}
          icon={BookOpen}
          iconColor="text-chart-2"
          iconBg="bg-chart-2/15"
          accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
        />
        <MetricCard
          title="Classes Covered"
          value={classGroupedRoutines.length.toString()}
          description={isStudentOrParent ? "Your enrolled class" : "Classes with routines"}
          icon={Layers}
          iconColor="text-chart-3"
          iconBg="bg-chart-3/15"
          accentClass="border-t-2 border-t-chart-3 bg-gradient-to-br from-chart-3/[0.06] to-card"
        />
        <MetricCard
          title="First Paper Date"
          value={earliestExamDate}
          description="Earliest scheduled exam"
          icon={UimClock}
          iconColor="text-chart-5"
          iconBg="bg-chart-5/15"
          accentClass="border-t-2 border-t-chart-5 bg-gradient-to-br from-chart-5/[0.06] to-card"
        />
      </div>

      {/* Session & Class Filter Toolbar */}
      <Card className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/[0.04] via-card to-chart-5/[0.04] p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-primary/15 text-primary flex items-center justify-center">
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs font-semibold text-foreground">
              Filter &amp; Select Exam Routine (Session, Class &amp; Subject)
            </span>
          </div>
          {(selectedClassId !== "ALL" || subjectQuery.trim()) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedClassId("ALL");
                setSubjectQuery("");
              }}
              className="h-7 px-2.5 text-[11px] gap-1 cursor-pointer"
            >
              <X className="h-3 w-3" />
              Reset Filters
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4 space-y-1">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Examination Session
            </Label>
            <ShadcnSelect
              value={activeGroup?.id || ""}
              onValueChange={setSelectedGroupId}
              className="bg-card border-border/80"
              options={
                examGroups.length === 0
                  ? [{ value: "", label: "No Exam Sessions Available" }]
                  : examGroups.map((g: any) => ({
                      value: g.id,
                      label: `${g.name} (${g.schedules?.length || 0} papers)`,
                    }))
              }
            />
          </div>

          <div className="sm:col-span-4 space-y-1">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Class
            </Label>
            <ShadcnSelect
              value={selectedClassId}
              onValueChange={setSelectedClassId}
              className="bg-card border-border/80"
              options={[
                { value: "ALL", label: isStudentOrParent ? "My Class Routine" : "All Classes (Grouped)" },
                ...classes.map((c: any) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>

          <div className="sm:col-span-4 space-y-1">
            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Search Subject / Room
            </Label>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-primary absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Search subject, code, or room..."
                value={subjectQuery}
                onChange={(e) => setSubjectQuery(e.target.value)}
                className="h-9 pl-8 text-xs rounded-lg bg-card"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Class-Wise Exam Routine Content */}
      {isLoading ? (
        <Card className="rounded-xl border border-border bg-card p-12 text-center text-xs text-muted-foreground">
          Loading class-wise examination routines...
        </Card>
      ) : examGroups.length === 0 ? (
        <Card className="rounded-xl border border-border bg-card p-12 text-center space-y-3">
          <p className="text-sm font-semibold text-foreground">
            No Examination Sessions Found
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Create an examination session first (e.g. Half-Yearly or Annual Final Examination), then build class-wise exam routines.
          </p>
          {canCreateOrEditExams && (
            <div>
              <Button
                type="button"
                size="sm"
                onClick={() => setShowCreateSessionModal(true)}
                className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Create First Exam Session
              </Button>
            </div>
          )}
        </Card>
      ) : classGroupedRoutines.length === 0 ? (
        <Card className="rounded-xl border border-dashed border-primary/30 bg-card p-12 text-center space-y-3">
          <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <UimCalender className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No Exam Routine Scheduled for Selection
          </p>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            {activeGroup
              ? `No subject papers are scheduled yet under "${activeGroup.name}" for the selected class.`
              : "Select an examination session to view or create routines."}
          </p>
          {canCreateOrEditExams && activeGroup && classes.length > 0 && (
            <div>
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  openClassRoutineBuilder(
                    selectedClassId !== "ALL" ? selectedClassId : classes[0]?.id,
                    activeGroup.id
                  )
                }
                className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Class Exam Routine
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-5">
          {classGroupedRoutines.map((groupCard, cardIdx) => {
            const classTone = getClassBadgeTone(groupCard.orderIndex, groupCard.className);
            const stripeTone =
              cardIdx % 3 === 0
                ? "border-t-2 border-t-primary"
                : cardIdx % 3 === 1
                ? "border-t-2 border-t-chart-2"
                : "border-t-2 border-t-chart-5";

            return (
              <Card
                key={groupCard.gradeLevelId}
                className={`rounded-2xl border border-border/80 ${stripeTone} bg-card shadow-xs overflow-hidden`}
              >
                <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-chart-2/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 to-chart-5/20 border border-primary/25 text-primary flex items-center justify-center shrink-0 shadow-2xs mt-0.5">
                      <UimCalender className="h-5 w-5" />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={`text-xs font-bold px-2.5 py-0.5 ${classTone}`}>
                          {groupCard.className}
                        </Badge>
                        <CardTitle className="text-base font-bold text-foreground">
                          {activeGroup?.name} — Exam Routine
                        </CardTitle>
                      </div>
                      <CardDescription className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25"
                        >
                          {groupCard.schedules.length} Paper{groupCard.schedules.length === 1 ? "" : "s"}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-semibold bg-chart-2/12 text-chart-2 border-chart-2/30"
                        >
                          {groupCard.schedules.reduce(
                            (sum: number, s: any) => sum + Number(s.totalMarks || 100),
                            0
                          )}{" "}
                          Total Marks
                        </Badge>
                        {activeGroup && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-card border border-border/80 text-[11px] font-medium text-foreground/80">
                            <UimClock className="h-3 w-3 text-primary" />
                            {new Date(activeGroup.startDate).toLocaleDateString()} &ndash;{" "}
                            {new Date(activeGroup.endDate).toLocaleDateString()}
                          </span>
                        )}
                      </CardDescription>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        handleOpenPrintPreview(groupCard.schedules, groupCard.className, false)
                      }
                      className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer border-chart-2/35 text-chart-2 bg-chart-2/10 hover:bg-chart-2/15 shadow-2xs"
                    >
                      <KubaiDuotonePrinter className="h-4 w-4" />
                      Print {groupCard.className} Routine
                    </Button>
                    {canCreateOrEditExams && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            openClassRoutineBuilder(groupCard.gradeLevelId, activeGroup?.id)
                          }
                          className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer border-primary/30 text-primary bg-card hover:bg-primary hover:text-primary-foreground shadow-2xs"
                        >
                          <WithiconsEditDuo className="h-3.5 w-3.5" />
                          Edit Routine
                        </Button>
                        {activeGroup?.id && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setDeletingClassRoutine({
                                examGroupId: activeGroup.id,
                                gradeLevelId: groupCard.gradeLevelId,
                                className: groupCard.className,
                                paperCount: groupCard.schedules.length,
                              })
                            }
                            title={`Delete all papers for ${groupCard.className}`}
                            className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1 cursor-pointer border-destructive/30 text-destructive bg-destructive/8 hover:bg-destructive/15 shadow-2xs"
                          >
                            <IcTwotoneDelete className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {/* Mobile Responsive Card List */}
                  <div className="md:hidden divide-y divide-border/60">
                    {groupCard.schedules.map((sch: any, idx: number) => {
                      const durationLabel = formatExamDurationHours(sch.durationMinutes || 120);
                      const endTimeLabel = computeExamEndTime(
                        sch.startTime,
                        sch.durationMinutes || 120
                      );
                      const examDateObj = new Date(sch.examDate);

                      return (
                        <div key={`mob-${sch.id}`} className="p-4 space-y-3 hover:bg-primary/[0.02]">
                          <div className="flex items-start gap-2.5">
                            {canCreateOrEditExams && (
                              <div className="shrink-0 pt-0.5">
                                <PaperActionPopover
                                  subjectName={sch.subject?.name || "Subject"}
                                  subjectCode={sch.subject?.code || ""}
                                  onEdit={() => openEditSinglePaper(sch)}
                                  onDelete={() => setDeletingPaper(sch)}
                                />
                              </div>
                            )}

                            <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0 mt-0.5">
                              <UimCalender className="h-4 w-4" />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-foreground truncate">
                                  {sch.subject?.name || "Subject"}
                                </span>
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/25 shrink-0"
                                >
                                  {sch.subject?.code || "SUB"}
                                </Badge>
                              </div>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                {formatDayName(sch.examDate)} &bull;{" "}
                                {examDateObj.toLocaleDateString("en-GB", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <Badge
                              variant="outline"
                              className="bg-chart-2/10 text-chart-2 border-chart-2/30 gap-1 rounded-lg py-0.5"
                            >
                              <UimClock className="h-3 w-3" />
                              {sch.startTime || "10:00 AM"}
                              {endTimeLabel ? ` – ${endTimeLabel}` : ""} ({durationLabel})
                            </Badge>
                            <Badge
                              variant="outline"
                              className="bg-chart-3/10 text-chart-3 border-chart-3/25 gap-1 rounded-lg py-0.5"
                            >
                              <DoorOpen className="h-3 w-3" />
                              {sch.roomNumber || "Main Hall"}
                            </Badge>
                            <Badge
                              variant="outline"
                              className="bg-primary/10 text-primary border-primary/20 rounded-lg py-0.5"
                            >
                              Max {Number(sch.totalMarks || 100)} &bull; Pass {Number(sch.passMarks || 33)}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Modern Timetable Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-chart-2/[0.05] to-chart-5/[0.08]">
                        <TableRow className="border-b border-border/80 hover:bg-transparent">
                          {canCreateOrEditExams && (
                            <TableHead className="py-3.5 text-[10.5px] font-bold uppercase tracking-wider text-foreground/75 pl-5 w-16">
                              Actions
                            </TableHead>
                          )}
                          <TableHead
                            className={`py-3.5 text-[10.5px] font-bold uppercase tracking-wider text-foreground/75 ${
                              canCreateOrEditExams ? "" : "pl-5"
                            }`}
                          >
                            Date &amp; Day
                          </TableHead>
                          <TableHead className="py-3.5 text-[10.5px] font-bold uppercase tracking-wider text-foreground/75">
                            Subject &amp; Code
                          </TableHead>
                          <TableHead className="py-3.5 text-[10.5px] font-bold uppercase tracking-wider text-foreground/75">
                            Exam Time Slot
                          </TableHead>
                          <TableHead className="py-3.5 text-[10.5px] font-bold uppercase tracking-wider text-foreground/75">
                            Room / Hall
                          </TableHead>
                          <TableHead className="py-3.5 text-[10.5px] font-bold uppercase tracking-wider text-foreground/75 text-right pr-5">
                            Max / Pass
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {groupCard.schedules.map((sch: any, idx: number) => {
                          const durationLabel = formatExamDurationHours(
                            sch.durationMinutes || 120
                          );
                          const endTimeLabel = computeExamEndTime(
                            sch.startTime,
                            sch.durationMinutes || 120
                          );
                          const examDateObj = new Date(sch.examDate);

                          return (
                            <TableRow
                              key={sch.id}
                              className={`group border-b border-border/50 last:border-none transition-colors hover:bg-primary/[0.04] ${
                                idx % 2 === 1 ? "bg-muted/[0.18]" : "bg-card"
                              }`}
                            >
                              {canCreateOrEditExams && (
                                <TableCell className="py-3.5 pl-5 w-16">
                                  <PaperActionPopover
                                    subjectName={sch.subject?.name || "Subject"}
                                    subjectCode={sch.subject?.code || ""}
                                    onEdit={() => openEditSinglePaper(sch)}
                                    onDelete={() => setDeletingPaper(sch)}
                                  />
                                </TableCell>
                              )}
                              <TableCell className={`py-3.5 ${canCreateOrEditExams ? "" : "pl-5"}`}>
                                <div className="flex items-center gap-2.5">
                                  <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                                    <UimCalender className="h-4 w-4" />
                                  </div>
                                  <div>
                                    <div className="font-bold text-xs text-foreground">
                                      {examDateObj.toLocaleDateString("en-GB", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                      })}
                                    </div>
                                    <span className="text-[11px] text-muted-foreground">
                                      {formatDayName(sch.examDate)}
                                    </span>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="py-3.5">
                                <div className="flex items-center gap-2.5">
                                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary/15 to-chart-5/15 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                                    <BookOpen className="h-3.5 w-3.5" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-xs text-foreground truncate">
                                      {sch.subject?.name || "Subject"}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                      <Badge
                                        variant="outline"
                                        className="text-[10px] font-semibold px-1.5 py-0 bg-primary/10 text-primary border-primary/25"
                                      >
                                        {sch.subject?.code || "SUB"}
                                      </Badge>
                                      {sch.instructions && (
                                        <span
                                          className="text-[10px] text-muted-foreground truncate max-w-[190px]"
                                          title={sch.instructions}
                                        >
                                          &bull; {sch.instructions}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="py-3.5">
                                <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-chart-2/25 bg-chart-2/[0.06]">
                                  <UimClock className="h-3.5 w-3.5 text-chart-2 shrink-0" />
                                  <span className="text-xs font-semibold text-foreground whitespace-nowrap">
                                    {sch.startTime || "10:00 AM"}
                                    {endTimeLabel ? ` – ${endTimeLabel}` : ""}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-bold px-1.5 py-0 bg-chart-5/12 text-chart-5 border-chart-5/30"
                                  >
                                    {durationLabel}
                                  </Badge>
                                </div>
                              </TableCell>
                              <TableCell className="py-3.5">
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-chart-3/10 text-chart-3 border-chart-3/25 gap-1.5"
                                >
                                  <DoorOpen className="h-3.5 w-3.5" />
                                  {sch.roomNumber || "Main Hall"}
                                </Badge>
                              </TableCell>
                              <TableCell className="py-3.5 text-right pr-5">
                                <div className="inline-flex items-center justify-end gap-1 rounded-xl border border-border/70 bg-muted/30 p-1 text-[11px]">
                                  <span className="px-2 py-0.5 rounded-lg bg-primary/12 text-primary font-bold">
                                    {Number(sch.totalMarks || 100)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-lg bg-chart-2/15 text-chart-2 font-bold">
                                    Pass {Number(sch.passMarks || 33)}
                                  </span>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Card Footer Summary */}
                  <div className="px-5 py-2.5 border-t border-border/60 bg-gradient-to-r from-muted/30 via-card to-primary/[0.03] flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      Chronological schedule for{" "}
                      <strong className="text-foreground">{groupCard.className}</strong>
                    </span>
                    <span className="font-medium text-foreground/80">
                      {groupCard.schedules.length} Subject{groupCard.schedules.length === 1 ? "" : "s"}{" "}
                      &bull; Aggregate Marks:{" "}
                      <strong className="text-primary">
                        {groupCard.schedules.reduce(
                          (sum: number, s: any) => sum + Number(s.totalMarks || 100),
                          0
                        )}
                      </strong>
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Examination Session Modal */}
      {canCreateOrEditExams && (
        <CreateExamModal
          open={showCreateSessionModal}
          onOpenChange={setShowCreateSessionModal}
          onSuccess={(created) => {
            refetch();
            if (created?.id) setSelectedGroupId(created.id);
          }}
        />
      )}

      {/* Class-Wise Exam Routine Builder Modal */}
      {canCreateOrEditExams && (
        <FormDialog
          open={builderOpen}
          onOpenChange={(val) => {
            setBuilderOpen(val);
            if (!val) {
              setBuilderError("");
              setBuilderSuccess("");
            }
          }}
          title="Build Class-Wise Exam Routine"
          description="Select an examination term and class to configure subject dates, exam halls, and timings cleanly on any device."
          icon={UimCalender}
          badgeText="Class-Wise Routine"
          maxWidth="4xl"
          footer={
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 w-full">
              <span className="text-[11px] font-medium text-muted-foreground text-center sm:text-left">
                <span className="text-primary font-bold">
                  {builderRows.filter((r) => r.included).length}
                </span>{" "}
                of {builderRows.length} subject(s) selected for this class routine
              </span>
              <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBuilderOpen(false)}
                  className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer flex-1 sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="class-routine-builder-form"
                  disabled={isSavingRoutine || builderRows.length === 0}
                  className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs flex-1 sm:flex-none"
                >
                  {isSavingRoutine ? "Saving Routine..." : "Save Class Exam Routine"}
                </Button>
              </div>
            </div>
          }
        >
          <form id="class-routine-builder-form" onSubmit={handleSaveClassRoutine} className="space-y-4">
            {builderError && (
              <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{builderError}</span>
              </div>
            )}
            {builderSuccess && (
              <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-chart-2/12 text-chart-2 border border-chart-2/30">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{builderSuccess}</span>
              </div>
            )}

            {/* Step 1: Select Exam Session & Target Class */}
            <div className="p-3.5 sm:p-4 rounded-xl border border-primary/25 bg-gradient-to-r from-primary/[0.05] via-card to-chart-3/[0.05] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Examination Session *
                </Label>
                <ShadcnSelect
                  value={builderGroupId}
                  onValueChange={(val) => {
                    setBuilderGroupId(val);
                    if (val && builderClassId) hydrateBuilderRows(val, builderClassId);
                  }}
                  className="bg-card border-border/80"
                  options={examGroups.map((g: any) => ({ value: g.id, label: g.name }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold uppercase tracking-wider text-chart-3">
                  Target Class *
                </Label>
                <ShadcnSelect
                  value={builderClassId}
                  onValueChange={(val) => {
                    setBuilderClassId(val);
                    if (builderGroupId && val) hydrateBuilderRows(builderGroupId, val);
                  }}
                  className="bg-card border-border/80"
                  options={classes.map((c: any) => ({
                    value: c.id,
                    label: `${c.name} (${c.subjects?.length || 0} subjects)`,
                  }))}
                />
              </div>
            </div>

            {/* Step 2: Quick Auto-Fill Toolbar */}
            {builderRows.length > 0 && (
              <div className="p-3.5 sm:p-4 rounded-xl border border-chart-5/25 bg-gradient-to-r from-chart-5/[0.05] via-card to-primary/[0.04] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-chart-5 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Quick Schedule Auto-Fill
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleAllBuilderSubjects(true)}
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-primary/10 text-primary hover:bg-primary/15 cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleAllBuilderSubjects(false)}
                      className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-2 lg:col-span-4 space-y-1">
                    <Label className="text-[10px] font-semibold text-foreground/80">
                      First Exam Date
                    </Label>
                    <DatePicker
                      value={commonStartDate}
                      onChange={setCommonStartDate}
                      placeholder="Start date"
                    />
                  </div>
                  <div className="lg:col-span-2 space-y-1">
                    <Label className="text-[10px] font-semibold text-foreground/80">Start Time</Label>
                    <Input
                      value={commonStartTime}
                      onChange={(e) => setCommonStartTime(e.target.value)}
                      placeholder="10:00 AM"
                      className="h-9 text-xs bg-card"
                    />
                  </div>
                  <div className="lg:col-span-2 space-y-1">
                    <Label className="text-[10px] font-semibold text-foreground/80">
                      Duration (Min)
                    </Label>
                    <Input
                      type="number"
                      min="15"
                      value={commonDuration}
                      onChange={(e) => setCommonDuration(e.target.value)}
                      className="h-9 text-xs bg-card [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                  <div className="lg:col-span-2 space-y-1">
                    <Label className="text-[10px] font-semibold text-foreground/80">
                      Room / Hall
                    </Label>
                    <Input
                      value={commonRoom}
                      onChange={(e) => setCommonRoom(e.target.value)}
                      placeholder="Main Hall"
                      className="h-9 text-xs bg-card"
                    />
                  </div>
                  <div className="sm:col-span-2 lg:col-span-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleApplyCommonToAllRows}
                      className="h-9 w-full text-xs font-semibold border-chart-5/35 text-chart-5 bg-card hover:bg-chart-5/10 cursor-pointer"
                    >
                      Auto-Fill All
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Responsive Subject Routine Cards (Mobile + Desktop) */}
            {builderRows.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-border bg-muted/20 space-y-1.5">
                <p className="text-xs font-semibold text-foreground">
                  No Subjects Configured for This Class
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Add subjects to this class under Classes &amp; Subjects first, then build its exam routine here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {builderRows.map((row, idx) => {
                  const previewEnd = computeExamEndTime(row.startTime, row.durationMinutes);
                  const previewDuration = formatExamDurationHours(row.durationMinutes);

                  return (
                    <div
                      key={row.subjectId}
                      className={`rounded-xl border p-3.5 sm:p-4 transition-all ${
                        row.included
                          ? "border-primary/25 bg-gradient-to-br from-primary/[0.03] via-card to-chart-2/[0.03] shadow-xs"
                          : "border-border/60 bg-muted/25 opacity-60"
                      }`}
                    >
                      {/* Subject Card Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-border/60">
                        <label className="flex items-center gap-2.5 cursor-pointer select-none min-w-0">
                          <Checkbox
                            checked={row.included}
                            onCheckedChange={(checked) => {
                              setBuilderRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, included: checked } : r))
                              );
                            }}
                          />
                          <span className="h-6 w-6 rounded-full bg-primary/12 text-primary text-[11px] font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-foreground truncate">
                            {row.subjectName}
                          </span>
                          <Badge
                            variant="outline"
                            className="text-[10px] font-semibold px-1.5 py-0 bg-primary/10 text-primary border-primary/25 shrink-0"
                          >
                            {row.subjectCode}
                          </Badge>
                        </label>

                        {row.included ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold bg-chart-2/12 text-chart-2 border-chart-2/30 gap-1"
                            >
                              <UimClock className="h-3 w-3" />
                              {row.startTime || "10:00 AM"}
                              {previewEnd ? ` – ${previewEnd}` : ""} ({previewDuration})
                            </Badge>
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-[10px] text-muted-foreground">
                            Excluded
                          </Badge>
                        )}
                      </div>

                      {/* Responsive Input Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-2 lg:col-span-4 space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Exam Date *
                          </Label>
                          <DatePicker
                            value={row.examDate}
                            onChange={(val) =>
                              setBuilderRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, examDate: val } : r))
                              )
                            }
                            placeholder="Select date"
                            disabled={!row.included}
                          />
                        </div>

                        <div className="lg:col-span-2 space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Start Time
                          </Label>
                          <Input
                            value={row.startTime}
                            disabled={!row.included}
                            placeholder="10:00 AM"
                            onChange={(e) => {
                              const v = e.target.value;
                              setBuilderRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, startTime: v } : r))
                              );
                            }}
                            className="h-9 text-xs bg-background"
                          />
                        </div>

                        <div className="lg:col-span-2 space-y-1">
                          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Room / Hall
                          </Label>
                          <Input
                            value={row.roomNumber}
                            disabled={!row.included}
                            placeholder="Main Hall"
                            onChange={(e) => {
                              const v = e.target.value;
                              setBuilderRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, roomNumber: v } : r))
                              );
                            }}
                            className="h-9 text-xs bg-background"
                          />
                        </div>

                        <div className="sm:col-span-2 lg:col-span-4 grid grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Min
                            </Label>
                            <Input
                              type="number"
                              min="15"
                              value={row.durationMinutes}
                              disabled={!row.included}
                              onChange={(e) => {
                                const v = e.target.value;
                                setBuilderRows((prev) =>
                                  prev.map((r, i) =>
                                    i === idx ? { ...r, durationMinutes: v } : r
                                  )
                                );
                              }}
                              className="h-9 text-xs text-center font-semibold bg-background [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Max Marks
                            </Label>
                            <Input
                              type="number"
                              min="1"
                              value={row.totalMarks}
                              disabled={!row.included}
                              onChange={(e) => {
                                const v = e.target.value;
                                setBuilderRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, totalMarks: v } : r))
                                );
                              }}
                              className="h-9 text-xs text-center font-semibold bg-background [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              Pass
                            </Label>
                            <Input
                              type="number"
                              min="0"
                              value={row.passMarks}
                              disabled={!row.included}
                              onChange={(e) => {
                                const v = e.target.value;
                                setBuilderRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, passMarks: v } : r))
                                );
                              }}
                              className="h-9 text-xs text-center font-semibold bg-background [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </form>
        </FormDialog>
      )}

      {/* Single Paper Schedule Edit Modal */}
      {canCreateOrEditExams && (
        <FormDialog
          open={Boolean(editingPaper)}
          onOpenChange={(open) => {
            if (!open) setEditingPaper(null);
          }}
          title="Edit Exam Paper Slot"
          description="Update exam schedule date, hall room, timing, marks, or candidate instructions."
          icon={WithiconsEditDuo}
          badgeText="Edit Paper"
          maxWidth="xl"
          footer={
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 w-full">
              <span className="text-[11px] text-muted-foreground text-center sm:text-left">
                Changes sync immediately with the printable class routine
              </span>
              <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingPaper(null)}
                  className="h-9 rounded-lg px-4 text-xs font-medium cursor-pointer flex-1 sm:flex-none"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="edit-single-paper-form"
                  disabled={isUpdatingPaper}
                  className="h-9 rounded-lg px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs flex-1 sm:flex-none"
                >
                  {isUpdatingPaper ? "Updating..." : "Save Changes"}
                </Button>
              </div>
            </div>
          }
        >
          <form id="edit-single-paper-form" onSubmit={handleSaveEditedPaper} className="space-y-4">
            {editError && (
              <div className="p-3 rounded-lg text-xs font-medium flex items-center gap-2 bg-destructive/10 text-destructive border border-destructive/25">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{editError}</span>
              </div>
            )}

            {/* Paper Context Banner & Live Slot Preview */}
            {editingPaper && (
              <div className="p-3.5 sm:p-4 rounded-xl border border-primary/25 bg-gradient-to-r from-primary/[0.06] via-card to-chart-2/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground truncate">
                      {editingPaper.subject?.name || "Subject"}
                    </span>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold px-1.5 py-0 bg-primary/10 text-primary border-primary/25"
                    >
                      {editingPaper.subject?.code || "SUB"}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-semibold px-2 py-0 ${getClassBadgeTone(
                        editingPaper.gradeLevel?.orderIndex,
                        editingPaper.gradeLevel?.name
                      )}`}
                    >
                      {editingPaper.gradeLevel?.name || "Class"}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {activeGroup?.name || "Examination Routine"}
                    {editDate ? ` • ${formatDayName(editDate)}` : ""}
                  </p>
                </div>

                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold px-2.5 py-1 bg-chart-2/12 text-chart-2 border-chart-2/30 gap-1.5 self-start sm:self-center shrink-0"
                >
                  <UimClock className="h-3.5 w-3.5" />
                  {editStartTime || "10:00 AM"}
                  {computeExamEndTime(editStartTime, editDuration)
                    ? ` – ${computeExamEndTime(editStartTime, editDuration)}`
                    : ""}{" "}
                  ({formatExamDurationHours(editDuration)})
                </Badge>
              </div>
            )}

            {/* Section 1: Date, Time & Examination Room */}
            <div className="p-3.5 sm:p-4 rounded-xl border border-chart-2/25 bg-chart-2/[0.04] space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-md bg-chart-2/15 text-chart-2 flex items-center justify-center shrink-0">
                  <UimClock className="h-3.5 w-3.5" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-chart-2">
                  Schedule &amp; Venue
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Exam Date *
                  </Label>
                  <DatePicker value={editDate} onChange={setEditDate} placeholder="Pick exam date" />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Start Time *
                  </Label>
                  <Input
                    value={editStartTime}
                    onChange={(e) => setEditStartTime(e.target.value)}
                    placeholder="e.g. 10:00 AM"
                    required
                    className="h-9 text-xs bg-card"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Duration (Minutes) *
                  </Label>
                  <Input
                    type="number"
                    min="15"
                    value={editDuration}
                    onChange={(e) => setEditDuration(e.target.value)}
                    className="h-9 text-xs font-semibold bg-card [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Room / Exam Hall
                  </Label>
                  <Input
                    value={editRoom}
                    onChange={(e) => setEditRoom(e.target.value)}
                    placeholder="e.g. Main Hall / Room 204"
                    className="h-9 text-xs bg-card"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Marking Criteria & Instructions */}
            <div className="p-3.5 sm:p-4 rounded-xl border border-chart-5/25 bg-chart-5/[0.04] space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-md bg-chart-5/15 text-chart-5 flex items-center justify-center shrink-0">
                  <BookOpen className="h-3.5 w-3.5" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-chart-5">
                  Marking &amp; Instructions
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Max Marks *
                  </Label>
                  <Input
                    type="number"
                    min="1"
                    value={editTotalMarks}
                    onChange={(e) => setEditTotalMarks(e.target.value)}
                    className="h-9 text-xs font-semibold bg-card [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85 whitespace-nowrap">
                    Pass Marks *
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    value={editPassMarks}
                    onChange={(e) => setEditPassMarks(e.target.value)}
                    className="h-9 text-xs font-semibold bg-card [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold text-foreground/85">
                  Special Instructions (Optional)
                </Label>
                <Input
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                  placeholder="e.g. Bring geometry box and scientific calculator"
                  className="h-9 text-xs bg-card"
                />
              </div>
            </div>
          </form>
        </FormDialog>
      )}

      {/* Delete Confirmation Modal (Paper or Class Routine) */}
      {canCreateOrEditExams && (
        <FormDialog
          open={Boolean(deletingPaper || deletingClassRoutine)}
          onOpenChange={(open) => {
            if (!open) {
              setDeletingPaper(null);
              setDeletingClassRoutine(null);
            }
          }}
          title={deletingClassRoutine ? "Delete Class Exam Routine" : "Remove Paper from Routine"}
          description={
            deletingClassRoutine
              ? "This action deletes all scheduled exam papers for this class in the selected session."
              : "This action permanently deletes this scheduled subject paper."
          }
          icon={IcTwotoneDelete}
          badgeText="Permanent Removal"
          maxWidth="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDeletingPaper(null);
                  setDeletingClassRoutine(null);
                }}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isDeletingEntity}
                onClick={handleConfirmDeletePaper}
                className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer"
              >
                {isDeletingEntity ? "Removing..." : "Confirm Delete"}
              </Button>
            </div>
          }
        >
          {deletingClassRoutine ? (
            <div className="p-3 rounded-xl border border-destructive/25 bg-destructive/5 text-xs space-y-1">
              <p className="font-semibold text-foreground">
                {deletingClassRoutine.className} — {activeGroup?.name || "Exam Routine"}
              </p>
              <p className="text-muted-foreground">
                All {deletingClassRoutine.paperCount} scheduled subject paper(s) for{" "}
                {deletingClassRoutine.className} will be deleted.
              </p>
            </div>
          ) : deletingPaper ? (
            <div className="p-3 rounded-xl border border-destructive/25 bg-destructive/5 text-xs space-y-1">
              <p className="font-semibold text-foreground">
                {deletingPaper.subject?.name || "Subject"} ({deletingPaper.gradeLevel?.name || "Class"})
              </p>
              <p className="text-muted-foreground">
                Scheduled on {new Date(deletingPaper.examDate).toLocaleDateString()} at{" "}
                {deletingPaper.startTime || "10:00 AM"}.
              </p>
            </div>
          ) : null}
        </FormDialog>
      )}

      {/* Official Print Preview Modal */}
      <FormDialog
        open={Boolean(printPreviewPayload)}
        onOpenChange={(open) => !open && setPrintPreviewPayload(null)}
        title="Official Printable Exam Routine"
        description="Preview the formatted institutional routine before printing or saving as PDF."
        icon={FileText}
        badgeText="A4 Print Ready"
        maxWidth="4xl"
        footer={
          printPreviewPayload ? (
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 w-full">
              <span className="text-[11px] text-muted-foreground text-center sm:text-left">
                Clean A4 white-paper layout &bull; {printPreviewPayload.rows.length} paper(s)
              </span>
              <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPrintPreviewPayload(null)}
                  className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer flex-1 sm:flex-none"
                >
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={() => printClassExamRoutine(printPreviewPayload)}
                  className="h-9 rounded-lg px-4 text-xs font-semibold gap-1.5 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 flex-1 sm:flex-none"
                >
                  <KubaiDuotonePrinter className="h-4 w-4" />
                  Print / Save PDF
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {printPreviewPayload && (
          <div className="rounded-xl border border-border bg-white text-slate-900 p-5 sm:p-6 space-y-4 shadow-xs">
            {/* Institution Header */}
            <div className="rounded-xl border border-slate-200 border-t-4 border-t-indigo-600 bg-slate-50/80 p-4 text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold uppercase tracking-wider">
                <GraduationCap className="h-3 w-3" />
                Official Examination Routine
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 pt-1">
                {printPreviewPayload.schoolName}
              </h3>
              {(printPreviewPayload.schoolAddress || printPreviewPayload.schoolContact) && (
                <p className="text-[11px] text-slate-500">
                  {[printPreviewPayload.schoolAddress, printPreviewPayload.schoolContact]
                    .filter(Boolean)
                    .join(" • ")}
                </p>
              )}
              <p className="text-sm font-bold text-slate-800 pt-0.5">
                {printPreviewPayload.examName}
              </p>
            </div>

            {/* Metadata Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <span>
                Class: <strong className="text-slate-900">{printPreviewPayload.classTitle}</strong>
              </span>
              {printPreviewPayload.examDateRange && (
                <span>
                  Exam Window:{" "}
                  <strong className="text-slate-900">{printPreviewPayload.examDateRange}</strong>
                </span>
              )}
              <span>
                Papers: <strong className="text-slate-900">{printPreviewPayload.rows.length}</strong>
              </span>
            </div>

            {/* Printable Preview Table */}
            <div className="rounded-lg border border-slate-200 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-2.5 px-3 text-center w-10">SL</th>
                    <th className="py-2.5 px-3">Date &amp; Day</th>
                    {printPreviewPayload.showClassColumn && <th className="py-2.5 px-3">Class</th>}
                    <th className="py-2.5 px-3">Subject</th>
                    <th className="py-2.5 px-3">Time Slot</th>
                    <th className="py-2.5 px-3">Room / Hall</th>
                    <th className="py-2.5 px-3 text-right">Marks</th>
                  </tr>
                </thead>
                <tbody>
                  {printPreviewPayload.rows.map((row, i) => (
                    <tr
                      key={`${row.sl}-${row.subjectName}`}
                      className={`border-b border-slate-200/80 last:border-none ${
                        i % 2 === 1 ? "bg-slate-50/70" : "bg-white"
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center font-bold text-slate-600">{row.sl}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{row.examDate}</div>
                        <div className="text-[10px] text-slate-500">{row.dayName}</div>
                      </td>
                      {printPreviewPayload.showClassColumn && (
                        <td className="py-2.5 px-3">
                          <span className="inline-block px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
                            {row.className}
                          </span>
                        </td>
                      )}
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{row.subjectName}</div>
                        {row.subjectCode && (
                          <div className="text-[10px] font-semibold text-indigo-600">
                            {row.subjectCode}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900">
                          {row.startTime}
                          {row.endTime ? ` – ${row.endTime}` : ""}
                        </div>
                        <div className="text-[10px] text-slate-500">{row.durationLabel}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 font-medium">
                        {row.roomNumber || "Main Hall"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                        {row.totalMarks}{" "}
                        <span className="text-[10px] text-slate-500">/ {row.passMarks}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 border-l-4 border-l-indigo-600 text-[11px] text-slate-600 space-y-1">
              <p className="font-bold text-slate-800 uppercase text-[10px] tracking-wider">
                Candidate Instructions
              </p>
              <p>
                Examinees must arrive 15 minutes before the scheduled start time with valid Admit Card and School ID. Electronic devices are not permitted inside the examination hall.
              </p>
            </div>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
