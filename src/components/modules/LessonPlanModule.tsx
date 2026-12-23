"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetLessonPlansQuery,
  useCreateLessonPlanMutation,
  useToggleLessonCompleteMutation,
  useGetClassesQuery,
} from "@/redux/api/baseApi";
import {
  BookOpen,
  Plus,
  CheckCircle2,
  Sparkles,
  FileText,
  Search,
  Layers,
  Target,
  UserCheck,
  X,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import { FormDialog } from "@/components/common/FormDialog";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";
import AiTeachingAssistantPanel from "@/components/modules/AiTeachingAssistantPanel";

export default function LessonPlanModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);

  const { data: lessonsResponse, isLoading, refetch } = useGetLessonPlansQuery({
    tenantId: activeTenantId,
  });

  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [createLessonPlan, { isLoading: isCreating }] = useCreateLessonPlanMutation();
  const [toggleLessonComplete] = useToggleLessonCompleteMutation();

  const [activeModuleTab, setActiveModuleTab] = useState<"PLANS" | "AI_ASSISTANT">("PLANS");
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [topicsCovered, setTopicsCovered] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [feedback, setFeedback] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "IN_PROGRESS">("ALL");

  const lessons = lessonsResponse?.data || [];
  const classes = classesResponse?.data || [];

  const allSubjects = useMemo(
    () =>
      classes.flatMap((cls: any) =>
        (cls.subjects || []).map((sub: any) => ({
          ...sub,
          className: cls.name,
        }))
      ),
    [classes]
  );

  const completedCount = lessons.filter((l: any) => l.isCompleted).length;
  const pendingCount = lessons.filter((l: any) => !l.isCompleted).length;
  const progressPercent = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lessons.filter((plan: any) => {
      if (statusFilter === "COMPLETED" && !plan.isCompleted) return false;
      if (statusFilter === "IN_PROGRESS" && plan.isCompleted) return false;
      const gradeId = plan.subject?.gradeLevel?.id || plan.subject?.gradeLevelId || "";
      if (classFilter !== "ALL" && gradeId !== classFilter) return false;
      if (!q) return true;
      const planTitle = String(plan.title || "").toLowerCase();
      const subj = String(plan.subject?.name || "").toLowerCase();
      const code = String(plan.subject?.code || "").toLowerCase();
      const clsName = String(plan.subject?.gradeLevel?.name || "").toLowerCase();
      const obj = String(plan.objectives || "").toLowerCase();
      const topics = String(plan.topicsCovered || "").toLowerCase();
      const teacher = String(plan.teacher?.user?.name || "").toLowerCase();
      return (
        planTitle.includes(q) ||
        subj.includes(q) ||
        code.includes(q) ||
        clsName.includes(q) ||
        obj.includes(q) ||
        topics.includes(q) ||
        teacher.includes(q)
      );
    });
  }, [lessons, searchQuery, classFilter, statusFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== "" || classFilter !== "ALL" || statusFilter !== "ALL";

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;

    try {
      const chosenSubject = subjectId || allSubjects[0]?.id;
      const res = await createLessonPlan({
        title,
        objectives,
        topicsCovered,
        targetDate: targetDate || undefined,
        subjectId: chosenSubject,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Lesson plan created and scheduled into curriculum!");
        setTitle("");
        setObjectives("");
        setTopicsCovered("");
        setTargetDate("");
        setSubjectId("");
        setShowModal(false);
        refetch();
        setTimeout(() => setFeedback(""), 2500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to create lesson plan.");
    }
  };

  const handleToggle = async (lessonId: string, currentStatus: boolean) => {
    try {
      await toggleLessonComplete({
        lessonId,
        isCompleted: !currentStatus,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();
      refetch();
    } catch (err: any) {
      console.error("Failed to toggle lesson completion:", err);
    }
  };

  const canModify =
    activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "TEACHER";

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Modern Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-card to-chart-2/[0.08] p-5 sm:p-6 shadow-xs">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-primary/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-chart-2/10 blur-2xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="hidden sm:flex h-12 w-12 rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground items-center justify-center shrink-0 shadow-sm ring-4 ring-primary/10">
              <BookOpen className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold bg-primary/12 text-primary border-primary/25 px-2.5 py-0.5 rounded-full gap-1.5"
                >
                  <Sparkles className="h-3 w-3" />
                  Pedagogy &amp; Curriculum
                </Badge>
                {activeTenantName && (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {activeTenantName}
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Teacher Lesson Planning &amp; Syllabus Tracker
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Unit objectives, upcoming lecture topics, and live curriculum coverage across academic classes.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            {canModify ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveModuleTab("AI_ASSISTANT")}
                  className="h-9.5 rounded-xl px-4 text-xs font-semibold cursor-pointer border-primary/30 bg-primary/10 text-primary hover:bg-primary/15 shadow-xs transition-all"
                >
                  <Sparkles className="h-4 w-4 mr-1.5" />
                  AI Lesson &amp; Question Studio
                </Button>
                <Button
                  onClick={() => setShowModal(true)}
                  className="h-9.5 rounded-xl px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-all"
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Plan New Lesson
                </Button>
              </>
            ) : (
              <Badge
                variant="outline"
                className="text-xs py-1.5 px-3 font-semibold bg-primary/10 text-primary border-primary/25 gap-1.5 rounded-xl"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Syllabus Read-Only
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Variable-Color Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.07] via-card to-card p-5 shadow-xs hover:border-primary/35 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/75 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Total Lesson Plans</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={lessons.length} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary border border-primary/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Curriculum units planned</p>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-2/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-2/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-2 via-chart-2/75 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Syllabus Completion</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={`${progressPercent}%`} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-chart-2 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {completedCount} of {lessons.length} units taught
            </p>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-4/[0.08] via-card to-card p-5 shadow-xs hover:border-chart-4/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-4 via-chart-4/75 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Upcoming Lectures</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={pendingCount} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-4/15 text-chart-4 border border-chart-4/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <UimClock className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Scheduled ahead this term</p>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-5/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-5/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-5 via-chart-5/75 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Pedagogy Quality</p>
              <div className="text-2xl font-extrabold tracking-tight text-foreground pt-0.5">
                Exemplary
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">Aligned with national curriculum</p>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl text-xs font-semibold bg-chart-2/12 text-chart-2 border border-chart-2/25 flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Primary Workspace Switcher (Existing Lesson Plans vs AI Studio) */}
      {canModify && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
          <Button
            type="button"
            size="sm"
            variant={activeModuleTab === "PLANS" ? "default" : "ghost"}
            onClick={() => setActiveModuleTab("PLANS")}
            className="h-9 rounded-xl gap-2 text-xs font-semibold cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            Curriculum Lesson Plans
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-card text-foreground">
              {lessons.length}
            </Badge>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={activeModuleTab === "AI_ASSISTANT" ? "default" : "ghost"}
            onClick={() => setActiveModuleTab("AI_ASSISTANT")}
            className="h-9 rounded-xl gap-2 text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            AI Lesson &amp; Question Builder
          </Button>
        </div>
      )}

      {activeModuleTab === "AI_ASSISTANT" && canModify ? (
        <AiTeachingAssistantPanel
          onLessonSaved={() => {
            refetch();
            setActiveModuleTab("PLANS");
          }}
        />
      ) : (
      <>
      {/* Search & Filter Controls */}
      <div className="rounded-2xl border border-border/80 bg-card/90 p-3.5 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="relative md:col-span-6">
            <Search className="h-3.5 w-3.5 text-primary absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search by unit title, subject, objectives, or teacher..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-9 pr-8 text-xs rounded-xl bg-background border-border/80"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear lesson search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <Layers className="h-3.5 w-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <ShadcnSelect
                value={classFilter}
                onValueChange={setClassFilter}
                className="bg-background border-border/80 rounded-xl"
                options={[
                  { value: "ALL", label: "All Classes" },
                  ...classes.map((c: any) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>
          </div>

          <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-1.5">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-border/80 bg-muted/50">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                  statusFilter === "ALL"
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                All ({lessons.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("IN_PROGRESS")}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                  statusFilter === "IN_PROGRESS"
                    ? "bg-chart-4 text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Pending ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("COMPLETED")}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer",
                  statusFilter === "COMPLETED"
                    ? "bg-chart-2 text-primary-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Done ({completedCount})
              </button>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearchQuery("");
                  setClassFilter("ALL");
                  setStatusFilter("ALL");
                }}
                title="Reset filters"
                className="h-8 w-8 p-0 rounded-xl text-destructive hover:bg-destructive/10 cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Lesson Plans Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {isLoading ? (
          <Card className="col-span-full rounded-2xl border border-border/80 bg-card p-12 text-center text-xs text-muted-foreground">
            Loading lesson plans...
          </Card>
        ) : filteredLessons.length === 0 ? (
          <Card className="col-span-full rounded-2xl border border-dashed border-border bg-card/70 p-12 text-center space-y-3">
            <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground">
                {lessons.length === 0 ? "No Lesson Plans Created Yet" : "No Matching Lesson Plans"}
              </p>
              <p className="text-xs text-muted-foreground">
                {lessons.length === 0
                  ? "Schedule your first unit plan to track syllabus coverage and objectives."
                  : "Try clearing your search or status/class filters."}
              </p>
            </div>
            {lessons.length === 0 && canModify ? (
              <Button
                size="sm"
                onClick={() => setShowModal(true)}
                className="h-8.5 text-xs rounded-xl cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Create First Unit Plan
              </Button>
            ) : (
              hasActiveFilters && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchQuery("");
                    setClassFilter("ALL");
                    setStatusFilter("ALL");
                  }}
                  className="h-8 text-xs rounded-xl cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 mr-1.5" />
                  Reset Filters
                </Button>
              )
            )}
          </Card>
        ) : (
          filteredLessons.map((plan: any) => {
            const isCompleted = Boolean(plan.isCompleted);
            const className = plan.subject?.gradeLevel?.name;
            const teacherName = plan.teacher?.user?.name || "Subject Teacher";

            return (
              <Card
                key={plan.id}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border bg-card shadow-xs transition-all duration-150 hover:shadow-sm",
                  isCompleted
                    ? "border-chart-2/35 hover:border-chart-2/55"
                    : "border-border/80 hover:border-primary/35"
                )}
              >
                <div
                  className={cn(
                    "absolute inset-x-0 top-0 h-1",
                    isCompleted
                      ? "bg-gradient-to-r from-chart-2 via-chart-2/70 to-transparent"
                      : "bg-gradient-to-r from-primary via-chart-5/70 to-transparent"
                  )}
                />

                <CardHeader className="p-5 pb-3.5 border-b border-border/70 bg-gradient-to-r from-muted/30 via-card to-transparent">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {className && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-chart-5/12 text-chart-5 border-chart-5/25"
                          >
                            {className}
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border-primary/25"
                        >
                          {plan.subject?.name || "Subject"} ({plan.subject?.code || "SUB"})
                        </Badge>
                        {plan.aiGenerated && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-chart-2/12 text-chart-2 border-chart-2/30 gap-1"
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            AI Generated{plan.durationMinutes ? ` • ${plan.durationMinutes}m` : ""}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-base font-bold text-foreground leading-snug">
                        {plan.title}
                      </CardTitle>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[10px] font-bold px-2 py-0.5 rounded-full gap-1",
                          isCompleted
                            ? "bg-chart-2/12 text-chart-2 border-chart-2/30"
                            : "bg-chart-4/15 text-chart-4 border-chart-4/30"
                        )}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <UimClock className="h-3 w-3" />
                        )}
                        {isCompleted ? "Completed" : "In Progress"}
                      </Badge>
                      <Switch
                        checked={isCompleted}
                        onCheckedChange={() => handleToggle(plan.id, plan.isCompleted)}
                        aria-label={`Toggle completion for ${plan.title}`}
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-5 pt-4 space-y-3 text-xs">
                  {plan.objectives && (
                    <div className="rounded-xl border border-primary/15 bg-primary/[0.03] p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
                        <Target className="h-3.5 w-3.5 shrink-0" />
                        <span>Learning Objectives</span>
                      </div>
                      <p className="text-foreground/85 leading-relaxed text-xs">
                        {plan.objectives}
                      </p>
                    </div>
                  )}

                  {plan.topicsCovered && (
                    <div className="rounded-xl border border-border/75 bg-muted/35 p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                        <FileText className="h-3.5 w-3.5 text-chart-5 shrink-0" />
                        <span>Topics &amp; Key Exercises</span>
                      </div>
                      <p className="text-muted-foreground leading-relaxed text-xs">
                        {plan.topicsCovered}
                      </p>
                    </div>
                  )}

                  {plan.homework && (
                    <div className="rounded-xl border border-chart-4/25 bg-chart-4/[0.05] p-3 space-y-1">
                      <div className="text-[11px] font-bold text-chart-4">Homework Assignment</div>
                      <p className="text-foreground/85 leading-relaxed text-xs">{plan.homework}</p>
                    </div>
                  )}

                  {Array.isArray(plan.timeline) && plan.timeline.length > 0 && (
                    <div className="rounded-xl border border-border/75 bg-card p-3 space-y-1.5">
                      <div className="text-[11px] font-bold text-primary">
                        AI Classroom Timeline ({plan.timeline.length} phases)
                      </div>
                      <div className="space-y-1">
                        {plan.timeline.slice(0, 4).map((t: { phase: string; minutes: number; teacherActivity?: string }, i: number) => (
                          <div key={i} className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span className="font-medium text-foreground truncate pr-2">{t.phase}</span>
                            <Badge variant="outline" className="text-[10px] shrink-0">{t.minutes} min</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/8 text-primary border border-primary/20 font-semibold">
                      <UimCalender className="h-3.5 w-3.5 shrink-0" />
                      Target: {new Date(plan.targetDate).toLocaleDateString()}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-chart-2/10 text-chart-2 border border-chart-2/20 font-semibold">
                      <UserCheck className="h-3.5 w-3.5 shrink-0" />
                      {teacherName}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
      </>
      )}

      {/* Plan New Lesson Modal */}
      <FormDialog
        open={showModal}
        onOpenChange={setShowModal}
        title="Schedule New Lesson Plan"
        description="Plan pedagogical units, curriculum objectives, and lab demonstrations."
        icon={BookOpen}
        badgeText="Curriculum Planner"
        maxWidth="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/[0.04] space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Unit &amp; Schedule Details
            </p>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Lesson Unit Title *</Label>
              <Input
                placeholder="e.g. Unit 3: Newton's Laws of Motion & Momentum"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9 rounded-lg text-xs bg-card border-border/80"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Select Subject *</Label>
                <ShadcnSelect
                  value={subjectId}
                  onValueChange={setSubjectId}
                  placeholder="Select subject"
                  className="bg-card border-border/80"
                  options={allSubjects.map((sub: any) => ({
                    value: sub.id,
                    label: `${sub.name} (${sub.code}) — ${sub.className}`,
                  }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Target Completion Date</Label>
                <DatePicker
                  value={targetDate}
                  onChange={setTargetDate}
                  placeholder="Select completion date"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-chart-2/25 bg-chart-2/[0.04] space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-chart-2 flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5" />
              Pedagogical Content
            </p>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Pedagogical Objectives</Label>
              <Textarea
                rows={2}
                placeholder="What students should be able to explain or solve..."
                value={objectives}
                onChange={(e) => setObjectives(e.target.value)}
                className="text-xs bg-card border-border/80"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Key Topics &amp; Exercises</Label>
              <Textarea
                rows={2}
                placeholder="Chapter sub-sections, lab demonstrations, problem sets..."
                value={topicsCovered}
                onChange={(e) => setTopicsCovered(e.target.value)}
                className="text-xs bg-card border-border/80"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreating}
              className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreating ? "Scheduling..." : "Save Lesson Plan"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
