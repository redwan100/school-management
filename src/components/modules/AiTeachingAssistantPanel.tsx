"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import {
  useCreateLessonPlanMutation,
  useDeleteQuestionPaperMutation,
  useGenerateAiLessonPlanMutation,
  useGenerateAiQuestionPaperMutation,
  useGetAiUsageQuery,
  useGetClassesQuery,
  useGetQuestionPapersQuery,
  useSaveQuestionPaperMutation,
  useUpdateQuestionPaperMutation,
} from "@/redux/api/baseApi";
import type {
  StructuredLessonPlan,
  StructuredQuestionPaper,
} from "@/lib/ai/education-assistant";
import {
  downloadQuestionPaperPdf,
  printQuestionPaper,
} from "@/lib/print-question-paper";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Layers,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { ShadcnSelect } from "@/components/ui/form-field";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";

const lessonFormSchema = z.object({
  classId: z.string().min(1, "Class is required"),
  subjectId: z.string().min(1, "Subject is required"),
  topic: z.string().trim().min(2, "Enter topic or chapter"),
  language: z.enum(["EN", "BN"]),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD", "MIXED"]),
  durationMinutes: z.number().int().min(15).max(180),
  additionalNotes: z.string().max(500).optional(),
});
type LessonFormValues = z.infer<typeof lessonFormSchema>;

const questionFormSchema = z.object({
  classId: z.string().min(1, "Class is required"),
  subjectId: z.string().min(1, "Subject is required"),
  topic: z.string().trim().min(2, "Enter syllabus topic or chapters"),
  language: z.enum(["EN", "BN"]),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD", "MIXED"]),
  durationMinutes: z.number().int().min(15).max(240),
  enableMcq: z.boolean(),
  mcqCount: z.number().int().min(0).max(50),
  mcqMarks: z.number().int().min(1).max(10),
  enableShort: z.boolean(),
  shortCount: z.number().int().min(0).max(30),
  shortMarks: z.number().int().min(1).max(15),
  enableCreative: z.boolean(),
  creativeCount: z.number().int().min(0).max(15),
  creativeMarks: z.number().int().min(1).max(25),
  enableFillBlanks: z.boolean(),
  fillBlanksCount: z.number().int().min(0).max(30),
  fillBlanksMarks: z.number().int().min(1).max(10),
  additionalNotes: z.string().max(500).optional(),
});
type QuestionFormValues = z.infer<typeof questionFormSchema>;

interface AiTeachingAssistantPanelProps {
  onLessonSaved?: () => void;
}

