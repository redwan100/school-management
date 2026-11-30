"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetClassesQuery,
  useGetRoutinesQuery,
  useCreateAcademicEntityMutation,
  useCreateRoutineSlotMutation,
  useDeleteRoutineSlotMutation,
  useGetStaffQuery,
} from "@/redux/api/baseApi";
import {
  BookOpen,
  Calendar,
  Plus,
  Clock,
  Layers,
  Trash2,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

export default function AcademicsModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const { data: classesResponse } = useGetClassesQuery({ tenantId: activeTenantId });
  const { data: routinesResponse, refetch: refetchRoutines } = useGetRoutinesQuery({ tenantId: activeTenantId });
  const { data: staffResponse } = useGetStaffQuery({ tenantId: activeTenantId });
  const [createEntity, { isLoading: isCreating }] = useCreateAcademicEntityMutation();
  const [createRoutineSlot, { isLoading: isCreatingRoutine }] = useCreateRoutineSlotMutation();
  const [deleteRoutineSlot, { isLoading: isDeletingRoutine }] = useDeleteRoutineSlotMutation();

  // Modal 1: Add Class (Grade Level)
  const [showAddClass, setShowAddClass] = useState(false);
  const [classNameInput, setClassNameInput] = useState("");
  const [orderIndex, setOrderIndex] = useState("11");
  const [feedback, setFeedback] = useState("");

  // Modal 2: Add Class Period Routine
  const [showAddRoutine, setShowAddRoutine] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [periodNumber, setPeriodNumber] = useState("1");
  const [dayOfWeek, setDayOfWeek] = useState("0"); // 0 = Sunday, 1 = Monday etc.
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [roomNumber, setRoomNumber] = useState("Room 101");
  const [routineFeedback, setRoutineFeedback] = useState("");

  // Modal 3: Delete Confirmation
  const [deletingRoutineId, setDeletingRoutineId] = useState<string | null>(null);

  const classes = classesResponse?.data || [];
  const routines = routinesResponse?.data || [];
  const staffList = staffResponse?.data || [];

  // Extract all sections and subjects
  const allSections = classes.flatMap((cls: any) =>
    (cls.sections || []).map((sec: any) => ({
      ...sec,
      className: cls.name,
    }))
  );

  const allSubjects = classes.flatMap((cls: any) =>
    (cls.subjects || []).map((sub: any) => ({
      ...sub,
      className: cls.name,
    }))
  );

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

  const handleCreateRoutinePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSectionId || !selectedSubjectId) {
      setRoutineFeedback("Please select both a class section and a subject.");
      return;
    }

    try {
      const res = await createRoutineSlot({
        sectionId: selectedSectionId,
        subjectId: selectedSubjectId,
        teacherId: selectedTeacherId || undefined,
        periodNumber: Number(periodNumber),
        dayOfWeek: Number(dayOfWeek),
        startTime,
        endTime,
        roomNumber: roomNumber || "Room 101",
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setRoutineFeedback("Class period routine successfully scheduled!");
        refetchRoutines();
        setTimeout(() => {
          setShowAddRoutine(false);
          setRoutineFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setRoutineFeedback(err?.data?.message || "Failed to schedule routine period.");
    }
  };

  const handleDeleteRoutine = async (id: string) => {
    try {
      await deleteRoutineSlot({ id }).unwrap();
      setDeletingRoutineId(null);
      refetchRoutines();
    } catch (err: any) {
      alert(err?.data?.message || "Failed to delete routine period.");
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
          activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" ? (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => setShowAddRoutine(true)}
                className="cursor-pointer"
              >
                <Clock className="h-4 w-4 mr-1.5 text-primary" />
                + Add Period Routine
              </Button>
              <Button
                onClick={() => setShowAddClass(true)}
                className="cursor-pointer"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Add New Grade Level
              </Button>
            </div>
          ) : (
            <Badge variant="outline" className="text-xs py-1">
              Read-Only Timetable
            </Badge>
          )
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
          <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                Scheduled Class Periods & Routines
              </CardTitle>
              <CardDescription className="text-xs">
                Live timetable allocations for periods, rooms & faculty
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowAddRoutine(true)}
              className="h-8 text-xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 mr-1 text-primary" />
              Add Period
            </Button>
          </CardHeader>
          <CardContent className="p-5 pt-0 space-y-2.5">
            {routines.length === 0 ? (
              <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-lg p-6">
                No class routine periods configured yet. Click &quot;Add Period&quot; to schedule the first timetable slot.
              </div>
            ) : (
              routines.map((rt: any, idx: number) => {
                const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                const dayText = dayNames[rt.timeSlot?.dayOfWeek ?? 0] || "Daily";
                const timeStr = `${rt.timeSlot?.startTime || "09:00"} - ${rt.timeSlot?.endTime || "09:45"}`;
                const periodNum = rt.timeSlot?.periodNumber || idx + 1;
                const className = rt.section?.gradeLevel?.name || "Class";
                const secName = rt.section?.name || "A";
                const subjectName = rt.subject?.name || "General Subject";
                const teacherName = rt.teacher?.user?.name || "Assigned Faculty";
                const room = rt.roomNumber || "Room 101";

                return (
                  <div
                    key={rt.id}
                    className="p-3 rounded-lg border border-border bg-muted/30 flex items-center justify-between hover:bg-muted/50 transition-colors"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-foreground">
                          Period {periodNum} ({timeStr})
                        </span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-mono">
                          {dayText}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {className} (Sec {secName}) &bull; <span className="font-medium text-foreground">{subjectName}</span> &bull; {teacherName} &bull; <span className="font-mono">{room}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeletingRoutineId(rt.id)}
                        className="h-7 w-7 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        title="Delete Period Routine"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Period Routine Form Dialog */}
      <FormDialog
        open={showAddRoutine}
        onOpenChange={setShowAddRoutine}
        title="Schedule Class Period Routine"
        description="Allocate timetable slot, teacher, room, and subject for a class section."
        icon={Clock}
        badgeText="Academic Timetable"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateRoutinePeriod} className="space-y-4">
          {routineFeedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              routineFeedback.includes("success")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {routineFeedback.includes("success") ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
              <span>{routineFeedback}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Class & Section *</Label>
              <ShadcnSelect
                value={selectedSectionId}
                onValueChange={setSelectedSectionId}
                placeholder="-- Select Class Section --"
                options={[
                  { value: "", label: "-- Select Class Section --" },
                  ...allSections.map((sec: any) => ({
                    value: sec.id,
                    label: `${sec.className} — Section ${sec.name}`,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Academic Subject *</Label>
              <ShadcnSelect
                value={selectedSubjectId}
                onValueChange={setSelectedSubjectId}
                placeholder="-- Select Subject --"
                options={[
                  { value: "", label: "-- Select Subject --" },
                  ...allSubjects.map((sub: any) => ({
                    value: sub.id,
                    label: `${sub.name} (${sub.code || "SUB"}) — ${sub.className}`,
                  })),
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Assigned Teacher</Label>
              <ShadcnSelect
                value={selectedTeacherId}
                onValueChange={setSelectedTeacherId}
                placeholder="-- Auto Assign / Default Teacher --"
                options={[
                  { value: "", label: "-- Auto Assign / Default Teacher --" },
                  ...staffList.map((st: any) => ({
                    value: st.id,
                    label: `${st.user?.name || "Teacher"} (${st.department?.name || "Faculty"})`,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Classroom / Room Number</Label>
              <Input
                placeholder="e.g. Room 201 or Science Lab"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label>Day of Week</Label>
              <ShadcnSelect
                value={dayOfWeek}
                onValueChange={setDayOfWeek}
                options={[
                  { value: "0", label: "Sunday" },
                  { value: "1", label: "Monday" },
                  { value: "2", label: "Tuesday" },
                  { value: "3", label: "Wednesday" },
                  { value: "4", label: "Thursday" },
                  { value: "5", label: "Friday" },
                  { value: "6", label: "Saturday" },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Period Number</Label>
              <ShadcnSelect
                value={periodNumber}
                onValueChange={setPeriodNumber}
                options={[
                  { value: "1", label: "Period 1" },
                  { value: "2", label: "Period 2" },
                  { value: "3", label: "Period 3" },
                  { value: "4", label: "Period 4" },
                  { value: "5", label: "Period 5" },
                  { value: "6", label: "Period 6" },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Start Time</Label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-9 text-xs"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>End Time</Label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-9 text-xs"
                required
              />
            </div>
          </div>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAddRoutine(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isCreatingRoutine}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreatingRoutine ? "Scheduling..." : "Schedule Period"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Delete Period Routine Confirmation Dialog */}
      <FormDialog
        open={!!deletingRoutineId}
        onOpenChange={(open) => !open && setDeletingRoutineId(null)}
        title="Delete Period Routine"
        description="Are you sure you want to remove this timetable slot?"
        icon={Trash2}
        badgeText="Destructive Action"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            This will permanently remove this scheduled period from the active institutional routine.
          </p>
          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingRoutineId(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingRoutine}
              onClick={() => deletingRoutineId && handleDeleteRoutine(deletingRoutineId)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              {isDeletingRoutine ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
