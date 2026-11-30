"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetExamsQuery,
  useRecordMarksMutation,
  useGetStudentsQuery,
} from "@/redux/api/baseApi";
import {
  CalendarCheck,
  Plus,
  Award,
  CheckCircle2,
  FileSpreadsheet,
  TrendingUp,
  Clock,
  Sparkles,
  Download,
  Check,
} from "lucide-react";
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

export default function ExamsModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector((state) => state.auth);
  const [activeTab, setActiveTab] = useState<"schedules" | "online_exam">("schedules");

  const { data: examsResponse, isLoading, refetch } = useGetExamsQuery({
    tenantId: activeTenantId,
  });

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });

  const [recordMarks, { isLoading: isRecording }] = useRecordMarksMutation();

  const [showMarkModal, setShowMarkModal] = useState(false);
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

  const examGroups = examsResponse?.data || [];
  const students = studentsResponse?.data || [];

  const allSchedules = examGroups.flatMap((group: any) =>
    (group.schedules || []).map((s: any) => ({
      ...s,
      groupName: group.name,
    }))
  );

  const handleCalculateGrade = (val: string) => {
    setMarksObtained(val);
    const num = Number(val);
    if (isNaN(num)) return;
    if (num >= 80) {
      setGradeLetter("A+");
      setGradePoint("5.0");
    } else if (num >= 70) {
      setGradeLetter("A");
      setGradePoint("4.0");
    } else if (num >= 60) {
      setGradeLetter("A-");
      setGradePoint("3.5");
    } else if (num >= 50) {
      setGradeLetter("B");
      setGradePoint("3.0");
    } else if (num >= 40) {
      setGradeLetter("C");
      setGradePoint("2.0");
    } else {
      setGradeLetter("F");
      setGradePoint("0.0");
    }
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
        }, 1500);
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to record marks.");
    }
  };

  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN" || activeRole === "TEACHER";

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Academic Evaluation"
        title="Examinations, Online Quizzes & Marksheets"
        description={`Examination scheduling, online mock testing, marks entry, and automated GPA marksheet generation for ${activeTenantName}.`}
        buttonText={canModify ? "Record Student Marks" : undefined}
        onButtonClick={canModify ? () => setShowMarkModal(true) : undefined}
      />

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          onClick={() => setActiveTab("schedules")}
          className={`h-9 px-4 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "schedules"
              ? "bg-primary text-primary-foreground shadow-xs"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <CalendarCheck className="h-4 w-4" />
          Examination Sessions & Schedules ({examGroups.length})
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

      {activeTab === "schedules" ? (
        <div className="space-y-6">
          {isLoading ? (
            <Card className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
              Loading examination schedules...
            </Card>
          ) : examGroups.length === 0 ? (
            <Card className="rounded-xl border border-border bg-card p-12 text-center space-y-3">
              <p className="text-sm font-medium text-foreground">No examination sessions created yet.</p>
              <p className="text-xs text-muted-foreground">Schedule mid-term or annual exams to track marks and generate report cards.</p>
            </Card>
          ) : (
            examGroups.map((group: any) => (
              <Card key={group.id} className="rounded-xl border border-border bg-card shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base font-semibold text-foreground">
                        {group.name}
                      </CardTitle>
                      <Badge variant="outline" className="rounded-md px-2 py-0.5 text-[11px] bg-primary/10 text-primary border-primary/20">
                        Active Term
                      </Badge>
                    </div>
                    <CardDescription className="text-xs text-muted-foreground">
                      Duration: {new Date(group.startDate).toLocaleDateString()} &mdash; {new Date(group.endDate).toLocaleDateString()}
                    </CardDescription>
                  </div>

                  {activeRole !== "STUDENT" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (group.schedules?.[0]?.id) {
                          setSelectedScheduleId(group.schedules[0].id);
                        }
                        setShowMarkModal(true);
                      }}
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
                          <TableHead className="text-xs font-semibold text-muted-foreground">Subject</TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">Class</TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">Exam Date</TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">Time Slot</TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">Max Marks</TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground">Pass Marks</TableHead>
                          <TableHead className="text-xs font-semibold text-muted-foreground text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(!group.schedules || group.schedules.length === 0) ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center py-6 text-xs text-muted-foreground">
                              No subject schedules assigned to this exam yet.
                            </TableCell>
                          </TableRow>
                        ) : (
                          group.schedules.map((schedule: any) => (
                            <TableRow key={schedule.id} className="border-b border-border/50 hover:bg-muted/30">
                              <TableCell className="font-medium text-xs text-foreground">
                                {schedule.subject?.name || "General Subject"}
                                <span className="block text-[10px] text-muted-foreground font-mono">
                                  Code: {schedule.subject?.code || "SUB-01"}
                                </span>
                              </TableCell>
                              <TableCell className="text-xs text-foreground">
                                {schedule.gradeLevel?.name || "Class"}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {new Date(schedule.examDate).toLocaleDateString()}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {schedule.startTime} ({schedule.durationMinutes || 120} mins)
                              </TableCell>
                              <TableCell className="text-xs font-mono font-medium text-foreground">
                                {schedule.totalMarks}
                              </TableCell>
                              <TableCell className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                                {schedule.passMarks}
                              </TableCell>
                              <TableCell className="text-right">
                                {activeRole !== "STUDENT" ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setSelectedScheduleId(schedule.id);
                                      setShowMarkModal(true);
                                    }}
                                    className="h-7 px-2 text-xs text-primary hover:bg-primary/10 cursor-pointer"
                                  >
                                    Record Marks
                                  </Button>
                                ) : (
                                  <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30">
                                    Admit Card Ready
                                  </Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      ) : (
        /* Online Exam & Quiz Portal */
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="pb-4 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <Badge variant="outline" className="text-[10px] text-primary">
                  Interactive Evaluation
                </Badge>
                <CardTitle className="text-base font-bold text-foreground pt-1">
                  General Mathematics & Physics Mid-Term Online Quiz
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Answer the multiple-choice questions below and submit to receive instant automated grade and marksheet evaluation.
                </CardDescription>
              </div>
              {quizSubmitted && (
                <div className="text-right">
                  <span className="text-[10px] text-muted-foreground uppercase font-semibold">Your Score</span>
                  <div className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    {quizScore} / 100 ({quizScore >= 80 ? "A+ (GPA 5.0)" : quizScore >= 60 ? "A (GPA 4.0)" : "Pass"})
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
                        {quizSubmitted && isCorrect && <Check className="h-4 w-4 text-emerald-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                {quizSubmitted ? "Quiz completed and evaluated!" : `${Object.keys(quizAnswers).length} of 3 questions answered`}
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
        description="Calculates letter grades and GPA scores dynamically."
        icon={Award}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmitMark} className="space-y-4">
          {feedback && (
            <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
              feedback.includes("success")
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                : "bg-destructive/10 text-destructive border border-destructive/20"
            }`}>
              {feedback.includes("success") && <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span>{feedback}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Select Exam Schedule *</Label>
            <ShadcnSelect
              value={selectedScheduleId}
              onValueChange={setSelectedScheduleId}
              placeholder="-- Choose Subject Schedule --"
              options={[
                { value: "", label: "-- Choose Subject Schedule --" },
                ...allSchedules.map((sch: any) => ({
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
              placeholder="-- Choose Student --"
              options={[
                { value: "", label: "-- Choose Student --" },
                ...students.map((st: any) => ({
                  value: st.id,
                  label: `Roll: ${st.rollNumber} — ${st.user?.name} (${st.admissionNumber})`,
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
              disabled={isRecording}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              {isRecording ? "Saving..." : "Save Examination Mark"}
            </Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