export default function AiTeachingAssistantPanel({
  onLessonSaved,
}: AiTeachingAssistantPanelProps) {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const [assistantTab, setAssistantTab] = useState<"LESSON_PLAN" | "QUESTION_PAPER">(
    "LESSON_PLAN"
  );

  const { data: classesResponse } = useGetClassesQuery({ tenantId: activeTenantId });
  const { data: usageResponse, refetch: refetchUsage } = useGetAiUsageQuery({
    tenantId: activeTenantId,
  });
  const { data: papersResponse, refetch: refetchPapers } = useGetQuestionPapersQuery({
    tenantId: activeTenantId,
  });

  const [generateAiLessonPlan, { isLoading: isGeneratingLesson }] =
    useGenerateAiLessonPlanMutation();
  const [generateAiQuestionPaper, { isLoading: isGeneratingPaper }] =
    useGenerateAiQuestionPaperMutation();
  const [createLessonPlan, { isLoading: isSavingLesson }] = useCreateLessonPlanMutation();
  const [saveQuestionPaper, { isLoading: isSavingPaper }] = useSaveQuestionPaperMutation();
  const [updateQuestionPaper, { isLoading: isUpdatingPaper }] =
    useUpdateQuestionPaperMutation();
  const [deleteQuestionPaper, { isLoading: isDeletingPaper }] =
    useDeleteQuestionPaperMutation();

  const classes = useMemo(() => classesResponse?.data || [], [classesResponse?.data]);
  const usageData = usageResponse?.data;
  const savedPapers = papersResponse?.data || [];
  const callerAllocations = usageData?.callerAllocations;

  // Scope visible classes/subjects if Teacher has explicit class allocations
  const availableClasses = useMemo(() => {
    if (
      activeRole === "TEACHER" &&
      callerAllocations?.hasExplicitAllocations &&
      Array.isArray(callerAllocations.assignedClassIds) &&
      callerAllocations.assignedClassIds.length > 0
    ) {
      return classes.filter((c: { id: string }) =>
        callerAllocations.assignedClassIds.includes(c.id)
      );
    }
    return classes;
  }, [classes, activeRole, callerAllocations]);

  // Generation progress step message
  const [progressStage, setProgressStage] = useState(0);
  useEffect(() => {
    if (!isGeneratingLesson && !isGeneratingPaper) return;
    const timer0 = setTimeout(() => setProgressStage(0), 0);
    const timer1 = setTimeout(() => setProgressStage(1), 1400);
    const timer2 = setTimeout(() => setProgressStage(2), 3000);
    return () => {
      clearTimeout(timer0);
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [isGeneratingLesson, isGeneratingPaper]);
  const activeProgressStage = isGeneratingLesson || isGeneratingPaper ? progressStage : 0;

  // Forms
  const lessonForm = useForm<LessonFormValues>({
    resolver: zodResolver(lessonFormSchema),
    defaultValues: {
      classId: "",
      subjectId: "",
      topic: "",
      language: "EN",
      difficulty: "MEDIUM",
      durationMinutes: 45,
      additionalNotes: "",
    },
  });

  const questionForm = useForm<QuestionFormValues>({
    resolver: zodResolver(questionFormSchema),
    defaultValues: {
      classId: "",
      subjectId: "",
      topic: "",
      language: "EN",
      difficulty: "MIXED",
      durationMinutes: 60,
      enableMcq: true,
      mcqCount: 5,
      mcqMarks: 1,
      enableShort: true,
      shortCount: 5,
      shortMarks: 2,
      enableCreative: true,
      creativeCount: 1,
      creativeMarks: 10,
      enableFillBlanks: false,
      fillBlanksCount: 5,
      fillBlanksMarks: 1,
      additionalNotes: "",
    },
  });

  const selectedLessonClassId = useWatch({ control: lessonForm.control, name: "classId" }) || "";
  const selectedQuestionClassId = useWatch({ control: questionForm.control, name: "classId" }) || "";

  // Auto-select first class cleanly
  useEffect(() => {
    if (availableClasses.length === 0) return;
    const firstClass = availableClasses[0];
    if (!selectedLessonClassId && firstClass?.id) {
      lessonForm.setValue("classId", firstClass.id);
    }
    if (!selectedQuestionClassId && firstClass?.id) {
      questionForm.setValue("classId", firstClass.id);
    }
  }, [availableClasses, selectedLessonClassId, selectedQuestionClassId, lessonForm, questionForm]);

  const filterSubjectsForClass = (classId: string) => {
    const cls = availableClasses.find((c: { id: string }) => c.id === classId);
    const list: Array<{ id: string; name: string; code: string }> = cls?.subjects || [];
    if (
      activeRole === "TEACHER" &&
      callerAllocations?.hasExplicitAllocations &&
      Array.isArray(callerAllocations.assignedSubjectIds) &&
      callerAllocations.assignedSubjectIds.length > 0
    ) {
      const assigned = list.filter((s) =>
        callerAllocations.assignedSubjectIds.includes(s.id)
      );
      if (assigned.length > 0) return assigned;
    }
    return list;
  };

  const lessonSubjects = useMemo(
    () => filterSubjectsForClass(selectedLessonClassId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedLessonClassId, availableClasses, activeRole, callerAllocations]
  );

  const questionSubjects = useMemo(
    () => filterSubjectsForClass(selectedQuestionClassId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedQuestionClassId, availableClasses, activeRole, callerAllocations]
  );

  const selectedLessonSubjectId = useWatch({ control: lessonForm.control, name: "subjectId" }) || "";
  useEffect(() => {
    if (lessonSubjects.length === 0) {
      lessonForm.setValue("subjectId", "");
      return;
    }
    if (!lessonSubjects.some((s) => s.id === selectedLessonSubjectId)) {
      lessonForm.setValue("subjectId", lessonSubjects[0].id);
    }
  }, [lessonSubjects, selectedLessonSubjectId, lessonForm]);

  const selectedQuestionSubjectId = useWatch({ control: questionForm.control, name: "subjectId" }) || "";
  useEffect(() => {
    if (questionSubjects.length === 0) {
      questionForm.setValue("subjectId", "");
      return;
    }
    if (!questionSubjects.some((s) => s.id === selectedQuestionSubjectId)) {
      questionForm.setValue("subjectId", questionSubjects[0].id);
    }
  }, [questionSubjects, selectedQuestionSubjectId, questionForm]);

  // Interactive Preview States
  const [draftLesson, setDraftLesson] = useState<StructuredLessonPlan | null>(null);
  const [draftLessonMeta, setDraftLessonMeta] = useState<{
    classId: string;
    className: string;
    subjectId: string;
    subjectName: string;
    language: "EN" | "BN";
    topic: string;
  } | null>(null);
  const [lessonTargetDate, setLessonTargetDate] = useState(
    () => new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10)
  );

  const [draftPaper, setDraftPaper] = useState<StructuredQuestionPaper | null>(null);
  const [editingPaperId, setEditingPaperId] = useState<string | null>(null);
  const [draftPaperMeta, setDraftPaperMeta] = useState<{
    classId: string;
    className: string;
    subjectId: string;
    subjectName: string;
    subjectCode?: string | null;
    topic: string;
    language: "EN" | "BN";
    difficulty: "EASY" | "MEDIUM" | "HARD" | "MIXED";
    durationMinutes: number;
  } | null>(null);
  const [showAnswerKeyInPreview, setShowAnswerKeyInPreview] = useState(true);
  const [printWithAnswerKey, setPrintWithAnswerKey] = useState(false);
  const [deletingPaperTarget, setDeletingPaperTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);

  // Live question totals
  const qValues = useWatch({ control: questionForm.control });
  const configuredTotalMarks =
    (qValues.enableMcq ? (qValues.mcqCount ?? 0) * (qValues.mcqMarks ?? 1) : 0) +
    (qValues.enableShort ? (qValues.shortCount ?? 0) * (qValues.shortMarks ?? 2) : 0) +
    (qValues.enableCreative ? (qValues.creativeCount ?? 0) * (qValues.creativeMarks ?? 10) : 0) +
    (qValues.enableFillBlanks ? (qValues.fillBlanksCount ?? 0) * (qValues.fillBlanksMarks ?? 1) : 0);

  const editorComputedTotalMarks = useMemo(() => {
    if (!draftPaper) return 0;
    return draftPaper.sections.reduce(
      (secAcc, sec) =>
        secAcc + sec.questions.reduce((qAcc, q) => qAcc + Number(q.marks || 0), 0),
      0
    );
  }, [draftPaper]);

  const handleGenerateLessonSubmit = async (values: LessonFormValues) => {
    try {
      const res = await generateAiLessonPlan({
        tenantId: activeTenantId,
        ...values,
      }).unwrap();
      if (res?.success && res?.data) {
        setDraftLesson(res.data);
        setDraftLessonMeta({
          classId: res.meta.classId,
          className: res.meta.className,
          subjectId: res.meta.subjectId,
          subjectName: res.meta.subjectName,
          language: res.meta.language,
          topic: values.topic,
        });
        refetchUsage();
      }
    } catch {
      // surfaced cleanly by rtkQueryToastMiddleware without duplicate toast
    }
  };

  const handleSaveAiLesson = async () => {
    if (!draftLesson || !draftLessonMeta) return;
    try {
      const objectivesText = draftLesson.learningObjectives.join(" • ");
      const topicsSummary = `${draftLessonMeta.topic} — ${draftLesson.classworkAssessment}`;
      const res = await createLessonPlan({
        title: draftLesson.title,
        objectives: objectivesText,
        topicsCovered: topicsSummary,
        durationMinutes: draftLesson.durationMinutes,
        materialsNeeded: draftLesson.materialsNeeded,
        timeline: draftLesson.timeline,
        classworkAssessment: draftLesson.classworkAssessment,
        homework: draftLesson.homework,
        language: draftLessonMeta.language,
        aiGenerated: true,
        targetDate: lessonTargetDate || undefined,
        subjectId: draftLessonMeta.subjectId,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        onLessonSaved?.();
      }
    } catch {
      // handled cleanly by toastMiddleware
    }
  };

  const handleGeneratePaperSubmit = async (values: QuestionFormValues) => {
    const counts = {
      mcq: values.enableMcq ? values.mcqCount : 0,
      short: values.enableShort ? values.shortCount : 0,
      creative: values.enableCreative ? values.creativeCount : 0,
      fillInBlanks: values.enableFillBlanks ? values.fillBlanksCount : 0,
    };

    if (counts.mcq + counts.short + counts.creative + counts.fillInBlanks === 0) {
      toast.error("Enable at least one question format with count > 0.");
      return;
    }

    try {
      const res = await generateAiQuestionPaper({
        tenantId: activeTenantId,
        classId: values.classId,
        subjectId: values.subjectId,
        topic: values.topic,
        language: values.language,
        difficulty: values.difficulty,
        durationMinutes: values.durationMinutes,
        counts,
        marksPerType: {
          mcq: values.mcqMarks,
          short: values.shortMarks,
          creative: values.creativeMarks,
          fillInBlanks: values.fillBlanksMarks,
        },
        additionalNotes: values.additionalNotes,
      }).unwrap();

      if (res?.success && res?.data) {
        setDraftPaper(res.data);
        setEditingPaperId(null);
        setDraftPaperMeta({
          classId: res.meta.classId,
          className: res.meta.className,
          subjectId: res.meta.subjectId,
          subjectName: res.meta.subjectName,
          subjectCode: res.meta.subjectCode,
          topic: values.topic,
          language: res.meta.language,
          difficulty: res.meta.difficulty,
          durationMinutes: res.meta.durationMinutes,
        });
        refetchUsage();
      }
    } catch {
      // surfaced cleanly by rtkQueryToastMiddleware without duplicate toast
    }
  };

  const handleSavePaperRecord = async (status: "DRAFT" | "FINALIZED") => {
    if (!draftPaper || !draftPaperMeta) return;
    const totalMarks = Math.max(1, editorComputedTotalMarks);
    try {
      if (editingPaperId) {
        const res = await updateQuestionPaper({
          id: editingPaperId,
          tenantId: activeTenantId,
          title: draftPaper.title,
          topic: draftPaperMeta.topic,
          language: draftPaperMeta.language,
          difficulty: draftPaperMeta.difficulty,
          totalMarks,
          durationMinutes: draftPaperMeta.durationMinutes,
          instructions: draftPaper.instructions,
          questions: draftPaper.sections,
          status,
        }).unwrap();
        if (res?.success) {
          refetchPapers();
        }
      } else {
        const res = await saveQuestionPaper({
          tenantId: activeTenantId,
          classId: draftPaperMeta.classId,
          subjectId: draftPaperMeta.subjectId,
          title: draftPaper.title,
          topic: draftPaperMeta.topic,
          language: draftPaperMeta.language,
          difficulty: draftPaperMeta.difficulty,
          totalMarks,
          durationMinutes: draftPaperMeta.durationMinutes,
          instructions: draftPaper.instructions,
          questions: draftPaper.sections,
          status,
        }).unwrap();
        if (res?.success && res?.data?.id) {
          setEditingPaperId(res.data.id);
          refetchPapers();
        }
      }
    } catch {
      // handled cleanly by toastMiddleware
    }
  };

  const handleConfirmDeletePaper = async () => {
    if (!deletingPaperTarget) return;
    try {
      const res = await deleteQuestionPaper({
        id: deletingPaperTarget.id,
        tenantId: activeTenantId,
      }).unwrap();
      if (res?.success) {
        toast.success("Question paper deleted.");
        if (editingPaperId === deletingPaperTarget.id) {
          setEditingPaperId(null);
          setDraftPaper(null);
        }
        setDeletingPaperTarget(null);
        refetchPapers();
      }
    } catch {
      setDeletingPaperTarget(null);
    }
  };

  const handleMoveQuestion = (secIdx: number, qIdx: number, direction: -1 | 1) => {
    if (!draftPaper) return;
    const nextSections = [...draftPaper.sections];
    const targetSec = { ...nextSections[secIdx] };
    const items = [...targetSec.questions];
    const swapIdx = qIdx + direction;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    [items[qIdx], items[swapIdx]] = [items[swapIdx], items[qIdx]];
    targetSec.questions = items;
    nextSections[secIdx] = targetSec;
    setDraftPaper({ ...draftPaper, sections: nextSections });
  };

  const handleDeleteQuestion = (secIdx: number, qIdx: number) => {
    if (!draftPaper) return;
    const nextSections = draftPaper.sections
      .map((sec, idx) =>
        idx === secIdx
          ? { ...sec, questions: sec.questions.filter((_, qi) => qi !== qIdx) }
          : sec
      )
      .filter((sec) => sec.questions.length > 0);
    setDraftPaper({ ...draftPaper, sections: nextSections });
  };

  const quotaPct =
    usageData?.monthlyTokenLimit > 0
      ? Math.min(
          100,
          Math.round((usageData.usedTokensThisMonth / usageData.monthlyTokenLimit) * 100)
        )
      : 0;

  const progressSteps = [
    "Analyzing topic & curriculum standards...",
    "Structuring Bloom's taxonomy activities & items...",
    "Validating structured JSON schema & marks...",
  ];

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Quota & API Key Status Strip */}
      <Card className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] p-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="text-[11px] font-bold bg-primary/12 text-primary border-primary/25 rounded-full gap-1"
              >
                <Sparkles className="h-3 w-3" />
                AI Teaching Assistant (Gemini)
              </Badge>
              <Badge
                variant="outline"
                className={cn(
                  "text-[10px] font-semibold rounded-full",
                  usageData?.hasApiKeyConfigured
                    ? "bg-chart-2/12 text-chart-2 border-chart-2/30"
                    : "bg-chart-4/15 text-chart-4 border-chart-4/30"
                )}
              >
                {usageData?.hasApiKeyConfigured
                  ? "Google API Connected"
                  : "Set GOOGLE_GENERATIVE_AI_API_KEY in .env"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Generate curriculum-aligned English or বাংলা Lesson Plans and printable Question Papers with Answer Keys.
            </p>
          </div>

          <div className="w-full lg:w-72 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-muted-foreground">
                Monthly AI Credits ({usageData?.plan || "BASIC"})
              </span>
              <span className="text-foreground">
                {usageData
                  ? `${usageData.remainingTokensThisMonth.toLocaleString()} left`
                  : "Loading..."}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-300",
                  quotaPct >= 90 ? "bg-destructive" : quotaPct >= 75 ? "bg-chart-4" : "bg-primary"
                )}
                style={{ width: `${Math.max(4, quotaPct)}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>
                Used: {Number(usageData?.usedTokensThisMonth || 0).toLocaleString()} /{" "}
                {Number(usageData?.monthlyTokenLimit || 150000).toLocaleString()} tokens
              </span>
              <span>
                Today: {usageData?.requestsToday || 0}/{usageData?.dailyRequestLimit || 40}
              </span>
            </div>
          </div>
        </div>

        {usageData && !usageData.hasApiKeyConfigured && (
          <div className="mt-3 rounded-xl border border-chart-4/30 bg-chart-4/10 px-3.5 py-2.5 text-xs text-foreground flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-chart-4 shrink-0" />
            <span>
              Add your Google API key to <code>GOOGLE_GENERATIVE_AI_API_KEY</code> inside <code>.env</code> and restart the dev server to run live AI generations.
            </span>
          </div>
        )}
      </Card>

      {/* AI Tool Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <Button
          type="button"
          size="sm"
          variant={assistantTab === "LESSON_PLAN" ? "default" : "ghost"}
          onClick={() => setAssistantTab("LESSON_PLAN")}
          className="h-9 rounded-xl gap-2 text-xs font-semibold cursor-pointer"
        >
          <BookOpen className="h-4 w-4" />
          AI Lesson Plan Generator
        </Button>
        <Button
          type="button"
          size="sm"
          variant={assistantTab === "QUESTION_PAPER" ? "default" : "ghost"}
          onClick={() => setAssistantTab("QUESTION_PAPER")}
          className="h-9 rounded-xl gap-2 text-xs font-semibold cursor-pointer"
        >
          <FileText className="h-4 w-4" />
          AI Question Paper Builder
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-card text-foreground">
            {savedPapers.length}
          </Badge>
        </Button>
      </div>

      {/* =================================================== */}
      {/* TAB 1: AI LESSON PLAN GENERATOR                     */}
      {/* =================================================== */}
      {assistantTab === "LESSON_PLAN" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Config Form */}
          <Card className="lg:col-span-4 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-4 pb-3 border-b border-border/70 bg-muted/25">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Lesson Configuration
              </CardTitle>
              <CardDescription className="text-[11px]">
                Configure class, subject, Bloom difficulty &amp; language
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4">
              <form
                onSubmit={lessonForm.handleSubmit(handleGenerateLessonSubmit)}
                className="space-y-3.5"
              >
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Class / Grade *</Label>
                  <Controller
                    control={lessonForm.control}
                    name="classId"
                    render={({ field }) => (
                      <ShadcnSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Select class"
                        options={availableClasses.map((c: { id: string; name: string }) => ({
                          value: c.id,
                          label: c.name,
                        }))}
                      />
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Subject *</Label>
                  <Controller
                    control={lessonForm.control}
                    name="subjectId"
                    render={({ field }) => (
                      <ShadcnSelect
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder={lessonSubjects.length ? "Select subject" : "No subjects in class"}
                        options={lessonSubjects.map((s) => ({
                          value: s.id,
                          label: `${s.name} (${s.code})`,
                        }))}
                      />
                    )}
                  />
                  {lessonForm.formState.errors.subjectId && (
                    <p className="text-[11px] text-destructive">
                      {lessonForm.formState.errors.subjectId.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Chapter / Topic *</Label>
                  <Input
                    {...lessonForm.register("topic")}
                    placeholder="e.g. Photosynthesis & Light Reactions"
                    className="h-9 text-xs rounded-xl"
                  />
                  {lessonForm.formState.errors.topic && (
                    <p className="text-[11px] text-destructive">
                      {lessonForm.formState.errors.topic.message}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">Language</Label>
                    <Controller
                      control={lessonForm.control}
                      name="language"
                      render={({ field }) => (
                        <ShadcnSelect
                          value={field.value}
                          onValueChange={field.onChange}
                          options={[
                            { value: "EN", label: "English" },
                            { value: "BN", label: "বাংলা (Bangla)" },
                          ]}
                        />
                      )}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">Difficulty</Label>
                    <Controller
                      control={lessonForm.control}
                      name="difficulty"
                      render={({ field }) => (
                        <ShadcnSelect
                          value={field.value}
                          onValueChange={field.onChange}
                          options={[
                            { value: "EASY", label: "Easy (Recall)" },
                            { value: "MEDIUM", label: "Medium (Apply)" },
                            { value: "HARD", label: "Hard (Analyze)" },
                            { value: "MIXED", label: "Mixed Bloom's" },
                          ]}
                        />
                      )}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Class Duration (Minutes)</Label>
                  <Input
                    type="number"
                    min={15}
                    max={180}
                    {...lessonForm.register("durationMinutes", { valueAsNumber: true })}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold">Teacher Focus Notes (Optional)</Label>
                  <Textarea
                    rows={2}
                    {...lessonForm.register("additionalNotes")}
                    placeholder="Lab demo, group activity, visual props..."
                    className="text-xs rounded-xl"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isGeneratingLesson}
                  className="w-full h-10 rounded-xl text-xs font-semibold gap-2 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isGeneratingLesson ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Generating Lesson Plan...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Generate AI Lesson Plan
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Right Panel: Interactive Editor & Preview */}
          <Card className="lg:col-span-8 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden min-h-[420px]">
            <CardHeader className="p-4 pb-3 border-b border-border/70 bg-gradient-to-r from-primary/[0.05] via-card to-chart-2/[0.05] flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">
                  Structured Lesson Plan Editor &amp; Preview
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Edit any generated section inline before saving directly into your curriculum tracker
                </CardDescription>
              </div>
              {draftLesson && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="date"
                    value={lessonTargetDate}
                    onChange={(e) => setLessonTargetDate(e.target.value)}
                    className="h-8 w-36 text-xs rounded-lg"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSavingLesson}
                    onClick={handleSaveAiLesson}
                    className="h-8 px-3.5 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer bg-chart-2 text-white hover:bg-chart-2/90"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {isSavingLesson ? "Saving..." : "Save to Lesson Plans"}
                  </Button>
                </div>
              )}
            </CardHeader>

            <CardContent className="p-4 sm:p-5">
              {isGeneratingLesson ? (
                <div className="space-y-4 py-8">
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-primary">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{progressSteps[activeProgressStage]}</span>
                  </div>
                  <div className="space-y-3 animate-pulse">
                    <div className="h-9 rounded-xl bg-muted/70 w-3/4" />
                    <div className="h-24 rounded-xl bg-muted/50" />
                    <div className="h-40 rounded-xl bg-muted/50" />
                  </div>
                </div>
              ) : draftLesson ? (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-9 space-y-1">
                      <Label className="text-[11px] font-semibold">Lesson Title</Label>
                      <Input
                        value={draftLesson.title}
                        onChange={(e) =>
                          setDraftLesson({ ...draftLesson, title: e.target.value })
                        }
                        className="h-9 text-xs font-semibold rounded-xl"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <Label className="text-[11px] font-semibold">Duration (min)</Label>
                      <Input
                        type="number"
                        value={draftLesson.durationMinutes}
                        onChange={(e) =>
                          setDraftLesson({
                            ...draftLesson,
                            durationMinutes: Number(e.target.value) || 45,
                          })
                        }
                        className="h-9 text-xs rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Learning Objectives */}
                  <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-[11px] font-bold text-primary">
                        Learning Objectives
                      </Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setDraftLesson({
                            ...draftLesson,
                            learningObjectives: [...draftLesson.learningObjectives, ""],
                          })
                        }
                        className="h-6 px-2 text-[10px] cursor-pointer"
                      >
                        <Plus className="h-3 w-3 mr-1" /> Add
                      </Button>
                    </div>
                    {draftLesson.learningObjectives.map((obj, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <Input
                          value={obj}
                          onChange={(e) => {
                            const next = [...draftLesson.learningObjectives];
                            next[idx] = e.target.value;
                            setDraftLesson({ ...draftLesson, learningObjectives: next });
                          }}
                          className="h-8 text-xs rounded-lg bg-card"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftLesson({
                              ...draftLesson,
                              learningObjectives: draftLesson.learningObjectives.filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="text-muted-foreground hover:text-destructive cursor-pointer p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Materials */}
                  <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5 space-y-2">
                    <Label className="text-[11px] font-bold">
                      Materials Needed (comma-separated)
                    </Label>
                    <Input
                      value={draftLesson.materialsNeeded.join(", ")}
                      onChange={(e) =>
                        setDraftLesson({
                          ...draftLesson,
                          materialsNeeded: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="h-8 text-xs rounded-lg bg-card"
                    />
                  </div>

                  {/* Activity Timeline */}
                  <div className="rounded-xl border border-border/80 bg-card p-3.5 space-y-2.5">
                    <Label className="text-[11px] font-bold">Lesson Activity Timeline</Label>
                    <div className="space-y-2.5">
                      {draftLesson.timeline.map((step, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-1 md:grid-cols-12 gap-2 p-2.5 rounded-lg border border-border/70 bg-muted/20"
                        >
                          <div className="md:col-span-3 space-y-1">
                            <span className="text-[10px] font-bold text-muted-foreground">
                              Phase &amp; Mins
                            </span>
                            <div className="flex gap-1.5">
                              <Input
                                value={step.phase}
                                onChange={(e) => {
                                  const next = [...draftLesson.timeline];
                                  next[idx] = { ...next[idx], phase: e.target.value };
                                  setDraftLesson({ ...draftLesson, timeline: next });
                                }}
                                className="h-8 text-xs rounded-lg bg-card"
                              />
                              <Input
                                type="number"
                                value={step.minutes}
                                onChange={(e) => {
                                  const next = [...draftLesson.timeline];
                                  next[idx] = {
                                    ...next[idx],
                                    minutes: Number(e.target.value) || 5,
                                  };
                                  setDraftLesson({ ...draftLesson, timeline: next });
                                }}
                                className="h-8 w-16 text-xs rounded-lg bg-card"
                              />
                            </div>
                          </div>
                          <div className="md:col-span-4 space-y-1">
                            <span className="text-[10px] font-bold text-muted-foreground">
                              Teacher Activity
                            </span>
                            <Textarea
                              rows={2}
                              value={step.teacherActivity}
                              onChange={(e) => {
                                const next = [...draftLesson.timeline];
                                next[idx] = { ...next[idx], teacherActivity: e.target.value };
                                setDraftLesson({ ...draftLesson, timeline: next });
                              }}
                              className="text-xs rounded-lg bg-card"
                            />
                          </div>
                          <div className="md:col-span-5 space-y-1">
                            <span className="text-[10px] font-bold text-muted-foreground">
                              Student Activity
                            </span>
                            <Textarea
                              rows={2}
                              value={step.studentActivity}
                              onChange={(e) => {
                                const next = [...draftLesson.timeline];
                                next[idx] = { ...next[idx], studentActivity: e.target.value };
                                setDraftLesson({ ...draftLesson, timeline: next });
                              }}
                              className="text-xs rounded-lg bg-card"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Classwork & Homework */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Classwork Assessment</Label>
                      <Textarea
                        rows={2}
                        value={draftLesson.classworkAssessment}
                        onChange={(e) =>
                          setDraftLesson({
                            ...draftLesson,
                            classworkAssessment: e.target.value,
                          })
                        }
                        className="text-xs rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Homework Assignment</Label>
                      <Textarea
                        rows={2}
                        value={draftLesson.homework}
                        onChange={(e) =>
                          setDraftLesson({ ...draftLesson, homework: e.target.value })
                        }
                        className="text-xs rounded-xl"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-16 text-center space-y-2.5">
                  <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-bold text-foreground">
                    Ready to Build Your Lesson Plan
                  </p>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    Select class, subject, chapter topic, and language on the left to generate a structured, inline-editable classroom plan.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* =================================================== */}
      {/* TAB 2: AI QUESTION PAPER BUILDER                    */}
      {/* =================================================== */}
      {assistantTab === "QUESTION_PAPER" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Panel: Question Builder Config */}
            <Card className="lg:col-span-4 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <CardHeader className="p-4 pb-3 border-b border-border/70 bg-muted/25 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <Layers className="h-4 w-4 text-primary" />
                    Exam Paper Blueprint
                  </CardTitle>
                  <CardDescription className="text-[11px]">
                    Configure MCQ, Short, Creative (CQ) &amp; Blanks
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className="text-[11px] font-bold bg-primary/10 text-primary border-primary/25"
                >
                  {configuredTotalMarks} Marks
                </Badge>
              </CardHeader>
              <CardContent className="p-4">
                <form
                  onSubmit={questionForm.handleSubmit(handleGeneratePaperSubmit)}
                  className="space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">Class / Grade *</Label>
                    <Controller
                      control={questionForm.control}
                      name="classId"
                      render={({ field }) => (
                        <ShadcnSelect
                          value={field.value}
                          onValueChange={field.onChange}
                          placeholder="Select class"
                          options={availableClasses.map((c: { id: string; name: string }) => ({
                            value: c.id,
                            label: c.name,
                          }))}
                        />
                      )}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">Subject *</Label>
                    <Controller
                      control={questionForm.control}
                      name="subjectId"
                      render={({ field }) => (
                        <ShadcnSelect
                          value={field.value}
                          onValueChange={field.onChange}
                          placeholder={
                            questionSubjects.length ? "Select subject" : "No subjects in class"
                          }
                          options={questionSubjects.map((s) => ({
                            value: s.id,
                            label: `${s.name} (${s.code})`,
                          }))}
                        />
                      )}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold">Chapter / Syllabus Topic *</Label>
                    <Input
                      {...questionForm.register("topic")}
                      placeholder="e.g. Algebra, Quadratic Equations"
                      className="h-9 text-xs rounded-xl"
                    />
                    {questionForm.formState.errors.topic && (
                      <p className="text-[11px] text-destructive">
                        {questionForm.formState.errors.topic.message}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Language</Label>
                      <Controller
                        control={questionForm.control}
                        name="language"
                        render={({ field }) => (
                          <ShadcnSelect
                            value={field.value}
                            onValueChange={field.onChange}
                            options={[
                              { value: "EN", label: "English" },
                              { value: "BN", label: "বাংলা" },
                            ]}
                          />
                        )}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Difficulty</Label>
                      <Controller
                        control={questionForm.control}
                        name="difficulty"
                        render={({ field }) => (
                          <ShadcnSelect
                            value={field.value}
                            onValueChange={field.onChange}
                            options={[
                              { value: "EASY", label: "Easy" },
                              { value: "MEDIUM", label: "Medium" },
                              { value: "HARD", label: "Hard" },
                              { value: "MIXED", label: "Mixed" },
                            ]}
                          />
                        )}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold">Time (min)</Label>
                      <Input
                        type="number"
                        min={15}
                        max={240}
                        {...questionForm.register("durationMinutes", { valueAsNumber: true })}
                        className="h-9 text-xs rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Format Counters */}
                  <div className="rounded-xl border border-border/80 bg-muted/20 p-3 space-y-2.5 text-xs">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Question Formats &amp; Marks
                    </p>

                    {[
                      {
                        label: "MCQ (4 Options)",
                        enableKey: "enableMcq" as const,
                        countKey: "mcqCount" as const,
                        marksKey: "mcqMarks" as const,
                      },
                      {
                        label: "Short Questions",
                        enableKey: "enableShort" as const,
                        countKey: "shortCount" as const,
                        marksKey: "shortMarks" as const,
                      },
                      {
                        label: "Creative / CQ (সৃজনশীল)",
                        enableKey: "enableCreative" as const,
                        countKey: "creativeCount" as const,
                        marksKey: "creativeMarks" as const,
                      },
                      {
                        label: "Fill-in-the-Blanks",
                        enableKey: "enableFillBlanks" as const,
                        countKey: "fillBlanksCount" as const,
                        marksKey: "fillBlanksMarks" as const,
                      },
                    ].map((row) => {
                      const enabled = Boolean(qValues[row.enableKey]);
                      return (
                        <div
                          key={row.enableKey}
                          className="grid grid-cols-12 items-center gap-2"
                        >
                          <div className="col-span-6 flex items-center gap-2">
                            <Controller
                              control={questionForm.control}
                              name={row.enableKey}
                              render={({ field }) => (
                                <Checkbox
                                  checked={field.value}
                                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                                />
                              )}
                            />
                            <span className="text-[11px] font-medium truncate">{row.label}</span>
                          </div>
                          <div className="col-span-3">
                            <Input
                              type="number"
                              min={0}
                              max={50}
                              disabled={!enabled}
                              {...questionForm.register(row.countKey, { valueAsNumber: true })}
                              placeholder="Qty"
                              className="h-7 text-[11px] rounded-lg px-2"
                            />
                          </div>
                          <div className="col-span-3 flex items-center gap-1">
                            <Input
                              type="number"
                              min={1}
                              max={25}
                              disabled={!enabled}
                              {...questionForm.register(row.marksKey, { valueAsNumber: true })}
                              placeholder="M"
                              className="h-7 text-[11px] rounded-lg px-2"
                            />
                            <span className="text-[10px] text-muted-foreground">m</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <Button
                    type="submit"
                    disabled={isGeneratingPaper}
                    className="w-full h-10 rounded-xl text-xs font-semibold gap-2 cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    {isGeneratingPaper ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Building Question Paper...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Generate Question Paper
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Right Panel: Question Editor, Answer Key & Print */}
            <Card className="lg:col-span-8 rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden min-h-[460px]">
              <CardHeader className="p-4 pb-3 border-b border-border/70 bg-gradient-to-r from-primary/[0.05] via-card to-chart-5/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    Interactive Question Paper Studio
                    {draftPaper && (
                      <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary">
                        {editorComputedTotalMarks} Total Marks
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="text-[11px]">
                    Edit questions inline, reorder, toggle Teacher Answer Key &amp; print A4 exam copies
                  </CardDescription>
                </div>

                {draftPaper && draftPaperMeta && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAnswerKeyInPreview((v) => !v)}
                      className="h-8 px-2.5 rounded-lg text-[11px] font-semibold gap-1.5 cursor-pointer"
                    >
                      {showAnswerKeyInPreview ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      {showAnswerKeyInPreview ? "Hide Key" : "Show Key"}
                    </Button>

                    <div className="flex items-center gap-1.5 px-2.5 h-8 rounded-lg border border-border bg-muted/30 text-[11px]">
                      <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                      <span>Answer Key Print</span>
                      <Switch
                        checked={printWithAnswerKey}
                        onCheckedChange={setPrintWithAnswerKey}
                        aria-label="Toggle print with answer key"
                      />
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        downloadQuestionPaperPdf(
                          draftPaper,
                          {
                            schoolName: activeTenantName || "Ideal International School",
                            className: draftPaperMeta.className,
                            subjectName: draftPaperMeta.subjectName,
                            subjectCode: draftPaperMeta.subjectCode,
                            topic: draftPaperMeta.topic,
                            language: draftPaperMeta.language,
                            difficulty: draftPaperMeta.difficulty,
                            totalMarks: editorComputedTotalMarks,
                            durationMinutes: draftPaperMeta.durationMinutes,
                          },
                          printWithAnswerKey
                        )
                      }
                      className="h-8 px-2.5 rounded-lg text-[11px] font-semibold gap-1 cursor-pointer border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    >
                      <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                      PDF
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        printQuestionPaper(
                          draftPaper,
                          {
                            schoolName: activeTenantName || "Ideal International School",
                            className: draftPaperMeta.className,
                            subjectName: draftPaperMeta.subjectName,
                            subjectCode: draftPaperMeta.subjectCode,
                            topic: draftPaperMeta.topic,
                            language: draftPaperMeta.language,
                            difficulty: draftPaperMeta.difficulty,
                            totalMarks: editorComputedTotalMarks,
                            durationMinutes: draftPaperMeta.durationMinutes,
                          },
                          printWithAnswerKey
                        )
                      }
                      className="h-8 px-3 rounded-lg text-[11px] font-semibold gap-1.5 cursor-pointer border-chart-3/30 bg-chart-3/10 text-chart-3"
                    >
                      <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                      {printWithAnswerKey ? "Print Answer Key" : "Print Question Paper"}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSavingPaper || isUpdatingPaper}
                      onClick={() => handleSavePaperRecord("DRAFT")}
                      className="h-8 px-3 rounded-lg text-[11px] font-semibold gap-1 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Draft
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      disabled={isSavingPaper || isUpdatingPaper}
                      onClick={() => handleSavePaperRecord("FINALIZED")}
                      className="h-8 px-3 rounded-lg text-[11px] font-semibold gap-1 cursor-pointer bg-primary text-primary-foreground"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Finalize
                    </Button>
                  </div>
                )}
              </CardHeader>

              <CardContent className="p-4 sm:p-5">
                {isGeneratingPaper ? (
                  <div className="space-y-4 py-8">
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-primary">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{progressSteps[activeProgressStage]}</span>
                    </div>
                    <div className="space-y-3 animate-pulse">
                      <div className="h-9 rounded-xl bg-muted/70 w-2/3" />
                      <div className="h-28 rounded-xl bg-muted/50" />
                      <div className="h-36 rounded-xl bg-muted/50" />
                    </div>
                  </div>
                ) : draftPaper ? (
                  <div className="space-y-4 text-xs">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-semibold">Exam Paper Title</Label>
                      <Input
                        value={draftPaper.title}
                        onChange={(e) =>
                          setDraftPaper({ ...draftPaper, title: e.target.value })
                        }
                        className="h-9 text-xs font-bold rounded-xl"
                      />
                    </div>

                    {draftPaper.sections.map((section, secIdx) => (
                      <div
                        key={secIdx}
                        className="rounded-xl border border-border/80 bg-muted/15 p-3.5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border/70">
                          <Input
                            value={section.sectionTitle}
                            onChange={(e) => {
                              const next = [...draftPaper.sections];
                              next[secIdx] = { ...next[secIdx], sectionTitle: e.target.value };
                              setDraftPaper({ ...draftPaper, sections: next });
                            }}
                            className="h-8 text-xs font-bold max-w-md bg-card"
                          />
                          <Badge variant="outline" className="text-[10px] bg-card">
                            {section.questionType} &bull;{" "}
                            {section.questions.reduce((acc, q) => acc + Number(q.marks || 0), 0)}{" "}
                            Marks
                          </Badge>
                        </div>

                        <div className="space-y-3">
                          {section.questions.map((q, qIdx) => (
                            <div
                              key={qIdx}
                              className="rounded-xl border border-border/80 bg-card p-3 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-bold text-primary pt-1.5">Q{qIdx + 1}.</span>
                                <Textarea
                                  rows={2}
                                  value={q.questionText}
                                  onChange={(e) => {
                                    const next = [...draftPaper.sections];
                                    const qs = [...next[secIdx].questions];
                                    qs[qIdx] = { ...qs[qIdx], questionText: e.target.value };
                                    next[secIdx] = { ...next[secIdx], questions: qs };
                                    setDraftPaper({ ...draftPaper, sections: next });
                                  }}
                                  className="text-xs flex-1"
                                />
                                <div className="flex items-center gap-1 shrink-0">
                                  <Input
                                    type="number"
                                    min={1}
                                    value={q.marks}
                                    onChange={(e) => {
                                      const next = [...draftPaper.sections];
                                      const qs = [...next[secIdx].questions];
                                      qs[qIdx] = {
                                        ...qs[qIdx],
                                        marks: Math.max(1, Number(e.target.value) || 1),
                                      };
                                      next[secIdx] = { ...next[secIdx], questions: qs };
                                      setDraftPaper({ ...draftPaper, sections: next });
                                    }}
                                    className="h-7 w-14 text-xs text-center"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleMoveQuestion(secIdx, qIdx, -1)}
                                    className="p-1 rounded hover:bg-muted cursor-pointer"
                                    title="Move up"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveQuestion(secIdx, qIdx, 1)}
                                    className="p-1 rounded hover:bg-muted cursor-pointer"
                                    title="Move down"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteQuestion(secIdx, qIdx)}
                                    className="p-1 rounded hover:bg-destructive/15 text-destructive cursor-pointer"
                                    title="Remove question"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* MCQ Options Editor */}
                              {section.questionType === "MCQ" &&
                                Array.isArray(q.options) &&
                                q.options.length > 0 && (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-6">
                                    {q.options.map((opt, oIdx) => (
                                      <Input
                                        key={oIdx}
                                        value={opt}
                                        onChange={(e) => {
                                          const next = [...draftPaper.sections];
                                          const qs = [...next[secIdx].questions];
                                          const opts = [...(qs[qIdx].options || [])];
                                          opts[oIdx] = e.target.value;
                                          qs[qIdx] = { ...qs[qIdx], options: opts };
                                          next[secIdx] = { ...next[secIdx], questions: qs };
                                          setDraftPaper({ ...draftPaper, sections: next });
                                        }}
                                        className="h-7 text-[11px]"
                                      />
                                    ))}
                                  </div>
                                )}

                              {/* CQ Sub-questions Editor */}
                              {Array.isArray(q.subQuestions) && q.subQuestions.length > 0 && (
                                <div className="space-y-1.5 pl-6">
                                  {q.subQuestions.map((sub, subIdx) => (
                                    <div key={subIdx} className="flex items-center gap-2">
                                      <Badge variant="outline" className="text-[10px]">
                                        {sub.label}) [{sub.marks}]
                                      </Badge>
                                      <Input
                                        value={sub.prompt}
                                        onChange={(e) => {
                                          const next = [...draftPaper.sections];
                                          const qs = [...next[secIdx].questions];
                                          const subs = [...(qs[qIdx].subQuestions || [])];
                                          subs[subIdx] = {
                                            ...subs[subIdx],
                                            prompt: e.target.value,
                                          };
                                          qs[qIdx] = { ...qs[qIdx], subQuestions: subs };
                                          next[secIdx] = { ...next[secIdx], questions: qs };
                                          setDraftPaper({ ...draftPaper, sections: next });
                                        }}
                                        className="h-7 text-[11px]"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}

                              {showAnswerKeyInPreview && (
                                <div className="ml-6 rounded-lg border border-chart-2/25 bg-chart-2/10 p-2 space-y-1">
                                  <Label className="text-[10px] font-bold text-chart-2">
                                    Answer Key / Marking Rubric
                                  </Label>
                                  <Input
                                    value={q.correctAnswer}
                                    onChange={(e) => {
                                      const next = [...draftPaper.sections];
                                      const qs = [...next[secIdx].questions];
                                      qs[qIdx] = { ...qs[qIdx], correctAnswer: e.target.value };
                                      next[secIdx] = { ...next[secIdx], questions: qs };
                                      setDraftPaper({ ...draftPaper, sections: next });
                                    }}
                                    className="h-7 text-[11px] bg-card"
                                  />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-16 text-center space-y-2.5">
                    <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
                      <FileText className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-foreground">
                      Ready to Generate Exam Questions
                    </p>
                    <p className="text-xs text-muted-foreground max-w-md mx-auto">
                      Choose MCQ, Short, Creative (CQ), or Fill-in-the-Blanks counts on the left to craft a printable question paper with matching teacher answer keys.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Saved Question Papers Repository */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-4 pb-3 border-b border-border/70 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-sm font-bold">
                  Saved Question Papers ({savedPapers.length})
                </CardTitle>
                <CardDescription className="text-[11px]">
                  Load any saved draft/finalized paper to edit inline or print Student / Answer Key copies
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              {savedPapers.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No question papers saved yet for this institution.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {savedPapers.map((paper: {
                    id: string;
                    title: string;
                    topic: string;
                    language: "EN" | "BN";
                    difficulty: "EASY" | "MEDIUM" | "HARD" | "MIXED";
                    totalMarks: number;
                    durationMinutes: number;
                    status: "DRAFT" | "FINALIZED";
                    classId: string;
                    subjectId: string;
                    instructions?: string[];
                    questions: StructuredQuestionPaper["sections"];
                    gradeLevel?: { name: string };
                    subject?: { name: string; code: string };
                  }) => (
                    <div
                      key={paper.id}
                      className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-2.5 hover:border-primary/35 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap gap-1 mb-1">
                            <Badge variant="outline" className="text-[10px]">
                              {paper.gradeLevel?.name || "Class"}
                            </Badge>
                            <Badge variant="outline" className="text-[10px] text-primary">
                              {paper.subject?.name || "Subject"}
                            </Badge>
                            <Badge
                              variant={paper.status === "FINALIZED" ? "success" : "outline"}
                              className="text-[10px]"
                            >
                              {paper.status}
                            </Badge>
                          </div>
                          <h4 className="text-xs font-bold text-foreground truncate">
                            {paper.title}
                          </h4>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {paper.topic} &bull; {paper.totalMarks} Marks &bull; {paper.durationMinutes}m
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDeletingPaperTarget({ id: paper.id, title: paper.title })
                          }
                          className="p-1.5 rounded-lg hover:bg-destructive/15 text-destructive cursor-pointer shrink-0"
                          title="Delete paper"
                        >
                          <IcTwotoneDelete className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDraftPaper({
                              title: paper.title,
                              instructions: Array.isArray(paper.instructions)
                                ? paper.instructions
                                : [],
                              sections: Array.isArray(paper.questions) ? paper.questions : [],
                            });
                            setEditingPaperId(paper.id);
                            setDraftPaperMeta({
                              classId: paper.classId,
                              className: paper.gradeLevel?.name || "Class",
                              subjectId: paper.subjectId,
                              subjectName: paper.subject?.name || "Subject",
                              subjectCode: paper.subject?.code,
                              topic: paper.topic,
                              language: paper.language,
                              difficulty: paper.difficulty,
                              durationMinutes: paper.durationMinutes,
                            });
                            toast.success("Loaded paper into editor!");
                          }}
                          className="h-7 px-2.5 text-[11px] rounded-lg flex-1 cursor-pointer"
                        >
                          Edit in Studio
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            printQuestionPaper(
                              {
                                title: paper.title,
                                instructions: Array.isArray(paper.instructions)
                                  ? paper.instructions
                                  : [],
                                sections: Array.isArray(paper.questions) ? paper.questions : [],
                              },
                              {
                                schoolName: activeTenantName || "Ideal International School",
                                className: paper.gradeLevel?.name || "Class",
                                subjectName: paper.subject?.name || "Subject",
                                subjectCode: paper.subject?.code,
                                topic: paper.topic,
                                language: paper.language,
                                difficulty: paper.difficulty,
                                totalMarks: paper.totalMarks,
                                durationMinutes: paper.durationMinutes,
                              },
                              false
                            )
                          }
                          className="h-7 px-2.5 text-[11px] rounded-lg gap-1 cursor-pointer"
                        >
                          <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                          Print
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingPaperTarget)}
        onOpenChange={(open) => !open && setDeletingPaperTarget(null)}
        title="Delete Saved Question Paper?"
        description={`This will permanently remove "${deletingPaperTarget?.title || ""}" from this school's question bank.`}
        confirmLabel={isDeletingPaper ? "Deleting..." : "Delete Paper"}
        variant="destructive"
        isLoading={isDeletingPaper}
        onConfirm={handleConfirmDeletePaper}
      />
    </div>
  );
}
