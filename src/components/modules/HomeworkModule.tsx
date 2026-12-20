"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetHomeworkQuery,
  useAssignHomeworkMutation,
  useGetClassesQuery,
} from "@/redux/api/baseApi";
import {
  BookOpen,
  Plus,
  CheckCircle2,
  FileText,
  Users,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { ShadcnSelect } from "@/components/ui/form-field";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

export default function HomeworkModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);

  const { data: homeworkResponse, isLoading } = useGetHomeworkQuery({
    tenantId: activeTenantId,
  });

  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const [assignHomework, { isLoading: isAssigning }] = useAssignHomeworkMutation();

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [feedback, setFeedback] = useState("");

  const homeworkList = homeworkResponse?.data || [];
  const classes = classesResponse?.data || [];

  const allSections = classes.flatMap((cls: any) =>
    (cls.sections || []).map((sec: any) => ({
      ...sec,
      className: cls.name,
    }))
  );

  const allSubjects = classes.flatMap((cls: any) =>
    (cls.subjects || []).map((cs: any) => cs.subject).filter(Boolean)
  );

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !description || !dueDate) {
      setFeedback("Please fill out title, description and due date.");
      return;
    }

    const chosenSection = sectionId || allSections[0]?.id;
    const chosenSubject = subjectId || allSubjects[0]?.id;

    if (!chosenSection || !chosenSubject) {
      setFeedback("Please configure classes and subjects before creating homework.");
      return;
    }

    try {
      const res = await assignHomework({
        title,
        description,
        dueDate,
        sectionId: chosenSection,
        subjectId: chosenSubject,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Homework assigned and broadcasted to students!");
        setTitle("");
        setDescription("");
        setDueDate("");
        setTimeout(() => {
          setShowAssignModal(false);
          setFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to create homework assignment.");
    }
  };

  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "TEACHER";

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Homework & Tasks"
        title="Homework Assignment & Review Portal"
        description={`Curriculum assignments, student submissions, and completion tracking for ${activeTenantName}.`}
        buttonText={canModify ? "Assign New Homework" : undefined}
        onButtonClick={canModify ? () => setShowAssignModal(true) : undefined}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Assignments"
          value={homeworkList.length.toString()}
          description="Pending student submission"
          icon={BookOpen}
        />
        <MetricCard
          title="Submissions Received"
          value={homeworkList.reduce((acc: number, curr: any) => acc + (curr._count?.submissions || 0), 0).toString()}
          description="Completed by students"
          icon={CheckCircle2}
        />
        <MetricCard
          title="Target Classes"
          value={allSections.length.toString()}
          description="Assigned sections"
          icon={Users}
        />
        <MetricCard
          title="Review Status"
          value="On Track"
          description="Grading in progress"
          icon={UimClock}
        />
      </div>

      {/* Homework Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isLoading ? (
          <Card className="col-span-full rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
            Loading active homework assignments...
          </Card>
        ) : homeworkList.length === 0 ? (
          <Card className="col-span-full rounded-xl border border-border bg-card p-12 text-center space-y-3">
            <p className="text-sm font-medium text-foreground">No homework assignments found.</p>
            <p className="text-xs text-muted-foreground">Teachers can assign tasks to sections with due dates and attachments.</p>
          </Card>
        ) : (
          homeworkList.map((hw: any) => (
            <Card key={hw.id} className="rounded-xl border border-border bg-card shadow-xs flex flex-col justify-between">
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px] bg-primary/10 text-primary border-primary/20">
                      {hw.subject?.name || "Subject"}
                    </Badge>
                    <CardTitle className="text-base font-semibold text-foreground pt-1">
                      {hw.title}
                    </CardTitle>
                  </div>
                  <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px]">
                    {hw.section?.gradeLevel?.name || "Class"} &mdash; Sec {hw.section?.name}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3 flex-1">
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                  {hw.description}
                </p>

                <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t border-border/50">
                  <span className="flex items-center gap-1.5 font-medium">
                    <UimCalender className="h-3.5 w-3.5 text-primary" />
                    Due: {new Date(hw.dueDate).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    {hw._count?.submissions || 0} Submissions
                  </span>
                </div>
              </CardContent>
              <div className="p-3 border-t border-border bg-muted/20 flex items-center justify-between text-xs">
                <span className="text-[11px] text-muted-foreground">
                  By: {hw.teacher?.user?.name || "Faculty Member"}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/10 cursor-pointer"
                >
                  View Submissions
                </Button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Assign Homework Modal */}
      <FormDialog
        open={showAssignModal}
        onOpenChange={setShowAssignModal}
        title="Assign New Homework Task"
        description="Task details will be broadcasted to students and guardians in the selected section."
        icon={BookOpen}
        maxWidth="lg"
      >
        <form onSubmit={handleCreateHomework} className="space-y-4">
          {feedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.includes("success") || feedback.includes("broadcasted")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {feedback.includes("success") && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{feedback}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Homework Title *</Label>
            <Input
              placeholder="e.g. Chapter 4: Quadratic Equations Problem Set"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label>Task Description & Instructions *</Label>
            <Textarea
              rows={3}
              placeholder="Detailed problem numbers, submission criteria, or reading guidelines..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Select Section *</Label>
              <ShadcnSelect
                value={sectionId}
                onValueChange={setSectionId}
                placeholder="Select section"
                options={allSections.map((sec: any) => ({
                  value: sec.id,
                  label: `${sec.className} — Sec ${sec.name}`,
                }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Subject *</Label>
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
          </div>

          <div className="space-y-1.5">
            <Label>Submission Due Date *</Label>
            <DatePicker
              value={dueDate}
              onChange={setDueDate}
              placeholder="Select due date"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAssignModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isAssigning}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isAssigning ? "Broadcasting..." : "Publish Homework"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
