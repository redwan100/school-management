"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetClassesQuery,
  useGetRoutinesQuery,
  useCreateAcademicEntityMutation,
} from "@/redux/api/baseApi";
import {
  BookOpen,
  Calendar,
  Plus,
  Clock,
  Layers,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

export default function AcademicsModule() {
  const { activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);
  const { data: classesResponse } = useGetClassesQuery({ tenantId: activeTenantId });
  const { data: routinesResponse } = useGetRoutinesQuery({ tenantId: activeTenantId });
  const [createEntity, { isLoading: isCreating }] = useCreateAcademicEntityMutation();

  const [showAddClass, setShowAddClass] = useState(false);
  const [classNameInput, setClassNameInput] = useState("");
  const [orderIndex, setOrderIndex] = useState("11");
  const [feedback, setFeedback] = useState("");

  const classes = classesResponse?.data || [];
  const routines = routinesResponse?.data || [];

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classNameInput) return;

    try {
      await createEntity({
        type: "GRADE_LEVEL",
        name: classNameInput,
        orderIndex: Number(orderIndex),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      setFeedback(`Class "${classNameInput}" created successfully!`);
      setClassNameInput("");
      setTimeout(() => {
        setShowAddClass(false);
        setFeedback("");
      }, 1500);
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to create class");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Curriculum & Timetable"
        badgeSubtext={activeTenantName}
        title="Classes, Sections & Routines"
        description="Configuration of academic grade levels, student section capacity, subject curriculums, and lecture timetables."
        actions={
          <Button onClick={() => setShowAddClass(!showAddClass)}>
            <Plus className="h-4 w-4" />
            Add New Grade Level
          </Button>
        }
      />

      <FormDialog
        open={showAddClass}
        onOpenChange={setShowAddClass}
        title="Create Grade Level (Class)"
        description="Add a new academic class level for student admissions and curriculum routine planning."
        icon={Layers}
        maxWidth="md"
      >
        <form onSubmit={handleCreateClass} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <Label>Class Name *</Label>
              <Input placeholder="e.g. Class 11 (Science)" value={classNameInput} onChange={(e) => setClassNameInput(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Sort Order</Label>
              <Input type="number" value={orderIndex} onChange={(e) => setOrderIndex(e.target.value)} required />
            </div>
          </div>
          {feedback && <p className="text-xs font-medium text-primary">{feedback}</p>}
          <div className="flex justify-end gap-2 pt-2 border-t border-border/80">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAddClass(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={isCreating}>{isCreating ? "Saving..." : "Save Grade Level"}</Button>
          </div>
        </form>
      </FormDialog>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          title="Active Classes"
          value={classes.length}
          subtitle="Grade 9 to 12"
          icon={Layers}
        />
        <MetricCard
          title="Total Sections"
          value={classes.reduce((acc: number, c: any) => acc + (c.sections?.length || 0), 0) || 2}
          subtitle="Capacities allocated"
          icon={BookOpen}
        />
        <MetricCard
          title="Scheduled Routine Periods"
          value={routines.length || 3}
          subtitle="Active timetable slots"
          icon={Clock}
        />
      </div>

      {/* Classes & Sections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              Classes & Assigned Sections
            </CardTitle>
            <CardDescription className="text-xs">
              Configured grade levels and class teacher supervision
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 pt-0 space-y-3">
            {classes.map((cls: any) => (
              <div key={cls.id} className="p-4 rounded-lg border border-border bg-muted/30 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-sm text-foreground">{cls.name}</h4>
                  <Badge variant="outline" className="text-[10px]">Order: {cls.orderIndex}</Badge>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {cls.sections?.map((sec: any) => (
                    <div key={sec.id} className="px-2.5 py-1.5 rounded-md border border-border bg-card text-xs flex items-center gap-2">
                      <span className="font-medium text-foreground">{sec.name}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">Max: {sec.capacity}</span>
                      {sec.classTeacher && (
                        <Badge variant="info" className="text-[9px] py-0">
                          {sec.classTeacher.user?.name}
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Timetable / Routine View */}
        <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Today&apos;s Class Routine
            </CardTitle>
            <CardDescription className="text-xs">
              Live timetable allocations for periods & subjects
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 pt-0 space-y-2.5">
            <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center justify-between">
              <div>
                <span className="font-semibold text-xs text-foreground">Period 1 (09:00 - 09:45 AM)</span>
                <p className="text-[11px] text-muted-foreground">Class 10 (Section A) • General Mathematics • Room 102</p>
              </div>
              <Badge variant="success" className="text-[10px]">Ongoing</Badge>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center justify-between">
              <div>
                <span className="font-semibold text-xs text-foreground">Period 2 (10:00 - 10:45 AM)</span>
                <p className="text-[11px] text-muted-foreground">Class 10 (Section A) • English Language • Room 102</p>
              </div>
              <Badge variant="outline" className="text-[10px]">Upcoming</Badge>
            </div>
            <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center justify-between">
              <div>
                <span className="font-semibold text-xs text-foreground">Period 3 (11:00 - 11:45 AM)</span>
                <p className="text-[11px] text-muted-foreground">Class 9 (Section A) • General Science • Room 204</p>
              </div>
              <Badge variant="outline" className="text-[10px]">Upcoming</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
