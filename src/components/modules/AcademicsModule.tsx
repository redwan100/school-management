"use client";

import { useMemo, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetClassesQuery,
  useGetRoutinesQuery,
  useCreateRoutineSlotMutation,
  useDeleteRoutineSlotMutation,
  useGetStaffQuery,
} from "@/redux/api/baseApi";
import {
  BookOpen,
  Plus,
  Layers,
  CheckCircle2,
  AlertCircle,
  Search,
  MapPin,
  UserCheck,
  X,
  Sparkles,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShadcnSelect } from "@/components/ui/form-field";
import { FormDialog } from "@/components/common/FormDialog";
import { AnimatedNumber } from "@/components/common/AnimatedNumber";
import { CreateClassModal } from "@/components/modules/CreateClassModal";
import ClassSubjectManager from "@/components/modules/ClassSubjectManager";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DAY_FULL_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const DAY_PILL_TONES: Record<number, string> = {
  0: "bg-primary/12 text-primary border-primary/25",
  1: "bg-chart-2/12 text-chart-2 border-chart-2/25",
  2: "bg-chart-5/12 text-chart-5 border-chart-5/25",
  3: "bg-chart-3/12 text-chart-3 border-chart-3/25",
  4: "bg-chart-4/15 text-chart-4 border-chart-4/30",
  5: "bg-destructive/10 text-destructive border-destructive/25",
  6: "bg-primary/12 text-primary border-primary/25",
};

const PERIOD_ACCENT_TONES = [
  {
    stripe: "border-l-primary",
    badge: "bg-primary/12 text-primary border-primary/25",
    iconBox: "bg-primary/15 text-primary",
  },
  {
    stripe: "border-l-chart-2",
    badge: "bg-chart-2/12 text-chart-2 border-chart-2/25",
    iconBox: "bg-chart-2/15 text-chart-2",
  },
  {
    stripe: "border-l-chart-5",
    badge: "bg-chart-5/12 text-chart-5 border-chart-5/25",
    iconBox: "bg-chart-5/15 text-chart-5",
  },
  {
    stripe: "border-l-chart-3",
    badge: "bg-chart-3/12 text-chart-3 border-chart-3/25",
    iconBox: "bg-chart-3/15 text-chart-3",
  },
];

