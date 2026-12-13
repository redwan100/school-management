"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useAppSelector } from "@/redux/hooks";
import { calculateGradeFromPercentage } from "@/lib/grading";
import {
  useGetExamsQuery,
  useRecordMarksMutation,
  useGetStudentsQuery,
  useGetClassesQuery,
} from "@/redux/api/baseApi";
import {
  CalendarCheck,
  Plus,
  Award,
  CheckCircle2,
  FileSpreadsheet,
  TrendingUp,
  Check,
  Search,
  X,
  Users,
} from "lucide-react";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export default function ExamsModule() {
  const { activeTenantId, activeTenantName, activeRole } = useAppSelector((state) => state.auth);
  const [activeTab, setActiveTab] = useState<"schedules" | "marks_ledger" | "online_exam">(
    "schedules"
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

  const [recordMarks, { isLoading: isRecording }] = useRecordMarksMutation();

  // Directory Filter States (Class, Subject, Student Name, Roll)
  const [classFilter, setClassFilter] = useState("ALL");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [studentNameFilter, setStudentNameFilter] = useState("");
  const [rollFilter, setRollFilter] = useState("");

  // Modals State
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [showMarkModal, setShowMarkModal] = useState(false);
  const [modalClassFilter, setModalClassFilter] = useState("ALL");
  const [modalStudentSearch, setModalStudentSearch] = useState("");
  const [selectedScheduleId, setSelectedScheduleId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [marksObtained, setMarksObtained] = useState("");
  const [gradeLetter, setGradeLetter] = useState("A+");
  const [gradePoint, setGradePoint] = useState("5.0");
  const [feedback, setFeedback] = useState("");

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

  // Matching student IDs & class IDs when filtering by Student Name or Roll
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

  const matchingStudentIds = useMemo(
    () => new Set(matchingStudents.map((s) => s.id)),
    [matchingStudents]
  );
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

    return examGroups.map((group) => {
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
  }, [examGroups, classFilter, subjectSearch, studentNameFilter, rollFilter]);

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

  // Modal filtered schedules & students
  const modalSchedules = useMemo(() => {
    if (modalClassFilter === "ALL") return allSchedules;
    return allSchedules.filter((sch: any) => sch.gradeLevelId === modalClassFilter);
  }, [allSchedules, modalClassFilter]);

  const modalStudents = useMemo(() => {
    const q = modalStudentSearch.trim().toLowerCase();
    return students.filter((st: any) => {
      if (modalClassFilter !== "ALL" && st.gradeLevelId !== modalClassFilter) return false;
      if (!q) return true;
      return (
        (st.user?.name || "").toLowerCase().includes(q) ||
        (st.rollNumber || "").toLowerCase().includes(q) ||
        (st.admissionNumber || "").toLowerCase().includes(q)
      );
    });
  }, [students, modalClassFilter, modalStudentSearch]);

  const handleCalculateGrade = (val: string) => {
    setMarksObtained(val);
    const num = Number(val);
    if (isNaN(num)) return;
    const graded = calculateGradeFromPercentage(num);
    setGradeLetter(graded.letterGrade);
    setGradePoint(graded.gradePoint.toFixed(1));
  };

  const openMarkModalForSchedule = (sch?: any, presetStudent?: any) => {
    const gradeId = sch?.gradeLevelId || (classFilter !== "ALL" ? classFilter : "ALL");
    setModalClassFilter(gradeId);
    setModalStudentSearch("");
    setSelectedScheduleId(sch?.id || "");
    if (presetStudent) {
      setSelectedStudentId(presetStudent.id);
      const existingMark = sch?.marks?.find((m: any) => m.studentId === presetStudent.id);
      if (existingMark) {
        handleCalculateGrade(String(Number(existingMark.marksObtained)));
      } else {
        setMarksObtained("");
      }
    } else {
      setSelectedStudentId("");
      setMarksObtained("");
    }
    setFeedback("");
    setShowMarkModal(true);
  };

  const handleSubmitMark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScheduleId || !selectedStudentId || marksObtained === "") {
      setFeedback("Please select an exam schedule, student, and input marks.");
      return;
    }

    try {
      const res = await recordMarks({
        examScheduleId: selectedScheduleId,
        studentId: selectedStudentId,
        marksObtained: Number(marksObtained),
        gradeLetter,
        gradePoint: Number(gradePoint),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setFeedback("Marks recorded successfully!");
        setMarksObtained("");
        refetch();
        setTimeout(() => {
          setShowMarkModal(false);
          setFeedback("");
        }, 1200);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to record marks.");
    }
  };

  const canModify =
    activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "TEACHER";
  const canManageExams = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";

  const totalVisibleSchedules = filteredExamGroups.reduce(
    (sum, g) => sum + (g.filteredSchedules?.length || 0),
    0
  );

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Academic Evaluation"
        title="Examinations, Online Quizzes & Marksheets"
        description={`Examination scheduling, online mock testing, marks entry, and automated GPA marksheet generation for ${activeTenantName}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManageExams && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCreateExamModal(true)}
                className="h-9 rounded-lg px-3 text-xs font-medium gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-primary" />
                Create Exam
              </Button>
            )}
            <Link href="/dashboard/results">
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-lg px-3 text-xs font-medium gap-1.5 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-primary" />
                Manage Result Sheets
              </Button>
            </Link>
          </div>
        }
        buttonText={canModify ? "Record Student Marks" : undefined}
        onButtonClick={canModify ? () => openMarkModalForSchedule(allSchedules[0]) : undefined}
      />

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          onClick={() => setActiveTab("schedules")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "schedules"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <CalendarCheck className="h-4 w-4" />
          Examination Sessions &amp; Schedules ({totalVisibleSchedules})
        </button>
        <button
          onClick={() => setActiveTab("marks_ledger")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "marks_ledger"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Users className="h-4 w-4" />
          Student Marks &amp; Roll ({filteredMarksLedger.length})
        </button>
        <button
          onClick={() => setActiveTab("online_exam")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "online_exam"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <Award className="h-4 w-4" />
          Interactive Online Exam / Quiz Portal
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Exam Terms"
          value={examGroups.length.toString()}
          description="Active & scheduled sessions"
          icon={CalendarCheck}
        />
        <MetricCard
          title="Scheduled Papers"
          value={allSchedules.length.toString()}
          description="Subject exam timetables"
          icon={FileSpreadsheet}
        />
        <MetricCard
          title="Enrolled Candidates"
          value={students.length.toString()}
          description="Examinees in active sections"
          icon={Award}
        />
        <MetricCard
          title="Mean Evaluation"
          value="4.85 GPA"
          description="Institutional distinction rate"
          icon={TrendingUp}
        />
      </div>

      {/* Class, Subject, Student Name & Roll Filter Bar */}
      {activeTab !== "online_exam" && (
        <Card className="rounded-xl border border-border bg-card p-3.5 shadow-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-40">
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

            <div className="relative flex-1 min-w-[170px]">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Filter by subject or code..."
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                className="h-9 pl-8 text-xs rounded-lg"
              />
            </div>

            <div className="relative flex-1 min-w-[170px]">
              <Users className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Filter by Student Name..."
                value={studentNameFilter}
                onChange={(e) => setStudentNameFilter(e.target.value)}
                className="h-9 pl-8 text-xs rounded-lg"
              />
            </div>

            <Input
              placeholder="Roll #"
              value={rollFilter}
              onChange={(e) => setRollFilter(e.target.value)}
              className="h-9 w-24 text-xs font-mono rounded-lg"
              title="Filter by Student Roll Number"
            />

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

          {hasStudentFilter && (
            <div className="mt-2.5 pt-2.5 border-t border-border/60 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[11px] font-medium text-muted-foreground">
                Matching Student(s):
              </span>
              {matchingStudents.length === 0 ? (
                <span className="text-[11px] text-destructive font-medium">
                  No enrolled student matches &ldquo;{studentNameFilter || rollFilter}&rdquo;
                </span>
              ) : (
                matchingStudents.slice(0, 8).map((st: any) => (
                  <Badge key={st.id} variant="info" className="text-[11px] font-medium">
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

      {activeTab === "schedules" ? (
        <div className="space-y-6">
          {isLoading ? (
            <Card className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
              Loading examination schedules...
            </Card>
          ) : examGroups.length === 0 ? (
            <Card className="rounded-xl border border-border bg-card p-12 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">No examination sessions created yet.</p>
              <p className="text-xs text-muted-foreground">
                Schedule mid-term or annual exams to track marks and generate report cards.
              </p>
            </Card>
          ) : (
            filteredExamGroups.map((group: any) => (
              <Card key={group.id} className="rounded-xl border border-border bg-card shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-base font-semibold text-foreground">
                        {group.name}
                      </CardTitle>
                      <Badge
                        variant="outline"
                        className="rounded-md px-2 py-0.5 text-[11px] bg-primary/10 text-primary border-primary/20"
                      >
                        Active Term
                      </Badge>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {group.filteredSchedules.length} paper(s)
                      </Badge>
                    </div>
                    <CardDescription className="text-xs text-muted-foreground">
                      Duration: {new Date(group.startDate).toLocaleDateString()} &mdash;{" "}
                      {new Date(group.endDate).toLocaleDateString()}
                    </CardDescription>
                  </div>

                  {activeRole !== "STUDENT" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openMarkModalForSchedule(group.filteredSchedules?.[0])}
                      className="h-8 rounded-lg px-2.5 text-xs font-medium cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Record Marks
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-muted/40">
                        <TableRow className="border-b border-border hover:bg-transparent">
                          <TableHead className="text-xs font-semibold text-muted-foreground">
                            Subject
                          </TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">
                            Class
                          </TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">
                            Exam Date
                          </TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">
                            Time Slot
                          </TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">
                            Max / Pass
                          </TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">
                            Recorded Student Marks
                          </TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground text-right">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {group.filteredSchedules.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={7}
                              className="text-center py-6 text-xs text-muted-foreground"
                            >
                              {hasActiveFilters
                                ? "No exam schedules match the active class, student, or roll filter."
                                : "No subject schedules assigned to this exam yet."}
                            </TableCell>
                          </TableRow>
                        ) : (
                          group.filteredSchedules.map((schedule: any) => {
                            const visibleMarks = (schedule.marks || []).filter((m: any) =>
                              matchesMarkStudent(m)
                            );

                            return (
                              <TableRow
                                key={schedule.id}
                                className="border-b border-border/50 hover:bg-muted/30"
                              >
                                <TableCell className="font-medium text-xs text-foreground">
                                  {schedule.subject?.name || "General Subject"}
                                  <span className="block text-[10px] text-muted-foreground font-mono">
                                    Code: {schedule.subject?.code || "SUB-01"}
                                  </span>
                                </TableCell>
                                <TableCell className="text-xs font-medium text-foreground">
                                  {schedule.gradeLevel?.name || "Class"}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  {new Date(schedule.examDate).toLocaleDateString()}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  {schedule.startTime} ({schedule.durationMinutes || 120} mins)
                                </TableCell>
                                <TableCell className="text-xs font-mono">
                                  <span className="font-semibold text-foreground">
                                    {schedule.totalMarks}
                                  </span>
                                  <span className="text-muted-foreground"> / </span>
                                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                    {schedule.passMarks}
                                  </span>
                                </TableCell>
                                <TableCell className="max-w-[260px]">
                                  {visibleMarks.length === 0 ? (
                                    <span className="text-[11px] text-muted-foreground">
                                      No marks recorded
                                    </span>
                                  ) : (
                                    <div className="flex flex-wrap gap-1">
                                      {visibleMarks.slice(0, 3).map((m: any) => (
                                        <Badge
                                          key={m.id}
                                          variant={m.gradeLetter === "F" ? "destructive" : "outline"}
                                          className="text-[10px] font-normal px-1.5 py-0.5"
                                        >
                                          {m.student?.user?.name?.split(" ")[0] || "Student"} (Roll{" "}
                                          {m.student?.rollNumber}):{" "}
                                          <strong className="ml-1 font-mono">
                                            {Number(m.marksObtained)}
                                          </strong>
                                        </Badge>
                                      ))}
                                      {visibleMarks.length > 3 && (
                                        <Badge variant="info" className="text-[10px]">
                                          +{visibleMarks.length - 3} more
                                        </Badge>
                                      )}
                                    </div>
                                  )}
                                </TableCell>
                                <TableCell className="text-right">
                                  {activeRole !== "STUDENT" ? (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() =>
                                        openMarkModalForSchedule(
                                          schedule,
                                          hasStudentFilter && matchingStudents.length === 1
                                            ? matchingStudents[0]
                                            : undefined
                                        )
                                      }
                                      className="h-7 px-2 text-xs text-primary hover:bg-primary/10 cursor-pointer"
                                    >
                                      Record Marks
                                    </Button>
                                  ) : (
                                    <Badge
                                      variant="outline"
                                      className="text-[10px] text-emerald-600 border-emerald-500/30"
                                    >
                                      Admit Card Ready
                                    </Badge>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      ) : activeTab === "marks_ledger" ? (
        /* Tab 2: Student Marks & Roll Ledger */
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Student Subject Marks Ledger
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground">
                Search and filter recorded subject marks by Class, Student Name, and Roll Number.
              </CardDescription>
            </div>
            {canModify && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => openMarkModalForSchedule(allSchedules[0])}
                className="h-8 text-xs gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Record Marks
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-0">
            {filteredMarksLedger.length === 0 ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                No recorded subject marks match the current Class, Student Name, or Roll filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Student Name
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Roll No
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Class &amp; Section
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Exam Term
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Subject
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Marks
                      </TableHead>
                      <TableHead className="text-xs font-semibold text-muted-foreground">
                        Grade &amp; GPA
                      </TableHead>
                      {canModify && (
                        <TableHead className="text-xs font-semibold text-muted-foreground text-right">
                          Action
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMarksLedger.map((row) => (
                      <TableRow key={row.id} className="border-b border-border/50 hover:bg-muted/30">
                        <TableCell className="text-xs font-semibold text-foreground">
                          {row.student?.user?.name || "Student"}
                          <span className="block text-[10px] font-mono font-normal text-muted-foreground">
                            {row.student?.admissionNumber || ""}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs font-mono font-semibold text-foreground">
                          {row.student?.rollNumber || "-"}
                        </TableCell>
                        <TableCell className="text-xs text-foreground">
                          {row.student?.gradeLevel?.name || row.schedule?.gradeLevel?.name || "Class"}
                          {row.student?.section?.name ? ` (${row.student.section.name})` : ""}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {row.examGroupName}
                        </TableCell>
                        <TableCell className="text-xs font-medium text-foreground">
                          {row.schedule?.subject?.name || "Subject"}{" "}
                          <span className="text-[10px] font-mono text-muted-foreground">
                            ({row.schedule?.subject?.code || "SUB"})
                          </span>
                        </TableCell>
                        <TableCell className="text-xs font-mono font-bold text-foreground">
                          {Number(row.marksObtained)} / {Number(row.schedule?.totalMarks || 100)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={row.gradeLetter === "F" ? "destructive" : "success"}
                              className="text-[10px] font-bold"
                            >
                              {row.gradeLetter || "-"}
                            </Badge>
                            <span className="text-xs font-mono text-foreground">
                              {row.gradePoint ? Number(row.gradePoint).toFixed(2) : "-"}
                            </span>
                          </div>
                        </TableCell>
                        {canModify && (
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openMarkModalForSchedule(row.schedule, row.student)}
                              className="h-7 px-2 text-xs text-primary hover:bg-primary/10 cursor-pointer"
                            >
                              <WithiconsEditDuo className="h-3.5 w-3.5 mr-1" />
                              Edit
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        /* Tab 3: Online Exam & Quiz Portal */
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-4 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <Badge variant="outline" className="text-[10px] text-primary">
                  Interactive Evaluation
                </Badge>
                <CardTitle className="text-base font-bold text-foreground pt-1">
                  General Mathematics &amp; Physics Mid-Term Online Quiz
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Answer the multiple-choice questions below and submit to receive instant automated
                  grade and marksheet evaluation.
                </CardDescription>
              </div>
              {quizSubmitted && (
                <div className="text-right">
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">
                    Your Score
                  </span>
                  <div className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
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

      {/* Record Marks Modal */}
      <FormDialog
        open={showMarkModal}
        onOpenChange={setShowMarkModal}
        title="Record Student Examination Marks"
        description="Filter by class, student name, or roll number and save subject marks."
        icon={Award}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmitMark} className="space-y-4">
          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                feedback.includes("success")
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}
            >
              {feedback.includes("success") && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{feedback}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Filter by Class</Label>
              <ShadcnSelect
                value={modalClassFilter}
                onValueChange={(val) => {
                  setModalClassFilter(val);
                  setSelectedScheduleId("");
                  setSelectedStudentId("");
                }}
                options={[
                  { value: "ALL", label: "All Classes" },
                  ...classes.map((cls: any) => ({
                    value: cls.id,
                    label: cls.name,
                  })),
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Search Student (Name / Roll)</Label>
              <Input
                placeholder="e.g. Nafis or 07"
                value={modalStudentSearch}
                onChange={(e) => setModalStudentSearch(e.target.value)}
                className="h-9 rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Select Exam Schedule *</Label>
            <ShadcnSelect
              value={selectedScheduleId}
              onValueChange={(val) => {
                setSelectedScheduleId(val);
                const sch = allSchedules.find((s: any) => s.id === val);
                if (sch?.gradeLevelId) {
                  setModalClassFilter(sch.gradeLevelId);
                }
              }}
              placeholder="-- Choose Subject Schedule --"
              options={[
                { value: "", label: "-- Choose Subject Schedule --" },
                ...modalSchedules.map((sch: any) => ({
                  value: sch.id,
                  label: `${sch.groupName} — ${sch.subject?.name} (${sch.gradeLevel?.name})`,
                })),
              ]}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Select Student *</Label>
            <ShadcnSelect
              value={selectedStudentId}
              onValueChange={setSelectedStudentId}
              disabled={modalStudents.length === 0}
              placeholder={
                modalStudents.length === 0
                  ? "No matching students in selected class"
                  : "-- Choose Student --"
              }
              options={[
                {
                  value: "",
                  label:
                    modalStudents.length === 0
                      ? "No students found"
                      : "-- Choose Student --",
                },
                ...modalStudents.map((st: any) => ({
                  value: st.id,
                  label: `Roll: ${st.rollNumber} — ${st.user?.name} (${st.gradeLevel?.name || "Class"} • ${st.admissionNumber})`,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Marks Obtained *</Label>
              <Input
                type="number"
                placeholder="e.g. 88"
                value={marksObtained}
                onChange={(e) => handleCalculateGrade(e.target.value)}
                className="h-9 rounded-lg text-xs"
                min={0}
                max={100}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Grade Letter</Label>
              <Input
                readOnly
                value={gradeLetter}
                className="h-9 rounded-lg text-xs bg-muted/50 font-bold text-primary"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Grade Point (GPA)</Label>
              <Input
                readOnly
                value={gradePoint}
                className="h-9 rounded-lg text-xs bg-muted/50 font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowMarkModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isRecording || modalStudents.length === 0}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isRecording ? "Saving..." : "Save Examination Mark"}
            </Button>
          </div>
        </form>
      </FormDialog>

      {canManageExams && (
        <CreateExamModal
          open={showCreateExamModal}
          onOpenChange={setShowCreateExamModal}
          onSuccess={() => refetch()}
        />
      )}
    </div>
  );
}
