"use client";

import { useState, useMemo } from "react";
import toast from "react-hot-toast";
import { useAppSelector } from "@/redux/hooks";
import { currencyFormatter } from "@/utils/currencyFormatter";
import { calculateOverallGradeFromSubjects } from "@/lib/grading";
import {
  printResultSheet,
  type PrintableResultRecord,
  type PrintableResultSubjectRow,
} from "@/lib/print-result-sheet";
import {
  printStudentMarksheets,
  type PrintableMarksheetEntry,
} from "@/lib/print-exam-marksheet";
import { downloadMarksheetPdf, downloadResultSheetPdf } from "@/lib/download-academic-pdf";
import {
  formatWeekendSummary,
  getIsoDateFromDbDate,
  isWeekendIsoDate,
  normalizeWeekendDates,
  normalizeWeekendDays,
  normalizeWeekendMonths,
  normalizeWeekendWeeks,
} from "@/lib/attendance-helpers";
import {
  useGetInvoicesQuery,
  usePayInvoiceMutation,
  useGetHomeworkQuery,
  useSubmitHomeworkMutation,
  useGetExamsQuery,
  useGetResultsQuery,
  useGetAttendanceQuery,
  useGetClassFeesQuery,
} from "@/redux/api/baseApi";
import {
  CheckCircle,
  Receipt,
  FileText,
  CreditCard,
  Sparkles,
  Send,
  CheckCircle2,
  AlertCircle,
  Building2,
  Phone,
  Wallet,
  Eye,
  Image as ImageIcon,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { KubaiDuotonePrinter } from "@/components/icons/PrinterDuoIcon";
import { CooliconsDownloadDuocolorRound } from "@/components/icons/CooliconsDownloadDuocolorRoundIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

interface StudentParentViewProps {
  onNavigate?: (tab: string) => void;
}

export default function StudentParentView({ onNavigate }: StudentParentViewProps) {
  const { user, activeRole, activeTenantId, activeTenantName } = useAppSelector((state) => state.auth);

  // Live queries
  const { data: invoicesResponse, refetch: refetchInvoices } = useGetInvoicesQuery({
    tenantId: activeTenantId,
  });

  const { data: homeworkResponse, refetch: refetchHw } = useGetHomeworkQuery({
    tenantId: activeTenantId,
  });

  const { data: examsResponse } = useGetExamsQuery({
    tenantId: activeTenantId,
  });

  const { data: resultsResponse } = useGetResultsQuery({
    tenantId: activeTenantId,
    email: user?.email || undefined,
  });

  const { data: attendanceResponse } = useGetAttendanceQuery({
    tenantId: activeTenantId,
  });

  const { data: classFeesResponse } = useGetClassFeesQuery({
    tenantId: activeTenantId,
    userId: user?.id,
    email: user?.email,
    role: activeRole,
  });

  const [payInvoice, { isLoading: isPaying }] = usePayInvoiceMutation();
  const [submitHomework, { isLoading: isSubmittingHw }] = useSubmitHomeworkMutation();

  // Modals & States
  const [previewFeeImage, setPreviewFeeImage] = useState<{
    url: string;
    title: string;
    className?: string;
  } | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [selectedMethod, setSelectedMethod] = useState<"BKASH" | "NAGAD" | "CREDIT_CARD">("BKASH");
  const [walletPhone, setWalletPhone] = useState("01744556677");
  const [paymentFeedback, setPaymentFeedback] = useState("");

  const [showSubmitHwModal, setShowSubmitHwModal] = useState(false);
  const [selectedHw, setSelectedHw] = useState<any>(null);
  const [hwContent, setHwContent] = useState("");
  const [hwFeedback, setHwFeedback] = useState("");

  const allInvoices = invoicesResponse?.data || [];
  const homeworkList = homeworkResponse?.data || [];
  const exams = useMemo(() => examsResponse?.data || [], [examsResponse?.data]);
  const reportCards = useMemo(
    () => (resultsResponse?.data || []).filter((rc: { isFinalized?: boolean }) => Boolean(rc?.isFinalized)),
    [resultsResponse?.data]
  );
  const [selectedTranscriptId, setSelectedTranscriptId] = useState<string>("");

  type DashboardTranscriptItem = {
    key: string;
    kind: "RESULT_SHEET" | "EXAM_MARKSHEET";
    title: string;
    totalObtained: number;
    totalMax: number;
    gpa: number;
    letterGrade: string;
    meritRank?: number | null;
    remarks?: string | null;
    subjectRows: Array<{
      id: string;
      subjectName: string;
      subjectCode: string;
      fullMarks: number;
      obtained: number;
      gradeLetter: string;
      gradePoint: number;
    }>;
    rawReportCard?: PrintableResultRecord;
    rawResultSubjectRows?: PrintableResultSubjectRow[];
    rawMarksheetEntry?: PrintableMarksheetEntry;
  };

  const publishedTranscripts = useMemo<DashboardTranscriptItem[]>(() => {
    const items: DashboardTranscriptItem[] = [];
    const coveredExamGroupIds = new Set<string>();

    for (const rc of reportCards) {
      if (rc.examGroupId) coveredExamGroupIds.add(rc.examGroupId);
      const rcMarks = (rc.student?.examMarks || []).filter(
        (m: any) => m.examSchedule?.examGroupId === rc.examGroupId
      );
      const subjectRows = rcMarks.map((m: any) => ({
        id: m.id,
        subjectName: m.examSchedule?.subject?.name || "Subject",
        subjectCode: m.examSchedule?.subject?.code || "SUB",
        fullMarks: Number(m.examSchedule?.totalMarks || 100),
        obtained: Number(m.marksObtained || 0),
        gradeLetter: m.gradeLetter || "-",
        gradePoint: Number(m.gradePoint || 0),
      }));
      const computedMax = subjectRows.reduce((sum: number, s: { fullMarks: number }) => sum + s.fullMarks, 0);
      items.push({
        key: `rc-${rc.id}`,
        kind: "RESULT_SHEET",
        title: rc.examGroup?.name || "Published Result Sheet",
        totalObtained: Number(rc.totalMarks || 0),
        totalMax: computedMax,
        gpa: Number(rc.gpa || 0),
        letterGrade: rc.letterGrade || "-",
        meritRank: rc.meritRank,
        remarks: rc.remarks,
        subjectRows,
        rawReportCard: rc,
        rawResultSubjectRows: rcMarks,
      });
    }

    for (const group of exams) {
      if (!group?.isPublished || coveredExamGroupIds.has(group.id)) continue;
      const groupMarks: any[] = [];
      let sampleStudent: any = null;
      for (const sch of group.schedules || []) {
        for (const m of sch.marks || []) {
          groupMarks.push({ ...m, schedule: sch, examGroupName: group.name });
          if (!sampleStudent && m.student) sampleStudent = m.student;
        }
      }
      if (groupMarks.length === 0) continue;
      const subjectInputs = groupMarks.map((m) => ({
        obtained: Number(m.marksObtained || 0),
        max: Number(m.schedule?.totalMarks || 100),
      }));
      const totalMax = subjectInputs.reduce((sum, s) => sum + s.max, 0);
      const summary = calculateOverallGradeFromSubjects(subjectInputs);
      const percentage =
        totalMax > 0 ? Math.min(100, Math.round((summary.totalMarks / totalMax) * 100)) : 0;

      const entry: PrintableMarksheetEntry = {
        studentId: sampleStudent?.id || "student",
        student: sampleStudent,
        marks: groupMarks,
        examNames: [group.name || "Published Examination"],
        totalObtained: summary.totalMarks,
        totalMax,
        percentage,
        gpa: summary.gpa,
        letterGrade: summary.letterGrade,
      };

      items.push({
        key: `exam-${group.id}`,
        kind: "EXAM_MARKSHEET",
        title: group.name || "Published Examination",
        totalObtained: summary.totalMarks,
        totalMax,
        gpa: summary.gpa,
        letterGrade: summary.letterGrade,
        subjectRows: groupMarks.map((m) => ({
          id: m.id,
          subjectName: m.schedule?.subject?.name || "Subject",
          subjectCode: m.schedule?.subject?.code || "SUB",
          fullMarks: Number(m.schedule?.totalMarks || 100),
          obtained: Number(m.marksObtained || 0),
          gradeLetter: m.gradeLetter || "-",
          gradePoint: Number(m.gradePoint || 0),
        })),
        rawMarksheetEntry: entry,
      });
    }

    return items;
  }, [reportCards, exams]);

  const activeTranscript = useMemo(() => {
    if (publishedTranscripts.length === 0) return null;
    return (
      publishedTranscripts.find((t) => t.key === selectedTranscriptId) ||
      publishedTranscripts[0]
    );
  }, [publishedTranscripts, selectedTranscriptId]);

  const handlePrintTranscript = () => {
    if (!activeTranscript) return;
    const school = activeTenantName || "Ideal International School";
    if (activeTranscript.kind === "RESULT_SHEET" && activeTranscript.rawReportCard) {
      printResultSheet(
        activeTranscript.rawReportCard,
        activeTranscript.rawResultSubjectRows || [],
        school
      );
      return;
    }
    if (activeTranscript.rawMarksheetEntry) {
      printStudentMarksheets([activeTranscript.rawMarksheetEntry], school);
    }
  };

  const handleDownloadTranscriptPdf = () => {
    if (!activeTranscript) return;
    const school = activeTenantName || "Ideal International School";
    if (activeTranscript.kind === "RESULT_SHEET" && activeTranscript.rawReportCard) {
      downloadResultSheetPdf(
        activeTranscript.rawReportCard,
        activeTranscript.rawResultSubjectRows || [],
        school
      );
      toast.success("Result sheet PDF downloaded!");
      return;
    }
    if (activeTranscript.rawMarksheetEntry) {
      downloadMarksheetPdf(activeTranscript.rawMarksheetEntry, school);
      toast.success("Marksheet PDF downloaded!");
    }
  };
  const weekendDays = normalizeWeekendDays(attendanceResponse?.weekendDays);
  const weekendDates = normalizeWeekendDates(attendanceResponse?.weekendDates);
  const weekendMonths = normalizeWeekendMonths(attendanceResponse?.weekendMonths);
  const weekendWeeks = normalizeWeekendWeeks(attendanceResponse?.weekendWeeks);
  const rawAttendanceLogs = attendanceResponse?.data || [];
  const attendanceLogs = rawAttendanceLogs.filter(
    (a: any) =>
      !a.date ||
      !isWeekendIsoDate(
        getIsoDateFromDbDate(a.date),
        weekendDays,
        weekendDates,
        weekendMonths,
        weekendWeeks
      )
  );
  const weekdayStats = attendanceResponse?.weekdayStats;
  const elapsedWeekdays = Number(weekdayStats?.elapsedWeekdays || 0);
  const totalMonthWeekdays = Number(weekdayStats?.totalMonthWeekdays || 0);
  const classFees: any[] = classFeesResponse?.data || [];
  const paidClassFees: any[] = classFeesResponse?.paidFees || [];
  const allFeesPaid: boolean = Boolean(classFeesResponse?.allFeesPaid);
  const studentMeta = classFeesResponse?.studentMeta || null;
  const studentWeekdayRec =
    studentMeta?.studentId && weekdayStats?.byStudent?.[studentMeta.studentId]
      ? weekdayStats.byStudent[studentMeta.studentId]
      : null;
  const invoices = studentMeta?.studentId
    ? allInvoices.filter((inv: any) => inv.studentId === studentMeta.studentId)
    : allInvoices;

  const presentDays = studentWeekdayRec
    ? studentWeekdayRec.attendedDays
    : attendanceLogs.filter((a: any) => a.status === "PRESENT" || a.status === "LATE").length;
  const absentDays = studentWeekdayRec
    ? studentWeekdayRec.absentDays
    : attendanceLogs.filter((a: any) => a.status === "ABSENT").length;
  const lateDays = studentWeekdayRec
    ? studentWeekdayRec.lateDays
    : attendanceLogs.filter((a: any) => a.status === "LATE").length;
  const attendanceStandingRate =
    elapsedWeekdays > 0
      ? Math.min(100, Math.round((presentDays / elapsedWeekdays) * 100))
      : attendanceLogs.length > 0
      ? Math.round((presentDays / attendanceLogs.length) * 100)
      : 0;

  const dueInvoice = invoices.find((inv: any) => inv.status !== "PAID") || invoices[0];
  const paidInvoices = invoices.filter((inv: any) => inv.status === "PAID");
  const totalDueBalance = invoices
    .filter((inv: any) => inv.status !== "PAID")
    .reduce(
      (sum: number, inv: any) =>
        sum + Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0)),
      0
    );

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    try {
      const amountToPay = Number(selectedInvoice.totalAmount) - Number(selectedInvoice.paidAmount);
      const res = await payInvoice({
        invoiceId: selectedInvoice.id,
        amount: amountToPay,
        paymentMethod: selectedMethod,
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setPaymentFeedback(`Payment of ${currencyFormatter(amountToPay)} received via ${selectedMethod}! (Ref: ${res.transaction?.transactionRef})`);
        refetchInvoices();
        setTimeout(() => {
          setShowPaymentModal(false);
          setPaymentFeedback("");
        }, 2000);
      }
    } catch (err: any) {
      setPaymentFeedback(err?.data?.message || "Payment transaction failed.");
    }
  };

  const handleSubmitHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHw || !hwContent.trim()) return;

    try {
      const res = await submitHomework({
        homeworkId: selectedHw.id,
        content: hwContent.trim(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setHwFeedback("Your homework has been submitted to the teacher for grading!");
        setHwContent("");
        refetchHw();
        setTimeout(() => {
          setShowSubmitHwModal(false);
          setHwFeedback("");
        }, 1500);
      }
    } catch (err: any) {
      setHwFeedback(err?.data?.message || "Failed to submit homework.");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Banner */}
      <DashboardBanner
        badgeText={activeRole === "PARENT" ? "Parental Progress Portal" : "Student Learning Portal"}
        badgeSubtext={activeTenantName}
        title={
          activeRole === "PARENT"
            ? `Ward: ${studentMeta?.studentName || user?.name || "Student"}${studentMeta?.rollNumber ? ` (Roll ${studentMeta.rollNumber})` : ""}`
            : `Hello, ${user?.name || "Student"}`
        }
        description={`${studentMeta?.className || "Enrolled Class"}${studentMeta?.sectionName ? ` • ${studentMeta.sectionName}` : ""}${studentMeta?.admissionNumber ? ` • Admission ID: ${studentMeta.admissionNumber}` : ""}. View all your academic records, class fees, routine, attendance standing, and exam marksheets.`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => onNavigate?.("profile")}
              className="h-9 px-3.5 text-xs cursor-pointer"
            >
              View Info &amp; Update Profile
            </Button>
            <Badge variant="outline" className="text-xs py-1">
              Profile Editable • Info Read-Only
            </Badge>
          </div>
        }
      />

      {/* 4 Standardized Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Attendance Standing"
          value={`${attendanceStandingRate}%`}
          description={`${presentDays} of ${elapsedWeekdays} active weekdays attended`}
          icon={CheckCircle}
        />
        <MetricCard
          title="Published Term GPA"
          value={
            publishedTranscripts[0]
              ? `${publishedTranscripts[0].gpa.toFixed(2)} / 5.0`
              : "Pending"
          }
          description={
            publishedTranscripts[0]
              ? `Grade ${publishedTranscripts[0].letterGrade} • ${publishedTranscripts[0].title}`
              : "No published result yet"
          }
          icon={Sparkles}
        />
        <MetricCard
          title="Homework Assigned"
          value={`${homeworkList.length} Tasks`}
          description="Active curriculum homework"
          icon={UimClock}
        />
        <MetricCard
          title="Outstanding Tuition"
          value={currencyFormatter(totalDueBalance)}
          description={totalDueBalance > 0 ? "Pending fee balance" : "All Fees Cleared"}
          icon={Receipt}
        />
      </div>

      {/* Grid: Fee Invoice & Results */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tuition Fee & Online Payment Card */}
        <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs flex flex-col justify-between">
          <CardHeader className="p-5 pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-chart-2" />
                  Monthly Fee Invoice & Online Payment
                </CardTitle>
                <CardDescription className="text-xs">
                  Official invoice generated by school finance system
                </CardDescription>
              </div>
              <Badge
                variant={dueInvoice?.status === "PAID" ? "success" : "destructive"}
                className="text-[10px]"
              >
                {dueInvoice?.status || "PAID"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-5 pt-0 space-y-4 flex-1">
            {dueInvoice ? (
              <div className="p-4 rounded-lg bg-muted/40 border border-border space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Invoice Reference:</span>
                  <span className="font-medium text-foreground">{dueInvoice.invoiceNumber}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Student Name:</span>
                  <span className="text-foreground">{dueInvoice.student?.user?.name || "Arif Hossain"}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Due Date:</span>
                  <span className="text-foreground">{new Date(dueInvoice.dueDate).toLocaleDateString()}</span>
                </div>
                <div className="border-t border-border pt-2 flex justify-between font-semibold text-xs">
                  <span>Total Payable:</span>
                  <span className="text-foreground text-sm">
                    {currencyFormatter(dueInvoice.totalAmount)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No outstanding invoices found for this term.
              </div>
            )}

            {dueInvoice && dueInvoice.status !== "PAID" ? (
              <div className="p-3 rounded-lg bg-chart-4/15 border border-chart-4/30 flex items-center justify-between gap-2 text-xs">
                <span className="text-chart-4 font-medium">
                  Payment pending &mdash; contact accounts office or view full fee statement.
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate?.("finance")}
                  className="h-7 px-2.5 text-[11px] shrink-0 cursor-pointer"
                >
                  View Fees
                </Button>
              </div>
            ) : (
              <div className="p-3.5 rounded-lg bg-chart-2/15 border border-chart-2/30 text-center text-xs text-chart-2 font-medium">
                ✓ All institutional fees and tuition cleared!
              </div>
            )}
          </CardContent>
        </Card>

        {/* Published Academic Marksheet / Result Card */}
        <Card className="rounded-xl border border-border bg-card text-card-foreground shadow-xs flex flex-col justify-between">
          <CardHeader className="p-5 pb-3 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  Published Result &amp; Marksheet
                </CardTitle>
                <CardDescription className="text-xs">
                  Only published examination results for your profile are visible here
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeTranscript && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleDownloadTranscriptPdf}
                      className="h-8 gap-1.5 px-3 text-xs cursor-pointer border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15"
                    >
                      <CooliconsDownloadDuocolorRound className="h-3.5 w-3.5" />
                      Download PDF
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handlePrintTranscript}
                      className="h-8 gap-1.5 px-3 text-xs cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      <KubaiDuotonePrinter className="h-3.5 w-3.5" />
                      Print
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate?.("results")}
                  className="h-8 px-2.5 text-xs cursor-pointer"
                >
                  All Results
                </Button>
              </div>
            </div>

            {publishedTranscripts.length > 1 && activeTranscript && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {publishedTranscripts.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSelectedTranscriptId(t.key)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      t.key === activeTranscript.key
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/40 text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            )}
          </CardHeader>

          <CardContent className="p-5 pt-0 space-y-3 flex-1">
            {activeTranscript ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/[0.04] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <Badge variant="success" className="text-[10px]">
                      Published
                    </Badge>
                    <span className="font-semibold text-foreground">{activeTranscript.title}</span>
                  </div>
                  <div className="flex items-center gap-3 font-semibold">
                    <span className="text-muted-foreground">
                      Total:{" "}
                      <strong className="text-foreground">
                        {activeTranscript.totalObtained}
                        {activeTranscript.totalMax > 0 ? ` / ${activeTranscript.totalMax}` : ""}
                      </strong>
                    </span>
                    <Badge variant="outline" className="text-[10px] border-primary/30 text-primary bg-card">
                      GPA {activeTranscript.gpa.toFixed(2)} &bull; {activeTranscript.letterGrade}
                    </Badge>
                    {activeTranscript.meritRank && (
                      <Badge variant="outline" className="text-[10px] bg-card">
                        Rank #{activeTranscript.meritRank}
                      </Badge>
                    )}
                  </div>
                </div>

                {activeTranscript.subjectRows.length > 0 ? (
                  <div className="divide-y divide-border border border-border rounded-lg overflow-hidden text-xs">
                    <div className="grid grid-cols-12 p-2.5 bg-muted/50 font-semibold text-foreground">
                      <span className="col-span-6">Subject</span>
                      <span className="col-span-3 text-center">Marks</span>
                      <span className="col-span-3 text-right">Grade Point</span>
                    </div>
                    {activeTranscript.subjectRows.map((sub) => (
                      <div key={sub.id} className="grid grid-cols-12 p-2.5 items-center">
                        <span className="col-span-6 font-medium text-foreground truncate pr-2">
                          {sub.subjectName}{" "}
                          <span className="text-[10px] text-muted-foreground">({sub.subjectCode})</span>
                        </span>
                        <span className="col-span-3 text-center font-medium">
                          {sub.obtained} / {sub.fullMarks}
                        </span>
                        <div className="col-span-3 flex justify-end">
                          <Badge
                            variant={sub.gradeLetter === "F" ? "destructive" : "success"}
                            className="text-[10px]"
                          >
                            {sub.gradeLetter} ({sub.gradePoint.toFixed(1)})
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-lg border border-border bg-muted/30 text-center text-xs text-muted-foreground">
                    Consolidated result summary published (Total Marks: {activeTranscript.totalObtained}, GPA:{" "}
                    {activeTranscript.gpa.toFixed(2)}, Grade: {activeTranscript.letterGrade}). Click Download PDF for full transcript.
                  </div>
                )}
              </>
            ) : (
              <div className="p-8 rounded-lg border border-dashed border-border bg-muted/20 text-center space-y-1.5">
                <p className="text-xs font-semibold text-foreground">No Published Marksheets Yet</p>
                <p className="text-[11px] text-muted-foreground">
                  Unpublished or draft exam marks are hidden. Your official marksheet will appear here as soon as your school publishes it.
                </p>
              </div>
            )}
          </CardContent>
          <CardFooter className="p-5 pt-0 border-t border-border text-xs text-muted-foreground">
            <span className="pt-3 block">
              {activeTranscript?.remarks
                ? `Academic remarks: "${activeTranscript.remarks}"`
                : activeTranscript
                ? "Click Download PDF to save or print your official A4 marksheet."
                : "Contact your class teacher or examination office regarding result publication dates."}
            </span>
          </CardFooter>
        </Card>
      </div>

      {/* Class-Specific Fees Card (Filtered strictly by enrolled class) */}
      <Card className="rounded-xl border border-primary/20 bg-card shadow-xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.04] flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <Wallet className="h-4 w-4 text-primary" />
              Class Fee Schedules ({studentMeta?.className || "My Class"})
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Fees &amp; notices assigned specifically to your enrolled class.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onNavigate?.("fees")}
            className="h-8 px-3 text-xs font-semibold cursor-pointer"
          >
            View All Class Fees
          </Button>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          {paidClassFees.length > 0 && !allFeesPaid && (
            <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 rounded-lg bg-chart-2/15 border border-chart-2/30 text-xs text-chart-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="font-medium">Already paid &amp; cleared:</span>
              {paidClassFees.map((pf: any) => (
                <Badge
                  key={pf.id}
                  variant="outline"
                  className="text-[10px] font-semibold bg-card/90 text-chart-2 border-chart-2/30"
                >
                  {pf.title} ({currencyFormatter(pf.amount || 0)})
                </Badge>
              ))}
            </div>
          )}

          {classFees.length === 0 ? (
            allFeesPaid ? (
              <div className="rounded-2xl border border-chart-2/30 bg-gradient-to-br from-chart-2/12 via-primary/5 to-chart-5/5 p-5 text-center space-y-3">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-chart-2/20 text-chart-2 flex items-center justify-center shadow-xs">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-chart-2 text-primary-foreground text-[10px] font-semibold">
                    <Sparkles className="h-3 w-3" />
                    All Active Fees Paid!
                  </span>
                  <h4 className="text-sm font-bold text-foreground pt-0.5">
                    Zero Pending Class Fees for {studentMeta?.className || "Your Class"}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    All {paidClassFees.length} active class fee schedule(s) have been settled and cleared.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {paidClassFees.map((pf: any) => (
                    <Badge
                      key={pf.id}
                      variant="outline"
                      className="text-[11px] font-semibold bg-card/90 text-chart-2 border-chart-2/30 gap-1"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      {pf.title} &bull; {currencyFormatter(pf.amount || 0)} PAID
                    </Badge>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No class-specific fees assigned yet for {studentMeta?.className || "your class"}.
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {classFees.map((fee: any) => (
                <div
                  key={fee.id}
                  className="p-4 rounded-xl border border-border bg-muted/20 hover:bg-primary/[0.03] transition-colors flex items-start gap-3"
                >
                  {fee.imageUrl && (
                    <button
                      type="button"
                      title="Click to preview fee image"
                      aria-label={`View image for ${fee.title}`}
                      onClick={() =>
                        setPreviewFeeImage({
                          url: fee.imageUrl,
                          title: fee.title,
                          className: fee.gradeLevel?.name,
                        })
                      }
                      className="group/img relative h-12 w-12 rounded-xl overflow-hidden border border-primary/25 bg-card shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <img
                        src={fee.imageUrl}
                        alt={fee.title}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover/img:scale-105"
                      />
                      <span className="absolute inset-0 bg-foreground/55 opacity-0 group-hover/img:opacity-100 transition-opacity duration-150 flex items-center justify-center text-background">
                        <Eye className="h-4 w-4" />
                      </span>
                    </button>
                  )}

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-foreground truncate">{fee.title}</h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <Badge
                            variant="outline"
                            className="text-[10px] font-semibold bg-chart-5/10 text-chart-5 border-chart-5/25"
                          >
                            {fee.gradeLevel?.name || studentMeta?.className}
                          </Badge>
                          <Badge
                            variant="outline"
                            className="text-[10px] font-semibold bg-primary/10 text-primary border-primary/25"
                          >
                            {fee.frequency}
                          </Badge>
                          {fee.dueDate && (
                            <span className="text-[10px] text-muted-foreground">
                              Due: {new Date(fee.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-base font-extrabold text-primary shrink-0">
                        {currencyFormatter(fee.amount || 0)}
                      </span>
                    </div>

                    {fee.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                        {fee.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Attendance Compliance & Monthly Log Card */}
      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-chart-2" />
              Attendance Compliance & Session History
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Official institutional record of daily classroom presence and board examination eligibility status.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
              attendanceStandingRate >= 75
                ? "bg-chart-2/15 text-chart-2 border-chart-2/30"
                : "bg-destructive/15 text-destructive border-destructive/30"
            }`}
          >
            {attendanceStandingRate >= 75 ? "Board Exam Eligible (≥75%)" : "At Risk of Disqualification"}
          </Badge>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-muted/40 border border-border text-center">
              <span className="text-[11px] text-muted-foreground block">
                Overall Attendance ({elapsedWeekdays}/{totalMonthWeekdays} Weekdays)
              </span>
              <span className="text-lg font-bold text-foreground">{attendanceStandingRate}%</span>
            </div>
            <div className="p-3 rounded-lg bg-chart-2/15 border border-chart-2/25 text-center">
              <span className="text-[11px] text-muted-foreground block">Weekdays Present</span>
              <span className="text-lg font-bold text-chart-2">
                {presentDays} / {elapsedWeekdays} Days
              </span>
            </div>
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-center">
              <span className="text-[11px] text-muted-foreground block">Days Absent</span>
              <span className="text-lg font-bold text-destructive">{absentDays} Day(s)</span>
            </div>
            <div className="p-3 rounded-lg bg-chart-4/15 border border-chart-4/25 text-center">
              <span className="text-[11px] text-muted-foreground block">
                Weekends Off ({formatWeekendSummary(weekendDays, weekendDates, weekendMonths, weekendWeeks)})
              </span>
              <span className="text-lg font-bold text-chart-4">{lateDays} Late</span>
            </div>
          </div>

          <div className="divide-y divide-border border border-border rounded-lg overflow-hidden text-xs">
            <div className="flex items-center justify-between p-3 bg-muted/40 font-semibold text-muted-foreground">
              <span>Classroom Session Date</span>
              <span>Session Details</span>
              <span className="text-right">Attendance Status</span>
            </div>
            {attendanceLogs.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground bg-card">
                No classroom attendance sessions recorded yet for this period.
              </div>
            ) : (
              attendanceLogs.slice(0, 5).map((att: any) => (
                <div key={att.id} className="flex items-center justify-between gap-3 p-3 bg-card hover:bg-muted/20">
                  <span className="font-medium text-foreground">
                    {att.date ? new Date(att.date).toLocaleDateString() : "—"}
                  </span>
                  <span className="text-muted-foreground truncate">
                    {att.section?.gradeLevel?.name || studentMeta?.className || "Enrolled Class"}
                    {att.section?.name || studentMeta?.sectionName
                      ? ` • ${att.section?.name || studentMeta?.sectionName}`
                      : ""}
                    {att.remarks ? ` — ${att.remarks}` : ""}
                  </span>
                  <Badge
                    className={`text-[10px] shrink-0 ${
                      att.status === "PRESENT"
                        ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
                        : att.status === "ABSENT"
                        ? "bg-destructive/12 text-destructive border-destructive/25"
                        : "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25"
                    }`}
                  >
                    {att.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Homework Tasks & Submission Queue */}
      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-semibold text-foreground">
              Assigned Homework & Online Submission
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Review current assignments and submit work directly to faculty members.
            </CardDescription>
          </div>
          <Badge variant="outline" className="text-xs">
            {homeworkList.length} Tasks
          </Badge>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border text-xs">
            {homeworkList.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                No active homework assigned for your class.
              </div>
            ) : (
              homeworkList.map((hw: any) => (
                <div key={hw.id} className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 hover:bg-muted/20">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] text-primary">
                        {hw.subject?.name || "Subject"}
                      </Badge>
                      <h4 className="font-semibold text-foreground text-sm">{hw.title}</h4>
                    </div>
                    <p className="text-muted-foreground text-xs line-clamp-1">{hw.description}</p>
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <UimCalender className="h-3 w-3 text-primary" />
                      Due: {new Date(hw.dueDate).toLocaleDateString()} &bull; Teacher: {hw.teacher?.user?.name || "Faculty"}
                    </span>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0">
                    Assigned
                  </Badge>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Online Payment Modal */}
      <FormDialog
        open={showPaymentModal && Boolean(selectedInvoice)}
        onOpenChange={setShowPaymentModal}
        title="Online Fee Settlement Gateway"
        description={`Pay institutional fees for ${selectedInvoice?.student?.user?.name || "Student"}`}
        icon={Receipt}
        maxWidth="md"
      >
        {selectedInvoice && (
          <form onSubmit={handlePay} className="space-y-4">
            {paymentFeedback && (
              <div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                paymentFeedback.includes("received")
                  ? "bg-chart-2/15 text-chart-2 border border-chart-2/25"
                  : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}>
                {paymentFeedback.includes("received") ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
                <span>{paymentFeedback}</span>
              </div>
            )}

            <div className="p-3 rounded-lg bg-muted/40 border border-border flex justify-between items-center text-xs">
              <div>
                <span className="text-muted-foreground">Invoice No:</span>
                <p className="font-bold text-foreground">{selectedInvoice.invoiceNumber}</p>
              </div>
              <div className="text-right">
                <span className="text-muted-foreground">Payable Amount:</span>
                <p className="text-base font-bold text-primary">
                  {currencyFormatter(Number(selectedInvoice.totalAmount) - Number(selectedInvoice.paidAmount))}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMethod("BKASH")}
                  className={`h-9 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    selectedMethod === "BKASH"
                      ? "bg-[#E2136E] text-white border-[#E2136E]"
                      : "border-border text-foreground hover:bg-muted"
                  }`}
                >
                  bKash
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod("NAGAD")}
                  className={`h-9 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    selectedMethod === "NAGAD"
                      ? "bg-[#F7941D] text-white border-[#F7941D]"
                      : "border-border text-foreground hover:bg-muted"
                  }`}
                >
                  Nagad
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod("CREDIT_CARD")}
                  className={`h-9 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    selectedMethod === "CREDIT_CARD"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-foreground hover:bg-muted"
                  }`}
                >
                  Card
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>
                {selectedMethod === "CREDIT_CARD" ? "Cardholder Mobile / Auth PIN" : "Mobile Wallet Number"}
              </Label>
              <Input
                value={walletPhone}
                onChange={(e) => setWalletPhone(e.target.value)}
                className="h-9 rounded-lg text-xs"
                placeholder="01XXXXXXXXX"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPaymentModal(false)}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPaying}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                {isPaying ? "Authorizing..." : "Confirm & Pay"}
              </Button>
            </div>
          </form>
        )}
      </FormDialog>

      {/* Submit Homework Modal */}
      <FormDialog
        open={showSubmitHwModal && Boolean(selectedHw)}
        onOpenChange={setShowSubmitHwModal}
        title="Submit Homework Assignment"
        description={`${selectedHw?.subject?.name || "Subject"}: ${selectedHw?.title || ""}`}
        icon={Send}
        maxWidth="md"
      >
        {selectedHw && (
          <form onSubmit={handleSubmitHomework} className="space-y-4">
            {hwFeedback && (
              <div className="p-3 rounded-lg text-xs font-medium bg-chart-2/15 text-chart-2 border border-chart-2/25">
                {hwFeedback}
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Your Homework Solution / Submission Link *</Label>
              <Textarea
                rows={4}
                placeholder="Enter your answers, essay text, or cloud drive / repository submission URL..."
                value={hwContent}
                onChange={(e) => setHwContent(e.target.value)}
                required
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowSubmitHwModal(false)}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingHw || !hwContent.trim()}
                className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isSubmittingHw ? "Submitting..." : "Submit to Teacher"}
              </Button>
            </div>
          </form>
        )}
      </FormDialog>

      {/* Fee Notice Image Preview Modal */}
      <FormDialog
        open={Boolean(previewFeeImage)}
        onOpenChange={(open) => {
          if (!open) setPreviewFeeImage(null);
        }}
        title={previewFeeImage?.title || "Fee Image Preview"}
        description={previewFeeImage?.className ? `Assigned to ${previewFeeImage.className}` : "Fee notice attachment"}
        icon={ImageIcon}
        badgeText="Attachment"
        maxWidth="lg"
      >
        {previewFeeImage && (
          <div className="flex items-center justify-center rounded-xl border border-border bg-muted/30 p-3">
            <img
              src={previewFeeImage.url}
              alt={previewFeeImage.title}
              className="max-h-[60vh] w-auto rounded-lg object-contain"
            />
          </div>
        )}
      </FormDialog>
    </div>
  );
}
