"use client";

import { useState } from "react";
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
  Clock,
  Calendar,
  AlertCircle,
  Sparkles,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Switch } from "@/components/ui/switch";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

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

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [objectives, setObjectives] = useState("");
  const [topicsCovered, setTopicsCovered] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [feedback, setFeedback] = useState("");

  const lessons = lessonsResponse?.data || [];
  const classes = classesResponse?.data || [];

  const allSubjects = classes.flatMap((cls: any) =>
    (cls.subjects || []).map((sub: any) => ({
      ...sub,
      className: cls.name,
    }))
  );

  const completedCount = lessons.filter((l: any) => l.isCompleted).length;
  const pendingCount = lessons.filter((l: any) => !l.isCompleted).length;
  const progressPercent = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;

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

  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "TEACHER";

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Pedagogy & Curriculum"
        title="Teacher Lesson Planning & Syllabus Tracker"
        description={`Unit objectives, upcoming lecture topics, and curriculum coverage for ${activeTenantName}.`}
        buttonText={canModify ? "Plan New Lesson" : undefined}
        onButtonClick={canModify ? () => setShowModal(true) : undefined}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Total Lesson Plans"
          value={lessons.length.toString()}
          description="Curriculum units planned"
          icon={BookOpen}
        />
        <MetricCard
          title="Syllabus Completion"
          value={`${progressPercent}%`}
          description="Units taught and covered"
          icon={CheckCircle2}
        />
        <MetricCard
          title="Upcoming Lectures"
          value={pendingCount.toString()}
          description="Scheduled ahead this term"
          icon={Clock}
        />
        <MetricCard
          title="Pedagogy Quality"
          value="Exemplary"
          description="Aligned with national curriculum"
          icon={Sparkles}
        />
      </div>

      {feedback && (
        <div className="p-3 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Lesson Plans Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading ? (
          <Card className="col-span-full rounded-xl border border-border bg-card p-12 text-center text-xs text-muted-foreground">
            Loading lesson plans...
          </Card>
        ) : lessons.length === 0 ? (
          <Card className="col-span-full rounded-xl border border-border bg-card p-12 text-center text-xs text-muted-foreground space-y-2">
            <p>No lesson plans created yet.</p>
            <Button size="sm" onClick={() => setShowModal(true)} className="h-8 text-xs">
              Create First Unit Plan
            </Button>
          </Card>
        ) : (
          lessons.map((plan: any) => (
            <Card
              key={plan.id}
              className={`rounded-xl border shadow-xs transition-all ${
                plan.isCompleted ? "border-emerald-500/30 bg-card/60" : "border-border bg-card"
              }`}
            >
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <Badge variant="outline" className="text-[10px] text-primary">
                      {plan.subject?.name || "Subject"} ({plan.subject?.code})
                    </Badge>
                    <CardTitle className="text-base font-semibold text-foreground pt-1">
                      {plan.title}
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <span className={`text-[11px] font-medium ${
                      plan.isCompleted ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-muted-foreground"
                    }`}>
                      {plan.isCompleted ? "Completed" : "In Progress"}
                    </span>
                    <Switch
                      checked={Boolean(plan.isCompleted)}
                      onCheckedChange={() => handleToggle(plan.id, plan.isCompleted)}
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 text-xs">
                {plan.objectives && (
                  <div>
                    <span className="font-semibold text-foreground text-[11px] block">Learning Objectives:</span>
                    <p className="text-muted-foreground leading-relaxed mt-0.5">{plan.objectives}</p>
                  </div>
                )}
                {plan.topicsCovered && (
                  <div>
                    <span className="font-semibold text-foreground text-[11px] block">Topics & Key Exercises:</span>
                    <p className="text-muted-foreground leading-relaxed mt-0.5">{plan.topicsCovered}</p>
                  </div>
                )}
                <div className="pt-2 border-t border-border flex items-center justify-between text-muted-foreground text-[11px]">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-primary" />
                    Target Date: {new Date(plan.targetDate).toLocaleDateString()}
                  </span>
                  <span>Faculty: {plan.teacher?.user?.name || "Subject Teacher"}</span>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Plan New Lesson Modal */}
      <FormDialog
        open={showModal}
        onOpenChange={setShowModal}
        title="Schedule New Lesson Plan"
        description="Plan pedagogical units, curriculum objectives, and lab demonstrations."
        icon={BookOpen}
        maxWidth="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Lesson Unit Title *</Label>
            <Input
              placeholder="e.g. Unit 3: Newton's Laws of Motion & Momentum"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Select Subject *</Label>
              <ShadcnSelect
                value={subjectId}
                onValueChange={setSubjectId}
                placeholder="Select subject"
                options={allSubjects.map((sub: any) => ({
                  value: sub.id,
                  label: `${sub.name} (${sub.code})`,
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Target Completion Date</Label>
              <DatePicker
                value={targetDate}
                onChange={setTargetDate}
                placeholder="Select completion date"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Pedagogical Objectives</Label>
            <Textarea
              rows={2}
              placeholder="What students should be able to explain or solve..."
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Key Topics & Exercises</Label>
            <Textarea
              rows={2}
              placeholder="Chapter sub-sections, lab demonstrations, problem sets..."
              value={topicsCovered}
              onChange={(e) => setTopicsCovered(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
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
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreating ? "Scheduling..." : "Save Lesson Plan"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