export default function AcademicsModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const { data: classesResponse } = useGetClassesQuery({ tenantId: activeTenantId });
  const { data: routinesResponse, isLoading: isLoadingRoutines, refetch: refetchRoutines } =
    useGetRoutinesQuery({ tenantId: activeTenantId });
  const { data: staffResponse } = useGetStaffQuery({ tenantId: activeTenantId });
  const [createRoutineSlot, { isLoading: isCreatingRoutine }] = useCreateRoutineSlotMutation();
  const [deleteRoutineSlot, { isLoading: isDeletingRoutine }] = useDeleteRoutineSlotMutation();

  const isAdmin = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const [activeTab, setActiveTab] = useState<"curriculum" | "routines">(
    isAdmin ? "curriculum" : "routines"
  );

  // Routine Filters
  const [routineSearch, setRoutineSearch] = useState("");
  const [routineClassFilter, setRoutineClassFilter] = useState("ALL");
  const [routineDayFilter, setRoutineDayFilter] = useState<string>("ALL");

  // Modal 1: Add Class (Grade Level)
  const [showAddClass, setShowAddClass] = useState(false);

  // Modal 2: Add Class Period Routine
  const [showAddRoutine, setShowAddRoutine] = useState(false);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [periodNumber, setPeriodNumber] = useState("1");
  const [dayOfWeek, setDayOfWeek] = useState("0");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [roomNumber, setRoomNumber] = useState("Room 101");
  const [routineFeedback, setRoutineFeedback] = useState("");

  // Modal 3: Delete Confirmation
  const [deletingRoutine, setDeletingRoutine] = useState<any | null>(null);

  const classes = classesResponse?.data || [];
  const routines = routinesResponse?.data || [];
  const staffList = staffResponse?.data || [];

  const totalSectionsCount = useMemo(
    () => classes.reduce((acc: number, c: any) => acc + (c.sections?.length || 0), 0),
    [classes]
  );

  const totalSubjectsCount = useMemo(
    () => classes.reduce((acc: number, c: any) => acc + (c.subjects?.length || 0), 0),
    [classes]
  );

  const classRangeSubtitle = useMemo(() => {
    if (classes.length === 0) return "No grade levels configured";
    const sorted = [...classes].sort(
      (a: any, b: any) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)
    );
    if (sorted.length === 1) return sorted[0].name;
    return `${sorted[0].name} to ${sorted[sorted.length - 1].name}`;
  }, [classes]);

  const allSections = useMemo(
    () =>
      classes.flatMap((cls: any) =>
        (cls.sections || []).map((sec: any) => ({
          ...sec,
          gradeLevelId: cls.id,
          className: cls.name,
        }))
      ),
    [classes]
  );

  const allSubjects = useMemo(
    () =>
      classes.flatMap((cls: any) =>
        (cls.subjects || []).map((sub: any) => ({
          ...sub,
          gradeLevelId: cls.id,
          className: cls.name,
        }))
      ),
    [classes]
  );

  const subjectsForSelectedSection = useMemo(() => {
    if (!selectedSectionId) return allSubjects;
    const sec = allSections.find((s: any) => s.id === selectedSectionId);
    if (!sec) return allSubjects;
    const matched = allSubjects.filter((sub: any) => sub.gradeLevelId === sec.gradeLevelId);
    return matched.length > 0 ? matched : allSubjects;
  }, [selectedSectionId, allSections, allSubjects]);

  const filteredRoutines = useMemo(() => {
    const q = routineSearch.trim().toLowerCase();
    return routines.filter((rt: any) => {
      const gradeId = rt.section?.gradeLevel?.id || rt.section?.gradeLevelId || "";
      if (routineClassFilter !== "ALL" && gradeId !== routineClassFilter) {
        return false;
      }
      const rtDay = String(rt.timeSlot?.dayOfWeek ?? 0);
      if (routineDayFilter !== "ALL" && rtDay !== routineDayFilter) {
        return false;
      }
      if (!q) return true;
      const subject = String(rt.subject?.name || "").toLowerCase();
      const className = String(rt.section?.gradeLevel?.name || "").toLowerCase();
      const teacher = String(rt.teacher?.user?.name || "").toLowerCase();
      const room = String(rt.roomNumber || "").toLowerCase();
      return (
        subject.includes(q) ||
        className.includes(q) ||
        teacher.includes(q) ||
        room.includes(q)
      );
    });
  }, [routines, routineSearch, routineClassFilter, routineDayFilter]);

  const hasActiveRoutineFilters =
    routineSearch.trim() !== "" ||
    routineClassFilter !== "ALL" ||
    routineDayFilter !== "ALL";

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
        }, 1100);
      }
    } catch (err: any) {
      const msg = err?.data?.message || "Failed to schedule routine period.";
      setRoutineFeedback(msg);
    }
  };

  const handleDeleteRoutine = async (id: string) => {
    try {
      await deleteRoutineSlot({ id }).unwrap();
      setDeletingRoutine(null);
      refetchRoutines();
    } catch {
      // Error toast is handled globally by rtkQueryToastMiddleware
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Modern Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] via-card to-chart-2/[0.08] p-5 sm:p-6 shadow-xs">
        <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-primary/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-chart-2/10 blur-2xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 max-w-2xl">
            <div className="hidden sm:flex h-12 w-12 rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground items-center justify-center shrink-0 shadow-sm ring-4 ring-primary/10">
              <Layers className="h-6 w-6" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold bg-primary/12 text-primary border-primary/25 px-2.5 py-0.5 rounded-full gap-1.5"
                >
                  <Sparkles className="h-3 w-3" />
                  Curriculum &amp; Timetable
                </Badge>
                {activeTenantName && (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {activeTenantName}
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Classes, Sections &amp; Routines
              </h1>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Configuration of academic grade levels, student section capacity, subject curriculums, and lecture timetables.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            {isAdmin ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => setShowAddRoutine(true)}
                  className="h-9.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer border-primary/30 bg-card/90 hover:bg-primary/10 hover:text-primary shadow-2xs transition-all"
                >
                  <UimClock className="h-4 w-4 mr-1.5 text-primary" />
                  Add Period Routine
                </Button>
                <Button
                  onClick={() => setShowAddClass(true)}
                  className="h-9.5 rounded-xl px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm transition-all"
                >
                  <Plus className="h-4 w-4 mr-1.5" />
                  Add New Grade Level
                </Button>
              </>
            ) : (
              <Badge
                variant="outline"
                className="text-xs py-1.5 px-3 font-semibold bg-primary/10 text-primary border-primary/25 gap-1.5 rounded-xl"
              >
                <UimCalender className="h-3.5 w-3.5" />
                Read-Only Timetable
              </Badge>
            )}
          </div>
        </div>
      </div>

      <CreateClassModal open={showAddClass} onOpenChange={setShowAddClass} />

      {/* Variable-Color Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-primary/[0.07] via-card to-card p-5 shadow-xs hover:border-primary/35 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/75 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Active Classes</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={classes.length} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary border border-primary/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground truncate">{classRangeSubtitle}</span>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/20 font-semibold shrink-0">
              Grade Levels
            </Badge>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-2/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-2/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-2 via-chart-2/75 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Total Sections &amp; Subjects</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={totalSectionsCount} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-2/15 text-chart-2 border border-chart-2/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground truncate">
              {totalSubjectsCount} configured curriculum subjects
            </span>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-chart-2/10 text-chart-2 border-chart-2/25 font-semibold shrink-0">
              Curriculum
            </Badge>
          </div>
        </div>

        <div className="group relative overflow-hidden rounded-2xl border border-border/80 bg-gradient-to-br from-chart-5/[0.07] via-card to-card p-5 shadow-xs hover:border-chart-5/40 hover:shadow-sm transition-all">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-5 via-chart-5/75 to-transparent" />
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-muted-foreground">Scheduled Routine Periods</p>
              <div className="text-3xl font-extrabold tracking-tight text-foreground">
                <AnimatedNumber value={routines.length} />
              </div>
            </div>
            <div className="h-10 w-10 rounded-xl bg-chart-5/15 text-chart-5 border border-chart-5/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <UimClock className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground truncate">
              Active weekly lecture slots
            </span>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-chart-5/10 text-chart-5 border-chart-5/25 font-semibold shrink-0">
              Timetable
            </Badge>
          </div>
        </div>
      </div>

      {/* Modern Segmented Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/80 p-2 shadow-2xs">
        <div className="inline-flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setActiveTab("curriculum")}
            className={`h-9 rounded-xl px-4 text-xs font-semibold gap-2 cursor-pointer transition-all ${
              activeTab === "curriculum"
                ? "bg-primary text-primary-foreground hover:bg-primary/95 hover:text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Classes &amp; Subjects</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                activeTab === "curriculum"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-primary/10 text-primary"
              }`}
            >
              {classes.length}
            </span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setActiveTab("routines")}
            className={`h-9 rounded-xl px-4 text-xs font-semibold gap-2 cursor-pointer transition-all ${
              activeTab === "routines"
                ? "bg-primary text-primary-foreground hover:bg-primary/95 hover:text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
            }`}
          >
            <UimClock className="h-3.5 w-3.5" />
            <span>Class Timetable &amp; Routines</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                activeTab === "routines"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-chart-5/15 text-chart-5"
              }`}
            >
              {routines.length}
            </span>
          </Button>
        </div>

        <div className="hidden md:flex items-center gap-2 pr-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/60 border border-border/70">
            <BookOpen className="h-3 w-3 text-chart-2" />
            <strong className="text-foreground">{totalSubjectsCount}</strong> Subjects
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/60 border border-border/70">
            <UimCalender className="h-3 w-3 text-chart-5" />
            <strong className="text-foreground">{routines.length}</strong> Periods
          </span>
        </div>
      </div>

      {activeTab === "curriculum" ? (
        <ClassSubjectManager />
      ) : (
        <Card className="rounded-2xl border border-border/80 bg-card text-card-foreground shadow-xs overflow-hidden">
          <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.05] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                  <UimCalender className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base font-bold text-foreground">
                      Scheduled Class Periods &amp; Routines
                    </CardTitle>
                    <Badge
                      variant="outline"
                      className="text-[11px] font-semibold bg-primary/10 text-primary border-primary/25"
                    >
                      {filteredRoutines.length} / {routines.length} periods
                    </Badge>
                  </div>
                  <CardDescription className="text-xs mt-0.5">
                    Live timetable allocations for lecture periods, classrooms, and faculty assignments
                  </CardDescription>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                {hasActiveRoutineFilters && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRoutineSearch("");
                      setRoutineClassFilter("ALL");
                      setRoutineDayFilter("ALL");
                    }}
                    className="h-8 px-2.5 text-xs gap-1 bg-card hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                )}
                {isAdmin && (
                  <Button
                    size="sm"
                    onClick={() => setShowAddRoutine(true)}
                    className="h-8 px-3 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add Period
                  </Button>
                )}
              </div>
            </div>

            {/* Search, Class & Day Filters */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-2.5 rounded-xl border border-primary/20 bg-card/85 items-center">
                <div className={`relative ${isAdmin || classes.length > 1 ? "sm:col-span-7" : "sm:col-span-12"}`}>
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary" />
                  <Input
                    placeholder="Search by subject, teacher, class, or room..."
                    value={routineSearch}
                    onChange={(e) => setRoutineSearch(e.target.value)}
                    className="h-9 pl-8 text-xs bg-background border-border/80"
                  />
                </div>
                {(isAdmin || classes.length > 1) && (
                  <div className="sm:col-span-5 flex items-center gap-2">
                    <div className="h-7 w-7 rounded-md bg-chart-5/15 text-chart-5 flex items-center justify-center shrink-0">
                      <Layers className="h-3.5 w-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <ShadcnSelect
                        value={routineClassFilter}
                        onValueChange={setRoutineClassFilter}
                        className="bg-background border-border/80"
                        options={[
                          { value: "ALL", label: "All Classes" },
                          ...classes.map((c: any) => ({ value: c.id, label: c.name })),
                        ]}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Day Quick Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoutineDayFilter("ALL")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                    routineDayFilter === "ALL"
                      ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                      : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  All Days
                </button>
                {DAY_NAMES.map((day, idx) => {
                  const key = String(idx);
                  const active = routineDayFilter === key;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setRoutineDayFilter(active ? "ALL" : key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                        active
                          ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                          : "bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-5 space-y-3">
            {isLoadingRoutines ? (
              <div className="py-10 text-center text-xs text-muted-foreground">
                Loading class routine timetable...
              </div>
            ) : filteredRoutines.length === 0 ? (
              <div className="text-center py-10 px-4 border border-dashed border-border rounded-xl bg-muted/20 space-y-1.5">
                <p className="text-sm font-semibold text-foreground">
                  {routines.length === 0
                    ? "No class routine periods configured yet."
                    : "No routine slots match your active filter."}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isAdmin
                    ? 'Click "+ Add Period" above to schedule a new lecture period.'
                    : "Try clearing the search or day filter to view all scheduled periods."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredRoutines.map((rt: any, idx: number) => {
                  const dayIndex = rt.timeSlot?.dayOfWeek ?? 0;
                  const dayText = DAY_NAMES[dayIndex] || "Sun";
                  const dayFull = DAY_FULL_NAMES[dayIndex] || "Sunday";
                  const dayTone = DAY_PILL_TONES[dayIndex] || DAY_PILL_TONES[0];
                  const timeStr = `${rt.timeSlot?.startTime || "09:00"} – ${rt.timeSlot?.endTime || "09:45"}`;
                  const periodNum = rt.timeSlot?.periodNumber || idx + 1;
                  const className = rt.section?.gradeLevel?.name || "Class";
                  const secNameRaw = rt.section?.name || "A";
                  const secDisplay = secNameRaw.toLowerCase().startsWith("section")
                    ? secNameRaw
                    : `Section ${secNameRaw}`;
                  const subjectName = rt.subject?.name || "General Subject";
                  const subjectCode = rt.subject?.code;
                  const teacherName = rt.teacher?.user?.name || "Assigned Faculty";
                  const room = rt.roomNumber || "Room 101";
                  const accent = PERIOD_ACCENT_TONES[(periodNum - 1) % PERIOD_ACCENT_TONES.length];

                  return (
                    <div
                      key={rt.id}
                      className={`group rounded-xl border border-border/80 border-l-4 ${accent.stripe} bg-card hover:bg-primary/[0.025] hover:border-primary/30 transition-all duration-150 p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs`}
                    >
                      {/* Left: Period + Day + Time + Subject */}
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div
                          className={`h-11 w-11 rounded-xl ${accent.iconBox} flex flex-col items-center justify-center shrink-0 border border-current/15`}
                        >
                          <span className="text-[9px] font-bold uppercase leading-none opacity-80">
                            Period
                          </span>
                          <span className="text-sm font-extrabold leading-tight">
                            {String(periodNum).padStart(2, "0")}
                          </span>
                        </div>

                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-bold text-foreground truncate">
                              {subjectName}
                            </h4>
                            {subjectCode && (
                              <Badge
                                variant="outline"
                                className="text-[10px] font-semibold bg-muted/60 text-muted-foreground border-border"
                              >
                                {subjectCode}
                              </Badge>
                            )}
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold ${accent.badge}`}
                            >
                              {className} &bull; {secDisplay}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            <span
                              title={dayFull}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold text-[10px] ${dayTone}`}
                            >
                              <UimCalender className="h-3 w-3" />
                              {dayText}
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-foreground/85 bg-muted/60 px-2 py-0.5 rounded-md border border-border/70">
                              <UimClock className="h-3 w-3 text-primary" />
                              {timeStr}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Faculty + Room + Admin Delete */}
                      <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 sm:gap-2.5 pt-2 md:pt-0 border-t md:border-t-0 border-border/60 shrink-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-chart-5/10 text-chart-5 border border-chart-5/20 text-[11px] font-semibold">
                            <UserCheck className="h-3.5 w-3.5 shrink-0" />
                            <span>{teacherName}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-chart-2/10 text-chart-2 border border-chart-2/25 text-[11px] font-semibold">
                            <MapPin className="h-3.5 w-3.5 shrink-0" />
                            <span>{room}</span>
                          </span>
                        </div>

                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDeletingRoutine(rt)}
                            className="h-8 w-8 p-0 rounded-lg text-destructive/75 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                            title="Delete Period Routine"
                          >
                            <IcTwotoneDelete className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add Period Routine Form Dialog */}
      <FormDialog
        open={showAddRoutine}
        onOpenChange={(open) => {
          setShowAddRoutine(open);
          if (!open) setRoutineFeedback("");
        }}
        title="Schedule Class Period Routine"
        description="Allocate timetable slot, teacher, room, and subject for a class section."
        icon={UimClock}
        badgeText="Academic Timetable"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateRoutinePeriod} className="space-y-4">
          {routineFeedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                routineFeedback.includes("success")
                  ? "bg-chart-2/12 text-chart-2 border border-chart-2/25"
                  : "bg-destructive/10 text-destructive border border-destructive/25"
              }`}
            >
              {routineFeedback.includes("success") ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{routineFeedback}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl border border-primary/20 bg-primary/[0.04] space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Class, Subject &amp; Faculty
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Class &amp; Section *</Label>
                <ShadcnSelect
                  value={selectedSectionId}
                  onValueChange={(val) => {
                    setSelectedSectionId(val);
                    setSelectedSubjectId("");
                  }}
                  placeholder="-- Select Class Section --"
                  className="bg-card border-border/80"
                  options={[
                    { value: "", label: "-- Select Class Section --" },
                    ...allSections.map((sec: any) => {
                      const secLabel = sec.name?.toLowerCase().startsWith("section")
                        ? sec.name
                        : `Section ${sec.name}`;
                      return {
                        value: sec.id,
                        label: `${sec.className} — ${secLabel}`,
                      };
                    }),
                  ]}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Academic Subject *</Label>
                <ShadcnSelect
                  value={selectedSubjectId}
                  onValueChange={setSelectedSubjectId}
                  placeholder="-- Select Subject --"
                  className="bg-card border-border/80"
                  options={[
                    { value: "", label: "-- Select Subject --" },
                    ...subjectsForSelectedSection.map((sub: any) => ({
                      value: sub.id,
                      label: `${sub.name} (${sub.code || "SUB"}) — ${sub.className}`,
                    })),
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Assigned Teacher</Label>
                <ShadcnSelect
                  value={selectedTeacherId}
                  onValueChange={setSelectedTeacherId}
                  placeholder="-- Auto Assign / Default Teacher --"
                  className="bg-card border-border/80"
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
                <Label className="text-[11px] font-semibold">Classroom / Room Number</Label>
                <Input
                  placeholder="e.g. Room 201 or Science Lab"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  className="h-9 text-xs bg-card border-border/80"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-chart-5/20 bg-chart-5/[0.04] space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-chart-5 flex items-center gap-1.5">
              <UimClock className="h-3.5 w-3.5" />
              Day &amp; Timing Slot
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Day of Week</Label>
                <ShadcnSelect
                  value={dayOfWeek}
                  onValueChange={setDayOfWeek}
                  className="bg-card border-border/80"
                  options={DAY_FULL_NAMES.map((day, idx) => ({
                    value: String(idx),
                    label: day,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Period Number</Label>
                <ShadcnSelect
                  value={periodNumber}
                  onValueChange={setPeriodNumber}
                  className="bg-card border-border/80"
                  options={[1, 2, 3, 4, 5, 6].map((n) => ({
                    value: String(n),
                    label: `Period ${n}`,
                  }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">Start Time</Label>
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="h-9 text-xs bg-card border-border/80"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-semibold">End Time</Label>
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="h-9 text-xs bg-card border-border/80"
                  required
                />
              </div>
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
              className="h-9 rounded-lg px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isCreatingRoutine ? "Scheduling..." : "Schedule Period"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Delete Period Routine Confirmation Dialog */}
      <FormDialog
        open={Boolean(deletingRoutine)}
        onOpenChange={(open) => !open && setDeletingRoutine(null)}
        title="Delete Period Routine"
        description="Are you sure you want to remove this timetable slot?"
        icon={IcTwotoneDelete}
        badgeText="Destructive Action"
        maxWidth="sm"
      >
        <div className="space-y-4">
          {deletingRoutine && (
            <div className="p-3 rounded-xl border border-destructive/25 bg-destructive/5 text-xs space-y-1">
              <p className="font-semibold text-foreground">
                {deletingRoutine.subject?.name || "Subject"} &bull;{" "}
                {deletingRoutine.section?.gradeLevel?.name || "Class"}
              </p>
              <p className="text-muted-foreground text-[11px]">
                Period {deletingRoutine.timeSlot?.periodNumber || 1} (
                {deletingRoutine.timeSlot?.startTime || "09:00"} –{" "}
                {deletingRoutine.timeSlot?.endTime || "09:45"}) &bull;{" "}
                {deletingRoutine.roomNumber || "Room 101"}
              </p>
            </div>
          )}
          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingRoutine(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingRoutine}
              onClick={() => deletingRoutine && handleDeleteRoutine(deletingRoutine.id)}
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
