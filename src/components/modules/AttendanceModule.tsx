"use client";

import { useState, useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { useTableRowAnimation } from "@/hooks/useMotion";
import { useAppSelector } from "@/redux/hooks";
import {
  useGetAttendanceQuery,
  useSubmitAttendanceMutation,
  useUpdateAttendanceMutation,
  useDeleteAttendanceMutation,
  useGetAttendanceAnalyticsQuery,
  useNotifyAttendanceAlertMutation,
  useGetClassesQuery,
  useGetStudentsQuery,
  useGetStaffQuery,
} from "@/redux/api/baseApi";
import {
  CheckCircle2,
  XCircle,
  Save,
  CheckCheck,
  UserCheck,
  GraduationCap,
  Briefcase,
  BarChart3,
  Search,
  Bell,
  Sparkles,
  Filter,
  History,
  Plus,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
  Mail,
  Send,
  Loader2,
  MoreVertical,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { UimCalender } from "@/components/icons/UimCalenderIcon";
import { WithiconsEditDuo } from "@/components/icons/EditDuoIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { KubaiDuotoneDownload } from "@/components/icons/KubaiDuotoneDownloadIcon";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/ui/date-picker";
import { ShadcnSelect } from "@/components/ui/form-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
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
import { CreateClassModal } from "@/components/modules/CreateClassModal";
import {
  WEEKDAY_OPTIONS,
  countWeekdaysInMonth,
  formatMonthLabel,
  formatSpecificDateLabel,
  formatWeekRangeLabel,
  formatWeekendDayList,
  formatWeekendSummary,
  getEffectiveWeekendDaysForDate,
  getIsoDateFromDbDate,
  getMostRecentWeekdayIso,
  getWeekStartIso,
  getWeekdayName,
  getDayOfWeekFromIsoDate,
  isWeekendIsoDate,
  normalizeWeekendDates,
  normalizeWeekendDays,
  normalizeWeekendMonths,
  normalizeWeekendWeeks,
} from "@/lib/attendance-helpers";

type TabType = "STUDENTS" | "STAFF" | "HISTORY" | "ANALYTICS";
type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "HALF_DAY" | "EXCUSED";

function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getInitials(name?: string | null, fallback = "U"): string {
  const clean = (name || "").trim();
  if (!clean) return fallback;
  return clean
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getStatusBadgeTone(status?: string): string {
  switch (status) {
    case "PRESENT":
      return "bg-chart-2/15 text-chart-2 border border-chart-2/30";
    case "ABSENT":
      return "bg-destructive/15 text-destructive border border-destructive/30";
    case "LATE":
      return "bg-chart-4/15 text-chart-4 border border-chart-4/30";
    case "HALF_DAY":
      return "bg-chart-5/15 text-chart-5 border border-chart-5/30";
    default:
      return "bg-chart-3/15 text-chart-3 border border-chart-3/30";
  }
}

export default function AttendanceModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector((state) => state.auth);
  const isStudentOrParent = activeRole === "STUDENT" || activeRole === "PARENT";
  const isTeacher = activeRole === "TEACHER";
  const canModify = activeRole === "SUPER_ADMIN" || activeRole === "SCHOOL_ADMIN";
  const canActivityModify = canModify || isTeacher;
  const canDelete = canModify;

  const todayStr = getLocalDateString();
  const [activeTab, setActiveTab] = useState<TabType>("STUDENTS");
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [openActionRowId, setOpenActionRowId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [staffSearchQuery, setStaffSearchQuery] = useState("");
  const [showWeekendModal, setShowWeekendModal] = useState(false);
  const [weekendConfigTab, setWeekendConfigTab] = useState<"WEEKLY" | "MONTH" | "WEEK" | "DATE">("WEEKLY");
  const [draftWeekends, setDraftWeekends] = useState<number[]>([5, 6]);
  const [draftWeekendDates, setDraftWeekendDates] = useState<string[]>([]);
  const [draftWeekendMonths, setDraftWeekendMonths] = useState<Record<string, number[]>>({});
  const [draftWeekendWeeks, setDraftWeekendWeeks] = useState<Record<string, number[]>>({});
  const [targetMonthKey, setTargetMonthKey] = useState(() => todayStr.slice(0, 7));
  const [targetMonthDays, setTargetMonthDays] = useState<number[]>([5, 6]);
  const [targetWeekAnchorDate, setTargetWeekAnchorDate] = useState(todayStr);
  const [targetWeekDays, setTargetWeekDays] = useState<number[]>([5, 6]);
  const [newWeekendDateInput, setNewWeekendDateInput] = useState("");

  // Student Attendance State
  const [studentSheet, setStudentSheet] = useState<Record<string, AttendanceStatus>>({});
  // Personal Teacher Staff State (self-submit only)
  const [myStaffStatus, setMyStaffStatus] = useState<AttendanceStatus>("PRESENT");
  const [myStaffRemarks, setMyStaffRemarks] = useState("");

  // Edit / Delete Dialog State
  const [editingRecord, setEditingRecord] = useState<any | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("PRESENT");
  const [editRemarks, setEditRemarks] = useState("");
  const [editCheckIn, setEditCheckIn] = useState("");
  const [editCheckOut, setEditCheckOut] = useState("");
  const [deletingRecord, setDeletingRecord] = useState<any | null>(null);

  // History Tab Filter & Pagination States
  const [historyTarget, setHistoryTarget] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [historyDate, setHistoryDate] = useState("");
  const [historySearch, setHistorySearch] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(10);

  // Analytics Tab States
  const [analyticsPeriod, setAnalyticsPeriod] = useState<string>("LAST_30_DAYS");
  const [analyticsClassId, setAnalyticsClassId] = useState<string>("ALL");
  const [analyticsSearch, setAnalyticsSearch] = useState<string>("");
  const [notifyingStudentId, setNotifyingStudentId] = useState<string | null>(null);
  const [isSendingAllNotifications, setIsSendingAllNotifications] = useState(false);
  const [notifiedStudents, setNotifiedStudents] = useState<Record<string, string>>({});

  // Queries
  const { data: classesResponse } = useGetClassesQuery({
    tenantId: activeTenantId,
  });

  const { data: studentsResponse } = useGetStudentsQuery({
    tenantId: activeTenantId,
  });

  const { data: staffResponse } = useGetStaffQuery(
    { tenantId: activeTenantId },
    { skip: isStudentOrParent }
  );

  const staffList = staffResponse?.data || [];
  const currentTeacherStaff = isTeacher
    ? staffList.find(
        (m: any) =>
          (user?.id && m.userId === user.id) ||
          (user?.email && m.user?.email?.toLowerCase() === user.email.toLowerCase())
      ) || null
    : null;

  const selectedMonth = selectedDate.slice(0, 7);

  const { data: studentAttendanceResponse, refetch: refetchStudentAtt } = useGetAttendanceQuery({
    tenantId: activeTenantId,
    sectionId: isStudentOrParent ? undefined : selectedSectionId || undefined,
    date: isStudentOrParent ? undefined : selectedDate,
    month: selectedMonth,
    target: "STUDENT",
  });

  const { data: staffAttendanceResponse, refetch: refetchStaffAtt } = useGetAttendanceQuery(
    {
      tenantId: activeTenantId,
      date: isTeacher ? undefined : selectedDate,
      staffId: isTeacher ? currentTeacherStaff?.id : undefined,
      target: "STAFF",
    },
    { skip: isStudentOrParent || (isTeacher && !currentTeacherStaff?.id) }
  );

  const {
    data: historyAttendanceResponse,
    isFetching: isFetchingHistory,
    refetch: refetchHistoryAtt,
  } = useGetAttendanceQuery(
    {
      tenantId: activeTenantId,
      target: historyTarget,
      date: historyDate || undefined,
      page: historyPage,
      limit: historyLimit,
      search: historySearch.trim() || undefined,
    },
    { skip: isStudentOrParent }
  );

  const historyTableWrapRef = useRef<HTMLDivElement | null>(null);
  const historyRowSignature = (historyAttendanceResponse?.data || [])
    .map((r: any) => r.id)
    .join("|");
  const { preparePageTransition: prepareHistoryTransition } = useTableRowAnimation(
    historyTableWrapRef,
    {
      page: historyPage,
      dataSignature: historyRowSignature,
      isLoading: isFetchingHistory,
    }
  );

  const [submitAttendance, { isLoading: isSubmitting }] = useSubmitAttendanceMutation();
  const [updateAttendance, { isLoading: isUpdating }] = useUpdateAttendanceMutation();
  const [deleteAttendance, { isLoading: isDeleting }] = useDeleteAttendanceMutation();
  const [notifyAttendanceAlert] = useNotifyAttendanceAlertMutation();

  const {
    data: analyticsResponse,
    isFetching: isFetchingAnalytics,
    refetch: refetchAnalytics,
  } = useGetAttendanceAnalyticsQuery(
    {
      tenantId: activeTenantId,
      period: analyticsPeriod,
      gradeLevelId: analyticsClassId,
      threshold: 75,
      search: analyticsSearch.trim() || undefined,
    },
    { skip: isStudentOrParent }
  );

  const classes = classesResponse?.data || [];
  const students = studentsResponse?.data || [];
  const rawStudentLogs = studentAttendanceResponse?.data || [];
  const staffLogs = staffAttendanceResponse?.data || [];

  const weekendDays = normalizeWeekendDays(
    studentAttendanceResponse?.weekendDays ?? staffAttendanceResponse?.weekendDays
  );
  const weekendDates = normalizeWeekendDates(
    studentAttendanceResponse?.weekendDates ?? staffAttendanceResponse?.weekendDates
  );
  const weekendMonths = normalizeWeekendMonths(
    studentAttendanceResponse?.weekendMonths ?? staffAttendanceResponse?.weekendMonths
  );
  const weekendWeeks = normalizeWeekendWeeks(
    studentAttendanceResponse?.weekendWeeks ?? staffAttendanceResponse?.weekendWeeks
  );
  const weekdayStats = studentAttendanceResponse?.weekdayStats || {
    month: selectedMonth,
    weekendDays,
    weekendDates,
    weekendMonths,
    weekendWeeks,
    ...countWeekdaysInMonth(selectedMonth, weekendDays, todayStr, weekendDates, weekendMonths, weekendWeeks),
    byStudent: {},
  };

  // Filter out logs falling on configured weekend days/months/weeks/dates
  const studentLogs = rawStudentLogs.filter(
    (log: any) =>
      !log.date ||
      !isWeekendIsoDate(
        getIsoDateFromDbDate(log.date),
        weekendDays,
        weekendDates,
        weekendMonths,
        weekendWeeks
      )
  );

  const isDateWeekend = (iso: string) =>
    isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks);

  const isSelectedDateWeekend = isDateWeekend(selectedDate);
  const effectiveForSelectedDate = getEffectiveWeekendDaysForDate(
    selectedDate,
    weekendDays,
    weekendMonths,
    weekendWeeks
  );

  // Automatically snap selectedDate off configured weekly, month-wise, week-wise, or specific weekend dates
  useEffect(() => {
    if (isWeekendIsoDate(selectedDate, weekendDays, weekendDates, weekendMonths, weekendWeeks)) {
      const snapped = getMostRecentWeekdayIso(
        selectedDate,
        weekendDays,
        weekendDates,
        weekendMonths,
        weekendWeeks
      );
      if (snapped !== selectedDate) {
        setSelectedDate(snapped);
      }
    }
  }, [
    weekendDays.join(","),
    weekendDates.join(","),
    JSON.stringify(weekendMonths),
    JSON.stringify(weekendWeeks),
    selectedDate,
  ]);

  // Date Validation Handler (Prevent future dates AND configured weekend dates)
  const handleDateChange = (nextDate: string, allowEmpty = false, setter = setSelectedDate) => {
    if (!nextDate) {
      if (allowEmpty) {
        setter("");
      } else {
        setter(
          getMostRecentWeekdayIso(todayStr, weekendDays, weekendDates, weekendMonths, weekendWeeks)
        );
      }
      return;
    }

    if (nextDate > todayStr) {
      toast.error(
        `Future date (${nextDate}) is not allowed. Date kept within today (${todayStr}).`
      );
      setter(
        allowEmpty
          ? ""
          : getMostRecentWeekdayIso(todayStr, weekendDays, weekendDates, weekendMonths, weekendWeeks)
      );
      return;
    }

    if (isWeekendIsoDate(nextDate, weekendDays, weekendDates, weekendMonths, weekendWeeks)) {
      const dow = getDayOfWeekFromIsoDate(nextDate);
      const isSpecific = weekendDates.includes(nextDate);
      const eff = getEffectiveWeekendDaysForDate(nextDate, weekendDays, weekendMonths, weekendWeeks);
      toast.error(
        isSpecific
          ? `${nextDate} (${getWeekdayName(dow)}) is configured as a specific off-date.`
          : eff.source === "WEEK"
          ? `${getWeekdayName(dow)} (${nextDate}) is configured as a weekend for that week.`
          : eff.source === "MONTH"
          ? `${getWeekdayName(dow)} (${nextDate}) is configured as a weekend for ${nextDate.slice(0, 7)}.`
          : `${getWeekdayName(dow)} (${nextDate}) is a configured weekend.`
      );
      return;
    }

    setter(nextDate);
  };

  const handleOpenWeekendModal = () => {
    setDraftWeekends([...weekendDays]);
    setDraftWeekendDates([...weekendDates]);
    setDraftWeekendMonths({ ...weekendMonths });
    setDraftWeekendWeeks({ ...weekendWeeks });
    const initMonth = selectedDate.slice(0, 7);
    setTargetMonthKey(initMonth);
    setTargetMonthDays(weekendMonths[initMonth] ? [...weekendMonths[initMonth]] : [...weekendDays]);
    setTargetWeekAnchorDate(selectedDate);
    const initWk = getWeekStartIso(selectedDate);
    setTargetWeekDays(weekendWeeks[initWk] ? [...weekendWeeks[initWk]] : [...weekendDays]);
    setWeekendConfigTab("WEEKLY");
    setNewWeekendDateInput("");
    setShowWeekendModal(true);
  };

  const handleAddSpecificWeekendDate = () => {
    const clean = newWeekendDateInput.trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      toast.error("Please choose a valid specific date first.");
      return;
    }
    if (draftWeekendDates.includes(clean)) {
      toast.error(`${clean} is already added in specific weekend dates.`);
      return;
    }
    setDraftWeekendDates((prev) => [...prev, clean].sort());
    setNewWeekendDateInput("");
  };

  const handleRemoveSpecificWeekendDate = (isoDate: string) => {
    setDraftWeekendDates((prev) => prev.filter((d) => d !== isoDate));
  };

  const toggleDayInList = (
    dayIndex: number,
    setter: React.Dispatch<React.SetStateAction<number[]>>
  ) => {
    setter((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.filter((d) => d !== dayIndex);
      }
      if (prev.length >= 6) {
        toast.error("At least 1 active weekday is required in a week.");
        return prev;
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  const toggleDraftWeekendDay = (dayIndex: number) => toggleDayInList(dayIndex, setDraftWeekends);

  const handleApplyMonthRule = () => {
    if (!/^\d{4}-\d{2}$/.test(targetMonthKey)) {
      toast.error("Please select a valid month.");
      return;
    }
    if (targetMonthDays.length >= 7) {
      toast.error("At least 1 active weekday is required for the month.");
      return;
    }
    setDraftWeekendMonths((prev) => ({
      ...prev,
      [targetMonthKey]: [...targetMonthDays].sort((a, b) => a - b),
    }));
    toast.success(`Prepared weekend rule for ${formatMonthLabel(targetMonthKey)}. Click Save to persist.`);
  };

  const handleRemoveMonthRule = (monthKey: string) => {
    setDraftWeekendMonths((prev) => {
      const next = { ...prev };
      delete next[monthKey];
      return next;
    });
  };

  const handleApplyWeekRule = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetWeekAnchorDate)) {
      toast.error("Please pick a date inside the target week.");
      return;
    }
    if (targetWeekDays.length >= 7) {
      toast.error("At least 1 active weekday is required for the week.");
      return;
    }
    const wkStart = getWeekStartIso(targetWeekAnchorDate);
    setDraftWeekendWeeks((prev) => ({
      ...prev,
      [wkStart]: [...targetWeekDays].sort((a, b) => a - b),
    }));
    toast.success(`Prepared weekend rule for ${formatWeekRangeLabel(wkStart)}. Click Save to persist.`);
  };

  const handleRemoveWeekRule = (weekStartIso: string) => {
    setDraftWeekendWeeks((prev) => {
      const next = { ...prev };
      delete next[weekStartIso];
      return next;
    });
  };

  const handleSaveWeekendDays = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftWeekends.length >= 7) {
      toast.error("At least 1 active weekday is required.");
      return;
    }
    try {
      const res = await submitAttendance({
        type: "SET_WEEKEND",
        tenantId: activeTenantId || "ideal-school",
        weekendDays: draftWeekends,
        weekendDates: draftWeekendDates,
        weekendMonths: draftWeekendMonths,
        weekendWeeks: draftWeekendWeeks,
        role: activeRole,
      }).unwrap();
      if (res?.success) {
        setShowWeekendModal(false);
        refetchStudentAtt();
        if (!isStudentOrParent) refetchStaffAtt();
      }
    } catch {
      // toastMiddleware handles API errors automatically
    }
  };

  // Flatten all sections
  const allSections = classes.flatMap((cls: any) =>
    (cls.sections || []).map((sec: any) => ({
      ...sec,
      className: cls.name,
    }))
  );

  // Set default section when available
  useEffect(() => {
    if (!selectedSectionId && allSections.length > 0) {
      setSelectedSectionId(allSections[0].id);
    }
  }, [allSections, selectedSectionId]);

  // Filter students belonging strictly to the chosen class & section
  const sectionStudents =
    allSections.length > 0 && selectedSectionId
      ? students.filter((st: any) => st.sectionId === selectedSectionId)
      : [];

  const canMarkAttendance =
    allSections.length > 0 &&
    Boolean(selectedSectionId) &&
    sectionStudents.length > 0 &&
    selectedDate <= todayStr &&
    !isSelectedDateWeekend;

  // Initialize student attendance sheet
  useEffect(() => {
    const initial: Record<string, AttendanceStatus> = {};
    sectionStudents.forEach((st: any) => {
      const existing = studentLogs.find((l: any) => l.studentId === st.id);
      initial[st.id] = (existing?.status as AttendanceStatus) || "PRESENT";
    });
    setStudentSheet(initial);
  }, [sectionStudents.length, studentLogs.length, selectedDate, selectedSectionId]);

  const handleSubmitOwnTeacherAttendance = async () => {
    if (!currentTeacherStaff?.id) {
      toast.error("No linked staff profile found for your account.");
      return;
    }
    if (selectedDate > todayStr) {
      toast.error(`Future dates cannot be submitted. Please choose ${todayStr} or earlier.`);
      return;
    }
    if (isSelectedDateWeekend) {
      toast.error(
        `Cannot submit attendance on ${selectedDate} because it is a configured weekend.`
      );
      return;
    }
    try {
      const res = await submitAttendance({
        type: "STAFF",
        staffId: currentTeacherStaff.id,
        date: selectedDate,
        status: myStaffStatus,
        remarks: myStaffRemarks.trim() || undefined,
        checkIn: new Date().toISOString(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setMyStaffRemarks("");
        refetchStaffAtt();
        refetchHistoryAtt();
      }
    } catch {
      // toastMiddleware handles API errors automatically
    }
  };

  // Staff Attendance State for Admin Bulk Roster
  const [staffSheet, setStaffSheet] = useState<
    Record<string, { status: AttendanceStatus; checkIn?: string; checkOut?: string; remarks?: string }>
  >({});

  // Initialize staff attendance sheet (Admins only)
  useEffect(() => {
    if (!canModify) return;
    const initial: Record<
      string,
      { status: AttendanceStatus; checkIn?: string; checkOut?: string; remarks?: string }
    > = {};
    staffList.forEach((member: any) => {
      const existing = staffLogs.find((l: any) => l.staffId === member.id);
      initial[member.id] = {
        status: (existing?.status as AttendanceStatus) || "PRESENT",
        checkIn: existing?.checkIn
          ? new Date(existing.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "08:30 AM",
        checkOut: existing?.checkOut
          ? new Date(existing.checkOut).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          : "04:30 PM",
        remarks: existing?.remarks || "",
      };
    });
    setStaffSheet(initial);
  }, [canModify, staffList.length, staffLogs.length, selectedDate]);

  // Handlers for Student Attendance
  const handleStudentStatusChange = (studentId: string, status: AttendanceStatus) => {
    setStudentSheet((prev) => ({
      ...prev,
      [studentId]: status,
    }));
  };

  const markAllStudentsPresent = () => {
    const updated: Record<string, AttendanceStatus> = {};
    sectionStudents.forEach((st: any) => {
      updated[st.id] = "PRESENT";
    });
    setStudentSheet(updated);
  };

  const handleSaveStudentAttendance = async () => {
    if (selectedDate > todayStr) {
      toast.error(`Future dates cannot be saved. Please choose ${todayStr} or earlier.`);
      return;
    }

    if (isSelectedDateWeekend) {
      toast.error(
        `Cannot save attendance on ${selectedDate} because it is configured as a weekend (${formatWeekendSummary(weekendDays, weekendDates, weekendMonths, weekendWeeks)}).`
      );
      return;
    }

    if (!selectedSectionId) {
      toast.error("Please select a valid class section.");
      return;
    }

    const records = Object.entries(studentSheet).map(([studentId, status]) => ({
      studentId,
      status,
    }));

    if (records.length === 0) {
      toast.error("No students to record attendance for.");
      return;
    }

    try {
      const res = await submitAttendance({
        date: selectedDate,
        sectionId: selectedSectionId,
        tenantId: activeTenantId || "ideal-school",
        records,
      }).unwrap();

      if (res?.success) {
        refetchStudentAtt();
      }
    } catch {
      // toastMiddleware handles API errors automatically
    }
  };

  // Handlers for Staff Attendance
  const handleStaffStatusChange = (staffId: string, status: AttendanceStatus) => {
    setStaffSheet((prev) => ({
      ...prev,
      [staffId]: {
        ...(prev[staffId] || { checkIn: "08:30 AM", checkOut: "04:30 PM", remarks: "" }),
        status,
      },
    }));
  };

  const markAllStaffPresent = () => {
    const updated: typeof staffSheet = {};
    staffList.forEach((member: any) => {
      updated[member.id] = {
        status: "PRESENT",
        checkIn: "08:30 AM",
        checkOut: "04:30 PM",
        remarks: "",
      };
    });
    setStaffSheet(updated);
  };

  const handleSaveStaffAttendance = async () => {
    if (selectedDate > todayStr) {
      toast.error(`Future dates cannot be saved. Please choose ${todayStr} or earlier.`);
      return;
    }

    if (isSelectedDateWeekend) {
      toast.error(
        `Cannot save faculty attendance on ${selectedDate} because it is a configured weekend.`
      );
      return;
    }

    const records = Object.entries(staffSheet).map(([staffId, data]) => ({
      staffId,
      status: data.status,
      remarks: data.remarks,
    }));

    if (records.length === 0) {
      toast.error("No faculty members found to record attendance.");
      return;
    }

    try {
      const res = await submitAttendance({
        type: "STAFF",
        date: selectedDate,
        tenantId: activeTenantId || "ideal-school",
        records,
      }).unwrap();

      if (res?.success) {
        refetchStaffAtt();
      }
    } catch {
      // toastMiddleware handles API errors automatically
    }
  };

  // Open Edit Dialog for individual record
  const handleOpenEdit = (record: any, type: "STUDENT" | "STAFF") => {
    setEditingRecord({ ...record, _type: type });
    setEditStatus((record.status as AttendanceStatus) || "PRESENT");
    setEditRemarks(record.remarks || "");
    if (type === "STAFF") {
      setEditCheckIn(
        record.checkIn ? new Date(record.checkIn).toISOString().slice(11, 16) : "08:30"
      );
      setEditCheckOut(
        record.checkOut ? new Date(record.checkOut).toISOString().slice(11, 16) : "16:30"
      );
    }
  };

  // Submit Edit Attendance Record
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;

    try {
      const payload: any = {
        id: editingRecord.id,
        type: editingRecord._type,
        status: editStatus,
        remarks: editRemarks,
      };

      if (editingRecord._type === "STAFF" && editCheckIn) {
        const baseDate = editingRecord.date ? new Date(editingRecord.date) : new Date();
        const [inH, inM] = editCheckIn.split(":");
        const checkInDate = new Date(baseDate);
        checkInDate.setHours(parseInt(inH, 10), parseInt(inM, 10));
        payload.checkIn = checkInDate.toISOString();

        if (editCheckOut) {
          const [outH, outM] = editCheckOut.split(":");
          const checkOutDate = new Date(baseDate);
          checkOutDate.setHours(parseInt(outH, 10), parseInt(outM, 10));
          payload.checkOut = checkOutDate.toISOString();
        }
      }

      const res = await updateAttendance(payload).unwrap();
      if (res.success) {
        setEditingRecord(null);
        refetchStudentAtt();
        refetchStaffAtt();
        refetchHistoryAtt();
      }
    } catch {
      // toastMiddleware handles API errors automatically
    }
  };

  // Confirm and Execute Delete
  const handleDeleteRecord = async () => {
    if (!deletingRecord) return;

    try {
      const res = await deleteAttendance({
        id: deletingRecord.id,
        type: deletingRecord._type,
      }).unwrap();

      if (res.success) {
        setDeletingRecord(null);
        refetchStudentAtt();
        refetchStaffAtt();
        refetchHistoryAtt();
      }
    } catch {
      // toastMiddleware handles API errors automatically
    }
  };

  // Statistics (Student / Parent sees weekday-based monthly standing; Staff sees today's section roll call)
  const myWeekdaySummary =
    isStudentOrParent && students[0]?.id
      ? weekdayStats.byStudent?.[students[0].id]
      : null;

  const studentPresentCount = isStudentOrParent
    ? myWeekdaySummary
      ? myWeekdaySummary.attendedDays
      : studentLogs.filter((l: any) => l.status === "PRESENT" || l.status === "LATE").length
    : Object.values(studentSheet).filter((s) => s === "PRESENT").length;
  const studentAbsentCount = isStudentOrParent
    ? myWeekdaySummary
      ? myWeekdaySummary.absentDays
      : studentLogs.filter((l: any) => l.status === "ABSENT").length
    : Object.values(studentSheet).filter((s) => s === "ABSENT").length;
  const studentLateCount = isStudentOrParent
    ? myWeekdaySummary
      ? myWeekdaySummary.lateDays
      : studentLogs.filter((l: any) => l.status === "LATE").length
    : Object.values(studentSheet).filter((s) => s === "LATE").length;
  const studentTotal = isStudentOrParent
    ? Math.max(weekdayStats.elapsedWeekdays || 0, studentLogs.length)
    : sectionStudents.length;
  const studentRate = isStudentOrParent
    ? weekdayStats.elapsedWeekdays > 0
      ? Math.min(100, Math.round((studentPresentCount / weekdayStats.elapsedWeekdays) * 100))
      : studentTotal > 0
      ? Math.round((studentPresentCount / studentTotal) * 100)
      : 0
    : studentTotal > 0
    ? Math.round((studentPresentCount / studentTotal) * 100)
    : 100;

  const teacherOwnLogs = isTeacher
    ? staffLogs.filter((l: any) => !currentTeacherStaff || l.staffId === currentTeacherStaff.id)
    : [];
  const staffPresentCount = isTeacher
    ? teacherOwnLogs.filter((l: any) => l.status === "PRESENT").length
    : Object.values(staffSheet).filter((s) => s.status === "PRESENT").length;
  const staffAbsentCount = isTeacher
    ? teacherOwnLogs.filter((l: any) => l.status === "ABSENT").length
    : Object.values(staffSheet).filter((s) => s.status === "ABSENT").length;
  const staffLateCount = isTeacher
    ? teacherOwnLogs.filter((l: any) => l.status === "LATE").length
    : Object.values(staffSheet).filter((s) => s.status === "LATE").length;
  const staffTotal = isTeacher ? teacherOwnLogs.length : staffList.length;
  const staffRate =
    staffTotal > 0
      ? Math.round(((staffPresentCount + staffLateCount) / staffTotal) * 100)
      : isTeacher
      ? 0
      : 100;
  const hasStudentRowActions =
    canActivityModify &&
    sectionStudents.some((st: any) => studentLogs.some((l: any) => l.studentId === st.id));

  // Filter staff by search query
  const filteredStaffList = staffList.filter((m: any) => {
    const name = m.user?.name?.toLowerCase() || "";
    const email = m.user?.email?.toLowerCase() || "";
    const dept = m.department?.name?.toLowerCase() || "";
    const desig = m.designation?.toLowerCase() || "";
    const empId = m.employeeId?.toLowerCase() || "";
    const query = staffSearchQuery.toLowerCase();
    return (
      name.includes(query) ||
      email.includes(query) ||
      dept.includes(query) ||
      desig.includes(query) ||
      empId.includes(query)
    );
  });
  const hasStaffRowActions = filteredStaffList.some((m: any) =>
    staffLogs.some((l: any) => l.staffId === m.id)
  );

  const getTabBadgeClass = (isActive: boolean) =>
    `ml-1 text-[10px] px-1.5 py-0 ${
      isActive
        ? "bg-primary-foreground/20 hover:bg-primary-foreground/25 border-primary-foreground/35 text-primary-foreground"
        : "bg-muted text-foreground border-border"
    }`;

  type AttendanceExportMode =
    | "STUDENT_SHEET"
    | "STAFF_SHEET"
    | "HISTORY_STUDENT"
    | "HISTORY_STAFF"
    | "ANALYTICS_WATCHLIST";

  const handleExportCsv = async (mode: AttendanceExportMode) => {
    if (isExportingCsv) return;
    setIsExportingCsv(true);
    try {
      const params = new URLSearchParams();
      params.set("mode", mode);
      if (activeTenantId) params.set("tenantId", activeTenantId);

      if (mode === "STUDENT_SHEET") {
        if (selectedSectionId) params.set("sectionId", selectedSectionId);
        if (selectedDate) params.set("date", selectedDate);
        if (selectedMonth) params.set("month", selectedMonth);
      } else if (mode === "STAFF_SHEET") {
        if (selectedDate) params.set("date", selectedDate);
        if (staffSearchQuery.trim()) params.set("search", staffSearchQuery.trim());
      } else if (mode === "HISTORY_STUDENT" || mode === "HISTORY_STAFF") {
        if (historyDate) params.set("date", historyDate);
        if (historySearch.trim()) params.set("search", historySearch.trim());
      } else if (mode === "ANALYTICS_WATCHLIST") {
        params.set("period", analyticsPeriod);
        if (analyticsClassId && analyticsClassId !== "ALL") params.set("gradeLevelId", analyticsClassId);
        params.set("threshold", "75");
        if (analyticsSearch.trim()) params.set("search", analyticsSearch.trim());
      }

      const res = await fetch(`/api/attendance/export?${params.toString()}`, {
        headers: {
          ...(activeTenantId ? { "x-tenant-id": activeTenantId } : {}),
          ...(activeRole ? { "x-user-role": activeRole } : {}),
          ...(user?.id ? { "x-user-id": user.id } : {}),
          ...(user?.email ? { "x-user-email": user.email } : {}),
        },
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || "Failed to export attendance CSV.");
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const disposition = res.headers.get("content-disposition") || "";
      const filenameMatch = /filename="([^"]+)"/i.exec(disposition);
      link.download = filenameMatch?.[1] || `attendance-export-${todayStr}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Attendance records exported to CSV!");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to export CSV.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      <DashboardBanner
        badgeText="Institutional Attendance Portal"
        badgeSubtext={activeTenantName}
        title="Attendance & Daily Roll Call Management"
        description="Manage classroom roll calls, faculty morning clock-ins, biometric synchronization, and monthly absentee analytics."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="text-xs py-1 px-2.5 bg-chart-2/10 text-chart-2 border-chart-2/25"
            >
              {weekdayStats.elapsedWeekdays} / {weekdayStats.totalMonthWeekdays} Weekdays
            </Badge>
            <Badge
              variant="outline"
              className="text-xs py-1 px-2.5 bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
            >
              Weekend: {formatWeekendSummary(weekendDays, weekendDates, weekendMonths, weekendWeeks)}
              {effectiveForSelectedDate.source !== "GLOBAL" &&
                ` (${effectiveForSelectedDate.source === "WEEK" ? "Week Rule" : "Month Rule"}: ${formatWeekendDayList(effectiveForSelectedDate.days)})`}
            </Badge>
            <Badge
              variant="outline"
              className="text-xs py-1 px-2.5 bg-primary/10 text-primary border-primary/25"
            >
              <UimCalender className="h-3 w-3 mr-1.5" />
              Date: {selectedDate}
            </Badge>
            {canActivityModify && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleOpenWeekendModal}
                className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer bg-card border-primary/25 text-primary hover:bg-primary/10"
              >
                <UimCalender className="h-3.5 w-3.5" />
                Set Weekend
              </Button>
            )}
          </div>
        }
      />

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <Button
          variant={activeTab === "STUDENTS" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("STUDENTS")}
          className="gap-2 text-xs font-semibold h-9 rounded-lg cursor-pointer"
        >
          <GraduationCap className="h-4 w-4" />
          {isStudentOrParent ? "My Attendance Record" : "Student Roll Call"}
          <Badge
            variant={activeTab === "STUDENTS" ? "ghost" : "outline"}
            className={getTabBadgeClass(activeTab === "STUDENTS")}
          >
            {studentTotal}
          </Badge>
        </Button>

        {(canModify || isTeacher) && (
          <Button
            variant={activeTab === "STAFF" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("STAFF")}
            className="gap-2 text-xs font-semibold h-9 rounded-lg cursor-pointer"
          >
            <Briefcase className="h-4 w-4" />
            {isTeacher ? "My Teacher Attendance" : "Teacher & Staff Attendance"}
            <Badge
              variant={activeTab === "STAFF" ? "ghost" : "outline"}
              className={getTabBadgeClass(activeTab === "STAFF")}
            >
              {staffTotal}
            </Badge>
          </Button>
        )}

        {canActivityModify && (
          <Button
            variant={activeTab === "HISTORY" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("HISTORY")}
            className="gap-2 text-xs font-semibold h-9 rounded-lg cursor-pointer"
          >
            <History className="h-4 w-4" />
            Attendance Logs
          </Button>
        )}

        {!isStudentOrParent && (
          <Button
            variant={activeTab === "ANALYTICS" ? "default" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("ANALYTICS")}
            className="gap-2 text-xs font-semibold h-9 rounded-lg cursor-pointer"
          >
            <BarChart3 className="h-4 w-4" />
            Monthly Attendance Analytics &amp; Alerts
          </Button>
        )}
      </div>

      {/* TAB 1: STUDENT ATTENDANCE */}
      {activeTab === "STUDENTS" && (
        <div className="space-y-6">
          {/* Variable-Color Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Attendance Standing"
              value={`${studentRate}%`}
              description={
                isStudentOrParent
                  ? `${studentPresentCount} / ${weekdayStats.elapsedWeekdays} active weekdays`
                  : `${weekdayStats.elapsedWeekdays} / ${weekdayStats.totalMonthWeekdays} month weekdays`
              }
              icon={UimCalender}
              iconColor="text-primary"
              iconBg="bg-primary/15"
              accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
            />
            <MetricCard
              title={isStudentOrParent ? "Weekdays Present" : "Present in Class"}
              value={studentPresentCount.toString()}
              description={
                isStudentOrParent
                  ? `Out of ${weekdayStats.elapsedWeekdays} elapsed weekdays`
                  : "Students present today"
              }
              icon={CheckCircle2}
              iconColor="text-chart-2"
              iconBg="bg-chart-2/15"
              accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
            />
            <MetricCard
              title="Absent Today"
              value={studentAbsentCount.toString()}
              description="Requires guardian SMS alert"
              icon={XCircle}
              iconColor="text-destructive"
              iconBg="bg-destructive/15"
              accentClass="border-t-2 border-t-destructive bg-gradient-to-br from-destructive/[0.06] to-card"
            />
            <MetricCard
              title="Late Arrivals"
              value={studentLateCount.toString()}
              description="Marked tardy at morning bell"
              icon={UimClock}
              iconColor="text-chart-4"
              iconBg="bg-chart-4/15"
              accentClass="border-t-2 border-t-chart-4 bg-gradient-to-br from-chart-4/[0.06] to-card"
            />
          </div>

          {/* Controls & Filter Bar (Admin/Teacher only — Students see only their own records) */}
          {isStudentOrParent ? (
            <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3.5 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-2/[0.06] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base font-bold text-foreground">
                    My Personal Attendance History
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Showing only your verified attendance logs in {students[0]?.gradeLevel?.name || "your enrolled class"}.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="rounded-md px-2.5 py-0.5 text-[11px] bg-primary/12 text-primary border-primary/25"
                  >
                    {studentLogs.length} Record(s)
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isExportingCsv || studentLogs.length === 0}
                    onClick={() => handleExportCsv("HISTORY_STUDENT")}
                    className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 disabled:opacity-50"
                  >
                    {isExportingCsv ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                    )}
                    Export CSV
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
                          Date
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Class &amp; Section
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Status
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                          Remarks
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {studentLogs.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-10 text-xs text-muted-foreground">
                            No attendance records logged for your account yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        studentLogs.map((log: any, idx: number) => (
                          <TableRow
                            key={log.id}
                            className={`border-b border-border/50 ${
                              idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                            }`}
                          >
                            <TableCell className="pl-5 text-xs font-medium text-foreground">
                              {new Date(log.date).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {students[0]?.gradeLevel?.name || "Enrolled Class"} &bull;{" "}
                              {log.section?.name || students[0]?.section?.name || "Section A"}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeTone(
                                  log.status
                                )}`}
                              >
                                {log.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="pr-5 text-xs text-muted-foreground">
                              {log.remarks || "—"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ) : (
          <>
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            {/* Subtle Schedule Status Strip */}
            <div className="px-4 py-2.5 bg-gradient-to-r from-primary/[0.06] via-muted/25 to-chart-2/[0.05] border-b border-border/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="h-2 w-2 rounded-full bg-chart-2 shrink-0" />
                <span className="font-semibold text-foreground">
                  {getWeekdayName(getDayOfWeekFromIsoDate(selectedDate))} &bull;{" "}
                  {formatSpecificDateLabel(selectedDate).replace(/\s*\([^)]*\)$/, "")}
                </span>
                <span className="text-muted-foreground hidden sm:inline">&bull;</span>
                <span className="text-muted-foreground">
                  Weekends disabled ({formatWeekendDayList(effectiveForSelectedDate.days)}
                  {effectiveForSelectedDate.source === "WEEK"
                    ? " • Week Rule"
                    : effectiveForSelectedDate.source === "MONTH"
                    ? " • Month Rule"
                    : ""}
                  )
                </span>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-semibold py-0.5 px-2 bg-primary/10 text-primary border-primary/25"
              >
                Max Date: Today
              </Badge>
            </div>

            {/* Aligned Controls & Actions Row */}
            <div className="p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-end gap-3 flex-1">
                <div className="space-y-1.5 lg:w-56">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <UimCalender className="h-3.5 w-3.5 text-primary" />
                    Select Date
                  </Label>
                  <DatePicker
                    value={selectedDate}
                    maxDate={todayStr}
                    isDateDisabled={isDateWeekend}
                    onChange={(val) => handleDateChange(val)}
                    placeholder="Select weekday"
                    className="h-10 rounded-xl bg-background/80 border-border/80 font-medium shadow-2xs hover:border-primary/40 transition-colors"
                  />
                </div>

                <div className="space-y-1.5 lg:flex-1 lg:max-w-sm">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5 text-primary" />
                    Class &amp; Section
                  </Label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <ShadcnSelect
                        value={selectedSectionId}
                        onValueChange={setSelectedSectionId}
                        disabled={allSections.length === 0}
                        className="w-full h-10 rounded-xl bg-background/80 border-border/80 font-medium shadow-2xs"
                        placeholder={
                          allSections.length === 0
                            ? "No Class / Section Available"
                            : "Select class section"
                        }
                        options={allSections.map((sec: any) => {
                          const secDisplay = sec.name?.toLowerCase().startsWith("section")
                            ? sec.name
                            : `Section ${sec.name}`;
                          return {
                            value: sec.id,
                            label: `${sec.className} — ${secDisplay}`,
                          };
                        })}
                      />
                    </div>
                    {canModify && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowCreateClass(true)}
                        title="Create new class"
                        className="h-10 px-3 rounded-xl text-xs font-semibold shrink-0 cursor-pointer bg-card border-primary/25 text-primary hover:bg-primary/10"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Class
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {canModify && (
                <CreateClassModal open={showCreateClass} onOpenChange={setShowCreateClass} />
              )}

              {canActivityModify ? (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={markAllStudentsPresent}
                    disabled={!canMarkAttendance}
                    title={
                      !canMarkAttendance
                        ? "Select a class with enrolled students to mark attendance"
                        : "Mark all students present"
                    }
                    className="h-10 rounded-xl px-4 text-xs font-semibold cursor-pointer bg-card border-chart-2/30 text-chart-2 hover:bg-chart-2/10 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckCheck className="h-3.5 w-3.5 mr-1.5" />
                    Mark All Present
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSaveStudentAttendance}
                    disabled={isSubmitting || !canMarkAttendance}
                    title={
                      !canMarkAttendance
                        ? "Select a class with enrolled students to save roll call"
                        : "Save attendance roll call"
                    }
                    className="h-10 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Save className="h-3.5 w-3.5 mr-1.5" />
                    {isSubmitting ? "Saving..." : "Save Roll Call"}
                  </Button>
                </div>
              ) : (
                <Badge variant="outline" className="text-xs py-1 px-3 self-end md:self-center">
                  Read-Only Roll Call
                </Badge>
              )}
            </div>
          </Card>

          {/* Student Roster Table */}
          <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3.5 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-2/[0.06] flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <CardTitle className="text-base font-bold text-foreground">
                  Section Roster &amp; Roll Call Sheet
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Record daily attendance for {selectedDate}. Toggle buttons update student status
                  instantly.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge
                  variant="outline"
                  className="rounded-md px-2.5 py-0.5 text-[11px] bg-primary/12 text-primary border-primary/25"
                >
                  {sectionStudents.length} Students
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isExportingCsv || sectionStudents.length === 0}
                  onClick={() => handleExportCsv("STUDENT_SHEET")}
                  className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 shadow-2xs disabled:opacity-50"
                >
                  {isExportingCsv ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                  )}
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div ref={historyTableWrapRef} className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      {hasStudentRowActions && (
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                          Actions
                        </TableHead>
                      )}
                      <TableHead
                        className={cn(
                          "text-[11px] font-bold uppercase tracking-wider text-foreground/80 w-24",
                          !hasStudentRowActions && "pl-5"
                        )}
                      >
                        Roll
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Student Name
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Admission ID
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Month Present ({weekdayStats.elapsedWeekdays} Weekdays)
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Current Status
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                        Toggle Status
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sectionStudents.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={hasStudentRowActions ? 7 : 6}
                          className="text-center py-10 text-xs text-muted-foreground"
                        >
                          No students enrolled in this section.
                        </TableCell>
                      </TableRow>
                    ) : (
                      sectionStudents.map((st: any, idx: number) => {
                        const status = studentSheet[st.id] || "PRESENT";
                        const existingLog = studentLogs.find((l: any) => l.studentId === st.id);
                        const sName = st.user?.name || "Student";
                        const stStat = weekdayStats.byStudent?.[st.id];
                        const attended = stStat ? stStat.attendedDays : 0;
                        const wdCount = weekdayStats.elapsedWeekdays || 0;
                        const stRate =
                          wdCount > 0 ? Math.min(100, Math.round((attended / wdCount) * 100)) : 0;
                        const studentPopoverKey = `student-${st.id}`;
                        const isActionOpen = openActionRowId === studentPopoverKey;

                        return (
                          <TableRow
                            key={st.id}
                            className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                              idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                            }`}
                          >
                            {hasStudentRowActions && (
                              <TableCell className="pl-5 text-center">
                                {existingLog ? (
                                  <Popover
                                    open={isActionOpen}
                                    onOpenChange={(open) =>
                                      setOpenActionRowId(open ? studentPopoverKey : null)
                                    }
                                  >
                                    <PopoverTrigger
                                      render={
                                        <button
                                          type="button"
                                          aria-label={`Actions for ${sName}`}
                                          title="Edit or delete attendance"
                                          className={cn(
                                            "h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs mx-auto",
                                            isActionOpen
                                              ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                              : "bg-card border-border/90 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"
                                          )}
                                        >
                                          <MoreVertical className="h-4 w-4" />
                                        </button>
                                      }
                                    />
                                    <PopoverContent
                                      align="start"
                                      sideOffset={8}
                                      className="w-60 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                                    >
                                      <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                            Student Actions
                                          </span>
                                          <Badge
                                            variant="outline"
                                            className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                          >
                                            Roll #{st.rollNumber}
                                          </Badge>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                          <p className="text-xs font-semibold text-foreground truncate">
                                            {sName}
                                          </p>
                                          <Badge
                                            variant="outline"
                                            className={`text-[9px] px-1.5 py-0 font-semibold shrink-0 ${getStatusBadgeTone(
                                              existingLog.status || status
                                            )}`}
                                          >
                                            {existingLog.status || status}
                                          </Badge>
                                        </div>
                                      </div>

                                      <div className="p-1.5 space-y-0.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenActionRowId(null);
                                            handleOpenEdit(existingLog, "STUDENT");
                                          }}
                                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                        >
                                          <div className="h-7 w-7 rounded-lg bg-primary/12 flex items-center justify-center shrink-0">
                                            <WithiconsEditDuo className="h-3.5 w-3.5" />
                                          </div>
                                          <div className="min-w-0">
                                            <p className="text-xs font-semibold text-foreground">
                                              Edit Attendance
                                            </p>
                                            <p className="text-[10px] text-muted-foreground truncate">
                                              Modify status &amp; admin remarks
                                            </p>
                                          </div>
                                        </button>

                                        {canDelete && (
                                          <div className="pt-1.5 mt-1 border-t border-border/70">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setOpenActionRowId(null);
                                                setDeletingRecord({
                                                  ...existingLog,
                                                  _type: "STUDENT",
                                                  label: `${sName} (${selectedDate})`,
                                                });
                                              }}
                                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer"
                                            >
                                              <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0">
                                                <IcTwotoneDelete className="h-3.5 w-3.5" />
                                              </div>
                                              <div className="min-w-0">
                                                <p className="text-xs font-semibold text-destructive">
                                                  Delete Entry
                                                </p>
                                                <p className="text-[10px] text-muted-foreground truncate">
                                                  Remove saved record for {selectedDate}
                                                </p>
                                              </div>
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                ) : (
                                  <span className="text-xs text-muted-foreground/40 select-none">—</span>
                                )}
                              </TableCell>
                            )}
                            <TableCell className={cn(!hasStudentRowActions && "pl-5")}>
                              <Badge
                                variant="outline"
                                className="text-[11px] font-bold bg-chart-5/12 text-chart-5 border-chart-5/25"
                              >
                                #{st.rollNumber}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0">
                                  {getInitials(sName, "ST")}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs text-foreground truncate">
                                    {sName}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground truncate">
                                    {st.user?.email}
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className="text-[11px] bg-chart-3/10 text-chart-3 border-chart-3/25"
                              >
                                {st.admissionNumber}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-foreground">
                                  {attended} / {wdCount} Days
                                </span>
                                <Badge
                                  variant="outline"
                                  className={`text-[10px] font-semibold px-1.5 py-0 ${
                                    stRate >= 75
                                      ? "bg-chart-2/12 text-chart-2 border-chart-2/30"
                                      : stRate > 0
                                      ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
                                      : "bg-muted text-muted-foreground border-border"
                                  }`}
                                >
                                  {stRate}%
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeTone(
                                  status
                                )}`}
                              >
                                {status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right pr-5">
                              {canActivityModify ? (
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "PRESENT" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "PRESENT")}
                                    className={`h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer ${
                                      status === "PRESENT"
                                        ? "bg-chart-2 text-primary-foreground border-chart-2 hover:bg-chart-2/90"
                                        : "hover:border-chart-2/40 hover:text-chart-2"
                                    }`}
                                  >
                                    Present
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "ABSENT" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "ABSENT")}
                                    className={`h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer ${
                                      status === "ABSENT"
                                        ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                        : "hover:border-destructive/40 hover:text-destructive"
                                    }`}
                                  >
                                    Absent
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "LATE" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "LATE")}
                                    className={`h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer ${
                                      status === "LATE"
                                        ? "bg-chart-4 text-primary-foreground border-chart-4 hover:bg-chart-4/90"
                                        : "hover:border-chart-4/40 hover:text-chart-4"
                                    }`}
                                  >
                                    Late
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={status === "EXCUSED" ? "default" : "outline"}
                                    onClick={() => handleStudentStatusChange(st.id, "EXCUSED")}
                                    className={`h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer ${
                                      status === "EXCUSED"
                                        ? "bg-chart-3 text-primary-foreground border-chart-3 hover:bg-chart-3/90"
                                        : "hover:border-chart-3/40 hover:text-chart-3"
                                    }`}
                                  >
                                    Excused
                                  </Button>
                                </div>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] text-muted-foreground"
                                >
                                  View Only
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
          </>
          )}
        </div>
      )}

      {/* TAB 2: TEACHER & STAFF ATTENDANCE */}
      {activeTab === "STAFF" && isTeacher && (() => {
        const myLogForSelectedDate = teacherOwnLogs.find((l: any) => {
          const iso = l.date ? getIsoDateFromDbDate(l.date) : "";
          return iso === selectedDate;
        });

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                title="My Attendance Rate"
                value={`${staffRate}%`}
                description="Across your logged days"
                icon={UserCheck}
                iconColor="text-primary"
                iconBg="bg-primary/15"
                accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
              />
              <MetricCard
                title="Days Present"
                value={staffPresentCount.toString()}
                description="Verified on-campus duty"
                icon={CheckCircle2}
                iconColor="text-chart-2"
                iconBg="bg-chart-2/15"
                accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
              />
              <MetricCard
                title="Days Absent"
                value={staffAbsentCount.toString()}
                description="Recorded absences"
                icon={XCircle}
                iconColor="text-destructive"
                iconBg="bg-destructive/15"
                accentClass="border-t-2 border-t-destructive bg-gradient-to-br from-destructive/[0.06] to-card"
              />
              <MetricCard
                title="Late Arrivals"
                value={staffLateCount.toString()}
                description="Logged late check-ins"
                icon={UimClock}
                iconColor="text-chart-4"
                iconBg="bg-chart-4/15"
                accentClass="border-t-2 border-t-chart-4 bg-gradient-to-br from-chart-4/[0.06] to-card"
              />
            </div>

            <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
              <div className="px-4 py-2.5 bg-gradient-to-r from-primary/[0.06] via-muted/25 to-chart-5/[0.04] border-b border-border/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                  <span className="font-semibold text-foreground">
                    Self-Submission for {selectedDate} ({getWeekdayName(getDayOfWeekFromIsoDate(selectedDate))})
                  </span>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold py-0.5 px-2 bg-primary/10 text-primary border-primary/25"
                >
                  Personal Attendance Only &bull; Read-Only After Submit
                </Badge>
              </div>

              <div className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
                  <div className="md:col-span-3 space-y-1.5">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <UimCalender className="h-3.5 w-3.5 text-primary" />
                      Select Date
                    </Label>
                    <DatePicker
                      value={selectedDate}
                      maxDate={todayStr}
                      isDateDisabled={isDateWeekend}
                      onChange={(val) => handleDateChange(val)}
                      placeholder="Select weekday"
                      className="h-10 rounded-xl bg-background/80 border-border/80 font-medium shadow-2xs"
                    />
                  </div>

                  {myLogForSelectedDate ? (
                    <div className="md:col-span-9 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-chart-2/30 bg-chart-2/10 px-4 py-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-chart-2" />
                          <span className="text-xs font-bold text-foreground">
                            Attendance Already Submitted for {selectedDate}
                          </span>
                          <Badge
                            variant="outline"
                            className={`text-[10px] font-semibold ${getStatusBadgeTone(
                              myLogForSelectedDate.status
                            )}`}
                          >
                            {myLogForSelectedDate.status}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {myLogForSelectedDate.checkIn
                            ? `Submitted at ${new Date(myLogForSelectedDate.checkIn).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}`
                            : "Recorded"}
                          {myLogForSelectedDate.remarks ? ` • Note: ${myLogForSelectedDate.remarks}` : ""}
                          {" • Teachers cannot update submitted faculty attendance."}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] bg-card text-muted-foreground">
                        Locked
                      </Badge>
                    </div>
                  ) : (
                    <>
                      <div className="md:col-span-3 space-y-1.5">
                        <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Attendance Status
                        </Label>
                        <ShadcnSelect
                          value={myStaffStatus}
                          onValueChange={(val) => setMyStaffStatus(val as AttendanceStatus)}
                          className="w-full data-[size=default]:h-10 h-10 rounded-xl bg-background/80 border-border/80 text-xs font-medium"
                          options={[
                            { value: "PRESENT", label: "Present (Attended)" },
                            { value: "LATE", label: "Late Arrival" },
                            { value: "HALF_DAY", label: "Half Day" },
                            { value: "EXCUSED", label: "Excused" },
                            { value: "ABSENT", label: "Absent" },
                          ]}
                        />
                      </div>

                      <div className="md:col-span-4 space-y-1.5">
                        <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Optional Note
                        </Label>
                        <Input
                          type="text"
                          value={myStaffRemarks}
                          onChange={(e) => setMyStaffRemarks(e.target.value)}
                          placeholder="Duty note (optional)..."
                          className="h-10 rounded-xl text-xs bg-background/80 border-border/80"
                        />
                      </div>

                      <div className="md:col-span-2 flex justify-end">
                        <Button
                          type="button"
                          onClick={handleSubmitOwnTeacherAttendance}
                          disabled={
                            isSubmitting ||
                            !currentTeacherStaff?.id ||
                            selectedDate > todayStr ||
                            isSelectedDateWeekend
                          }
                          className="h-10 w-full rounded-xl px-4 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs disabled:opacity-50"
                        >
                          <Save className="h-3.5 w-3.5 mr-1.5" />
                          {isSubmitting ? "Submitting..." : "Submit"}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </Card>

            <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
              <CardHeader className="pb-3.5 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <CardTitle className="text-base font-bold text-foreground">
                    My Teacher Attendance History
                  </CardTitle>
                  <CardDescription className="text-xs text-muted-foreground">
                    Personal faculty attendance records only. Other teachers&apos; records are hidden and updates are disabled.
                  </CardDescription>
                </div>
                <Badge
                  variant="outline"
                  className="rounded-md px-2.5 py-0.5 text-[11px] bg-primary/12 text-primary border-primary/25"
                >
                  {teacherOwnLogs.length} Record(s)
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
                          Date
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Status
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                          Check-in Time
                        </TableHead>
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                          Remarks
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teacherOwnLogs.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="text-center py-10 text-xs text-muted-foreground"
                          >
                            No personal faculty attendance records submitted yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        teacherOwnLogs.map((row: any, idx: number) => (
                          <TableRow
                            key={row.id}
                            className={`border-b border-border/50 ${
                              idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                            }`}
                          >
                            <TableCell className="pl-5 text-xs font-medium">
                              <Badge
                                variant="outline"
                                className="text-[11px] bg-chart-3/10 text-chart-3 border-chart-3/25 inline-flex items-center gap-1"
                              >
                                <UimCalender className="h-3 w-3" />
                                {row.date ? new Date(row.date).toLocaleDateString("en-GB") : "-"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeTone(
                                  row.status
                                )}`}
                              >
                                {row.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {row.checkIn
                                ? new Date(row.checkIn).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "-"}
                            </TableCell>
                            <TableCell className="pr-5 text-xs text-muted-foreground">
                              {row.remarks || "-"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {activeTab === "STAFF" && canModify && (
        <div className="space-y-6">
          {/* Variable-Color Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              title="Faculty Attendance"
              value={`${staffRate}%`}
              description="Present faculty percentage"
              icon={UserCheck}
              iconColor="text-primary"
              iconBg="bg-primary/15"
              accentClass="border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.06] to-card"
            />
            <MetricCard
              title="Present Teachers"
              value={staffPresentCount.toString()}
              description="On-campus active duty"
              icon={CheckCircle2}
              iconColor="text-chart-2"
              iconBg="bg-chart-2/15"
              accentClass="border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.06] to-card"
            />
            <MetricCard
              title="Staff Absent"
              value={staffAbsentCount.toString()}
              description="Unscheduled absence"
              icon={XCircle}
              iconColor="text-destructive"
              iconBg="bg-destructive/15"
              accentClass="border-t-2 border-t-destructive bg-gradient-to-br from-destructive/[0.06] to-card"
            />
            <MetricCard
              title="Late Clock-ins"
              value={staffLateCount.toString()}
              description="Arrived past 08:30 AM"
              icon={UimClock}
              iconColor="text-chart-4"
              iconBg="bg-chart-4/15"
              accentClass="border-t-2 border-t-chart-4 bg-gradient-to-br from-chart-4/[0.06] to-card"
            />
          </div>

          {/* Controls & Search */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <div className="px-4 py-2.5 bg-gradient-to-r from-primary/[0.06] via-muted/25 to-chart-5/[0.04] border-b border-border/60 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                <span className="font-semibold text-foreground">
                  {getWeekdayName(getDayOfWeekFromIsoDate(selectedDate))} &bull;{" "}
                  {formatSpecificDateLabel(selectedDate).replace(/\s*\([^)]*\)$/, "")}
                </span>
                <span className="text-muted-foreground">&bull;</span>
                <span className="text-muted-foreground">
                  Weekends disabled ({formatWeekendDayList(effectiveForSelectedDate.days)})
                </span>
              </div>
              <Badge
                variant="outline"
                className="text-[10px] font-semibold py-0.5 px-2 bg-primary/10 text-primary border-primary/25"
              >
                Max Date: Today
              </Badge>
            </div>

            <div className="p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:items-end gap-3 flex-1">
                <div className="space-y-1.5 lg:w-56">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <UimCalender className="h-3.5 w-3.5 text-primary" />
                    Select Date
                  </Label>
                  <DatePicker
                    value={selectedDate}
                    maxDate={todayStr}
                    isDateDisabled={isDateWeekend}
                    onChange={(val) => handleDateChange(val)}
                    placeholder="Select weekday"
                    className="h-10 rounded-xl bg-background/80 border-border/80 font-medium shadow-2xs hover:border-primary/40 transition-colors"
                  />
                </div>

                <div className="space-y-1.5 lg:flex-1 lg:max-w-xs">
                  <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Search className="h-3.5 w-3.5 text-primary" />
                    Search Faculty
                  </Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary/75" />
                    <Input
                      type="text"
                      placeholder="Search by name, Emp ID, or dept..."
                      value={staffSearchQuery}
                      onChange={(e) => setStaffSearchQuery(e.target.value)}
                      className="h-10 rounded-xl text-xs pl-8 w-full bg-background/80 border-border/80 shadow-2xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={markAllStaffPresent}
                  disabled={filteredStaffList.length === 0 || selectedDate > todayStr || isSelectedDateWeekend}
                  className="h-10 rounded-xl px-4 text-xs font-semibold cursor-pointer bg-card border-chart-2/30 text-chart-2 hover:bg-chart-2/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCheck className="h-3.5 w-3.5 mr-1.5" />
                  Quick All Staff Present
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveStaffAttendance}
                  disabled={isSubmitting || staffList.length === 0 || selectedDate > todayStr || isSelectedDateWeekend}
                  className="h-10 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  {isSubmitting ? "Saving..." : "Save Faculty Attendance"}
                </Button>
              </div>
            </div>
          </Card>

          {/* Staff Roster Table */}
          <Card className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
            <CardHeader className="pb-3.5 border-b border-border bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <CardTitle className="text-base font-bold text-foreground">
                  Faculty &amp; Staff Daily Attendance Roster
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Daily clock-in times, departure stamps, and attendance status logs for{" "}
                  {selectedDate}.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge
                  variant="outline"
                  className="rounded-md px-2.5 py-0.5 text-[11px] bg-primary/12 text-primary border-primary/25"
                >
                  {filteredStaffList.length} Faculty Members
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isExportingCsv || filteredStaffList.length === 0}
                  onClick={() => handleExportCsv("STAFF_SHEET")}
                  className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 shadow-2xs disabled:opacity-50"
                >
                  {isExportingCsv ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                  )}
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div ref={historyTableWrapRef} className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      {hasStaffRowActions && (
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                          Actions
                        </TableHead>
                      )}
                      <TableHead
                        className={cn(
                          "text-[11px] font-bold uppercase tracking-wider text-foreground/80 w-32",
                          !hasStaffRowActions && "pl-5"
                        )}
                      >
                        Emp ID
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Faculty Member
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Department &amp; Designation
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Check-in / Check-out
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Status
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                        Quick Toggle
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredStaffList.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={hasStaffRowActions ? 7 : 6}
                          className="text-center py-10 text-xs text-muted-foreground"
                        >
                          No faculty members found matching your search.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredStaffList.map((m: any, idx: number) => {
                        const att = staffSheet[m.id] || {
                          status: "PRESENT",
                          checkIn: "08:30 AM",
                          checkOut: "04:30 PM",
                          remarks: "",
                        };
                        const existingStaffLog = staffLogs.find((l: any) => l.staffId === m.id);
                        const fName = m.user?.name || "Teacher";
                        const staffPopoverKey = `staff-${m.id}`;
                        const isStaffMenuOpen = openActionRowId === staffPopoverKey;

                        return (
                          <TableRow
                            key={m.id}
                            className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                              idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                            }`}
                          >
                            {hasStaffRowActions && (
                              <TableCell className="pl-5 text-center">
                                {existingStaffLog ? (
                                  <Popover
                                    open={isStaffMenuOpen}
                                    onOpenChange={(open) =>
                                      setOpenActionRowId(open ? staffPopoverKey : null)
                                    }
                                  >
                                    <PopoverTrigger
                                      render={
                                        <button
                                          type="button"
                                          aria-label={`Actions for ${fName}`}
                                          title="Edit or delete faculty attendance"
                                          className={cn(
                                            "h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs mx-auto",
                                            isStaffMenuOpen
                                              ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                              : "bg-card border-border/90 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"
                                          )}
                                        >
                                          <MoreVertical className="h-4 w-4" />
                                        </button>
                                      }
                                    />
                                    <PopoverContent
                                      align="start"
                                      sideOffset={8}
                                      className="w-60 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                                    >
                                      <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                            Faculty Actions
                                          </span>
                                          <Badge
                                            variant="outline"
                                            className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                          >
                                            {m.employeeId}
                                          </Badge>
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                          <p className="text-xs font-semibold text-foreground truncate">
                                            {fName}
                                          </p>
                                          <Badge
                                            variant="outline"
                                            className={`text-[9px] px-1.5 py-0 font-semibold shrink-0 ${getStatusBadgeTone(
                                              existingStaffLog.status || att.status
                                            )}`}
                                          >
                                            {existingStaffLog.status || att.status}
                                          </Badge>
                                        </div>
                                      </div>

                                      <div className="p-1.5 space-y-0.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenActionRowId(null);
                                            handleOpenEdit(existingStaffLog, "STAFF");
                                          }}
                                          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                        >
                                          <div className="h-7 w-7 rounded-lg bg-primary/12 flex items-center justify-center shrink-0">
                                            <WithiconsEditDuo className="h-3.5 w-3.5" />
                                          </div>
                                          <div className="min-w-0">
                                            <p className="text-xs font-semibold text-foreground">
                                              Edit Shift &amp; Status
                                            </p>
                                            <p className="text-[10px] text-muted-foreground truncate">
                                              Clock-in/out times &amp; remarks
                                            </p>
                                          </div>
                                        </button>

                                        {canDelete && (
                                          <div className="pt-1.5 mt-1 border-t border-border/70">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setOpenActionRowId(null);
                                                setDeletingRecord({
                                                  ...existingStaffLog,
                                                  _type: "STAFF",
                                                  label: `${fName} (${selectedDate})`,
                                                });
                                              }}
                                              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer"
                                            >
                                              <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0">
                                                <IcTwotoneDelete className="h-3.5 w-3.5" />
                                              </div>
                                              <div className="min-w-0">
                                                <p className="text-xs font-semibold text-destructive">
                                                  Delete Entry
                                                </p>
                                                <p className="text-[10px] text-muted-foreground truncate">
                                                  Remove saved log for {selectedDate}
                                                </p>
                                              </div>
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                ) : (
                                  <span className="text-xs text-muted-foreground/40 select-none">—</span>
                                )}
                              </TableCell>
                            )}
                            <TableCell className={cn(!hasStaffRowActions && "pl-5")}>
                              <Badge
                                variant="outline"
                                className="text-[11px] font-medium bg-chart-3/10 text-chart-3 border-chart-3/25"
                              >
                                {m.employeeId}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0">
                                  {getInitials(fName, "FM")}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs text-foreground truncate">
                                    {fName}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground truncate">
                                    {m.user?.email}
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="space-y-1">
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-semibold px-2 py-0 bg-chart-5/10 text-chart-5 border-chart-5/25"
                                >
                                  {m.department?.name || "Academics"}
                                </Badge>
                                <div className="text-[11px] text-muted-foreground">
                                  {m.designation || "Faculty Member"}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="inline-flex items-center gap-1.5 text-[11px]">
                                <span className="px-1.5 py-0.5 rounded bg-chart-2/12 text-chart-2 font-semibold">
                                  In: {att.checkIn || "08:30 AM"}
                                </span>
                                <span className="text-muted-foreground">&bull;</span>
                                <span className="px-1.5 py-0.5 rounded bg-chart-3/12 text-chart-3 font-semibold">
                                  Out: {att.checkOut || "04:30 PM"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeTone(
                                  att.status
                                )}`}
                              >
                                {att.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right pr-5">
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={att.status === "PRESENT" ? "default" : "outline"}
                                  onClick={() => handleStaffStatusChange(m.id, "PRESENT")}
                                  className={`h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer ${
                                    att.status === "PRESENT"
                                      ? "bg-chart-2 text-primary-foreground border-chart-2 hover:bg-chart-2/90"
                                      : "hover:border-chart-2/40 hover:text-chart-2"
                                  }`}
                                >
                                  Present
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={att.status === "LATE" ? "default" : "outline"}
                                  onClick={() => handleStaffStatusChange(m.id, "LATE")}
                                  className={`h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer ${
                                    att.status === "LATE"
                                      ? "bg-chart-4 text-primary-foreground border-chart-4 hover:bg-chart-4/90"
                                      : "hover:border-chart-4/40 hover:text-chart-4"
                                  }`}
                                >
                                  Late
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={att.status === "ABSENT" ? "default" : "outline"}
                                  onClick={() => handleStaffStatusChange(m.id, "ABSENT")}
                                  className={`h-7 px-2.5 text-[11px] rounded-md font-semibold cursor-pointer ${
                                    att.status === "ABSENT"
                                      ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                      : "hover:border-destructive/40 hover:text-destructive"
                                  }`}
                                >
                                  Absent
                                </Button>
                              </div>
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
        </div>
      )}

      {/* TAB 3: ATTENDANCE HISTORY LOGS */}
      {activeTab === "HISTORY" && (() => {
        const historyRows = historyAttendanceResponse?.data || [];
        const historyPagination = historyAttendanceResponse?.pagination || {
          page: historyPage,
          limit: historyLimit,
          total: historyRows.length,
          totalPages: 1,
          hasPrevPage: false,
          hasNextPage: false,
        };
        const safeTotalPages = Math.max(1, historyPagination.totalPages || 1);
        const startIdx =
          historyPagination.total === 0
            ? 0
            : (historyPagination.page - 1) * historyPagination.limit + 1;
        const endIdx = Math.min(
          historyPagination.total,
          historyPagination.page * historyPagination.limit
        );
        const visiblePages: Array<number | "ellipsis"> = [];
        for (let p = 1; p <= safeTotalPages; p++) {
          if (
            p === 1 ||
            p === safeTotalPages ||
            (p >= historyPagination.page - 1 && p <= historyPagination.page + 1)
          ) {
            visiblePages.push(p);
          } else if (visiblePages[visiblePages.length - 1] !== "ellipsis") {
            visiblePages.push("ellipsis");
          }
        }

        return (
        <div className="space-y-6">
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <div className="px-5 py-3 bg-gradient-to-r from-primary/[0.07] via-muted/30 to-chart-5/[0.05] border-b border-border/60 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="h-2 w-2 rounded-full bg-primary ring-4 ring-primary/15 shrink-0" />
                <span className="font-semibold text-foreground">
                  {historyTarget === "STUDENT" ? "Student Attendance Audit Logs" : "Faculty & Staff Attendance Logs"}
                </span>
                <span className="text-muted-foreground/70">&bull;</span>
                <span className="text-muted-foreground text-[11px] font-medium">
                  {historyDate ? `Filtered: ${formatSpecificDateLabel(historyDate)}` : "Showing all recorded dates"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold py-0.5 px-2.5 rounded-full bg-card/90 text-foreground border-border/80 shadow-2xs"
                >
                  {historyPagination.total} Record(s)
                </Badge>
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold py-0.5 px-2.5 rounded-full bg-primary/10 text-primary border-primary/20"
                >
                  Max Date: Today
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isExportingCsv || historyPagination.total === 0}
                  onClick={() =>
                    handleExportCsv(historyTarget === "STAFF" ? "HISTORY_STAFF" : "HISTORY_STUDENT")
                  }
                  className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 shadow-2xs disabled:opacity-50"
                >
                  {isExportingCsv ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                  )}
                  Export CSV
                </Button>
              </div>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              <div className="lg:col-span-3 flex flex-col gap-1.5 min-w-0">
                <Label className="h-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 leading-none">
                  <UserCheck className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Roster Target</span>
                </Label>
                <div className="w-full">
                  <ShadcnSelect
                    value={historyTarget}
                    onValueChange={(val) => {
                      setHistoryTarget(val as "STUDENT" | "STAFF");
                      setHistoryPage(1);
                    }}
                    className="w-full data-[size=default]:h-10 h-10 rounded-xl bg-background/70 border-border/80 text-xs font-medium shadow-2xs hover:border-primary/40 transition-colors"
                    options={[
                    { value: "STUDENT", label: "Students Attendance" },
                    {
                      value: "STAFF",
                      label: isTeacher ? "My Teacher Attendance" : "Teachers & Staff Attendance",
                    },
                    ]}
                  />
                </div>
              </div>

              <div className="lg:col-span-3 flex flex-col gap-1.5 min-w-0">
                <Label className="h-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 leading-none">
                  <UimCalender className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Filter by Date</span>
                </Label>
                <DatePicker
                  value={historyDate}
                  maxDate={todayStr}
                  isDateDisabled={isDateWeekend}
                  clearable
                  placeholder="All dates (optional)"
                  onChange={(val) => {
                    handleDateChange(val, true, setHistoryDate);
                    setHistoryPage(1);
                  }}
                  className="h-10 rounded-xl bg-background/70 border-border/80 text-xs font-medium shadow-2xs hover:border-primary/40 transition-colors"
                />
              </div>

              <div className="lg:col-span-4 flex flex-col gap-1.5 min-w-0">
                <Label className="h-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 leading-none">
                  <Search className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Search Logs</span>
                </Label>
                <div className="relative w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary/75 pointer-events-none" />
                  <Input
                    type="text"
                    placeholder={
                      historyTarget === "STUDENT"
                        ? "Name, roll, admission ID..."
                        : "Name, Emp ID, department..."
                    }
                    value={historySearch}
                    onChange={(e) => {
                      setHistorySearch(e.target.value);
                      setHistoryPage(1);
                    }}
                    className={`h-10 rounded-xl text-xs pl-8.5 w-full bg-background/70 border-border/80 font-medium shadow-2xs hover:border-primary/40 focus-visible:border-primary/50 transition-colors ${
                      historySearch ? "pr-8" : "pr-3"
                    }`}
                  />
                  {historySearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setHistorySearch("");
                        setHistoryPage(1);
                      }}
                      aria-label="Clear search"
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setHistoryDate("");
                    setHistorySearch("");
                    setHistoryPage(1);
                    refetchHistoryAtt();
                  }}
                  className={`h-10 w-full rounded-xl px-4 text-xs font-semibold cursor-pointer shadow-2xs transition-all ${
                    historyDate || historySearch
                      ? "bg-primary/5 border-primary/30 text-primary hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30"
                      : "bg-background/70 border-border/80 text-foreground hover:bg-muted/60 hover:border-border"
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Reset Filter
                </Button>
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-primary/[0.06] via-card to-chart-5/[0.06] flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <History className="h-4 w-4 text-primary" />
                  Recorded Attendance History Logs
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  As an administrator, you can modify attendance status, clock timestamps, or delete
                  incorrect logs.
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className="rounded-md px-2.5 py-0.5 text-[11px] bg-primary/12 text-primary border-primary/25"
              >
                {historyPagination.total} Records Found
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div ref={historyTableWrapRef} className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gradient-to-r from-primary/[0.08] via-muted/60 to-chart-2/[0.08]">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      {(!isTeacher || historyTarget === "STUDENT") && (
                        <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5 w-[74px] text-center">
                          Actions
                        </TableHead>
                      )}
                      <TableHead className={cn("text-[11px] font-bold uppercase tracking-wider text-foreground/80", isTeacher && historyTarget === "STAFF" && "pl-5")}>
                        Date
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        {historyTarget === "STUDENT" ? "Student" : "Staff Member"}
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        {historyTarget === "STUDENT" ? "Class & Roll" : "Department"}
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Status
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pr-5">
                        Remarks / Timing
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historyRows.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="text-center py-10 text-xs text-muted-foreground"
                        >
                          No recorded attendance logs found for this filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      historyRows.map((row: any, idx: number) => {
                        const dateDisplay = row.date
                          ? new Date(row.date).toLocaleDateString("en-GB")
                          : "-";
                        const name =
                          historyTarget === "STUDENT"
                            ? row.student?.user?.name || "Student"
                            : row.staff?.user?.name || "Teacher";
                        const email =
                          historyTarget === "STUDENT"
                            ? row.student?.user?.email
                            : row.staff?.user?.email;
                        const subtext =
                          historyTarget === "STUDENT"
                            ? `${row.student?.gradeLevel?.name ? `${row.student.gradeLevel.name} · ` : ""}Roll #${row.student?.rollNumber || "-"} · Adm: ${
                                row.student?.admissionNumber || "-"
                              }`
                            : `${row.staff?.department?.name || "Academics"} · ${
                                row.staff?.employeeId || "-"
                              }`;
                        const historyPopoverKey = `history-${row.id}`;
                        const isHistoryMenuOpen = openActionRowId === historyPopoverKey;

                        return (
                          <TableRow
                            key={row.id}
                            className={`border-b border-border/50 transition-colors hover:bg-primary/[0.04] ${
                              idx % 2 === 1 ? "bg-muted/20" : "bg-card"
                            }`}
                          >
                            {(!isTeacher || historyTarget === "STUDENT") && (
                              <TableCell className="pl-5 text-center">
                                <Popover
                                  open={isHistoryMenuOpen}
                                  onOpenChange={(open) =>
                                    setOpenActionRowId(open ? historyPopoverKey : null)
                                  }
                                >
                                  <PopoverTrigger
                                    render={
                                      <button
                                        type="button"
                                        aria-label={`Actions for ${name}`}
                                        title="Attendance log actions"
                                        className={cn(
                                          "h-8 w-8 rounded-full border inline-flex items-center justify-center transition-colors duration-150 cursor-pointer shadow-2xs mx-auto",
                                          isHistoryMenuOpen
                                            ? "bg-primary text-primary-foreground border-primary shadow-sm"
                                            : "bg-card border-border/90 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary"
                                        )}
                                      >
                                        <MoreVertical className="h-4 w-4" />
                                      </button>
                                    }
                                  />
                                  <PopoverContent
                                    align="start"
                                    sideOffset={8}
                                    className="w-60 p-0 overflow-hidden rounded-2xl border border-border/90 bg-popover/95 backdrop-blur-xl shadow-xl text-left"
                                  >
                                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-primary/10 via-muted/40 to-transparent border-b border-border/80 space-y-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                          {historyTarget === "STUDENT" ? "Student Log" : "Faculty Log"}
                                        </span>
                                        <Badge
                                          variant="outline"
                                          className="text-[9px] px-1.5 py-0 font-semibold bg-card text-foreground"
                                        >
                                          {dateDisplay}
                                        </Badge>
                                      </div>
                                      <div className="flex items-center justify-between gap-2">
                                        <p className="text-xs font-semibold text-foreground truncate">
                                          {name}
                                        </p>
                                        <Badge
                                          variant="outline"
                                          className={`text-[9px] px-1.5 py-0 font-semibold shrink-0 ${getStatusBadgeTone(
                                            row.status
                                          )}`}
                                        >
                                          {row.status}
                                        </Badge>
                                      </div>
                                    </div>

                                    <div className="p-1.5 space-y-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionRowId(null);
                                          handleOpenEdit(row, historyTarget);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-primary/10 transition-colors cursor-pointer"
                                      >
                                        <div className="h-7 w-7 rounded-lg bg-primary/12 flex items-center justify-center shrink-0">
                                          <WithiconsEditDuo className="h-3.5 w-3.5" />
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-semibold text-foreground">
                                            Edit Attendance Log
                                          </p>
                                          <p className="text-[10px] text-muted-foreground truncate">
                                            Modify status, timing &amp; remarks
                                          </p>
                                        </div>
                                      </button>

                                      {canDelete && (
                                        <div className="pt-1.5 mt-1 border-t border-border/70">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenActionRowId(null);
                                              setDeletingRecord({
                                                ...row,
                                                _type: historyTarget,
                                                label: `${name} (${dateDisplay})`,
                                              });
                                            }}
                                            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-destructive/12 transition-colors cursor-pointer"
                                          >
                                            <div className="h-7 w-7 rounded-lg bg-destructive/12 flex items-center justify-center shrink-0">
                                              <IcTwotoneDelete className="h-3.5 w-3.5" />
                                            </div>
                                            <div className="min-w-0">
                                              <p className="text-xs font-semibold text-destructive">
                                                Delete Entry
                                              </p>
                                              <p className="text-[10px] text-muted-foreground truncate">
                                                Remove attendance record
                                              </p>
                                            </div>
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </PopoverContent>
                                </Popover>
                              </TableCell>
                            )}
                            <TableCell className={cn(isTeacher && historyTarget === "STAFF" && "pl-5")}>
                              <Badge
                                variant="outline"
                                className="text-[11px] bg-chart-3/10 text-chart-3 border-chart-3/25 inline-flex items-center gap-1"
                              >
                                <UimCalender className="h-3 w-3" />
                                {dateDisplay}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-chart-5/20 text-primary border border-primary/25 font-bold text-[11px] flex items-center justify-center shrink-0">
                                  {getInitials(name, historyTarget === "STUDENT" ? "ST" : "FC")}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs text-foreground truncate">{name}</div>
                                  <div className="text-[11px] text-muted-foreground truncate">{email}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {subtext}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeTone(
                                  row.status
                                )}`}
                              >
                                {row.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground pr-5">
                              {historyTarget === "STAFF" && row.checkIn ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-chart-2/12 text-chart-2 font-semibold">
                                  <UimClock className="h-3 w-3" />
                                  {new Date(row.checkIn).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                  {row.checkOut &&
                                    ` – ${new Date(row.checkOut).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}`}
                                </span>
                              ) : (
                                row.remarks || "—"
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Backend Pagination Footer */}
              <div className="px-5 py-3.5 border-t border-border/70 bg-gradient-to-r from-muted/30 via-card to-primary/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>
                    Showing{" "}
                    <strong className="text-foreground font-semibold">
                      {startIdx}–{endIdx}
                    </strong>{" "}
                    of{" "}
                    <strong className="text-foreground font-semibold">
                      {historyPagination.total}
                    </strong>{" "}
                    logs
                  </span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px]">Rows:</span>
                    <ShadcnSelect
                      size="sm"
                      value={String(historyLimit)}
                      onValueChange={(val) => {
                        setHistoryLimit(Number(val));
                        setHistoryPage(1);
                      }}
                      className="w-[68px] text-xs font-medium bg-background border-border/80 rounded-lg"
                      options={[
                        { value: "10", label: "10" },
                        { value: "20", label: "20" },
                        { value: "50", label: "50" },
                      ]}
                    />
                  </div>

                  {isFetchingHistory && (
                    <span className="text-[11px] text-primary font-medium animate-pulse">
                      Syncing...
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 self-end sm:self-auto">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!historyPagination.hasPrevPage || isFetchingHistory}
                    onClick={() => {
                      const next = Math.max(1, historyPage - 1);
                      prepareHistoryTransition(next);
                      setHistoryPage(next);
                    }}
                    className="h-8 px-2.5 text-xs gap-1 rounded-lg bg-card border-border/80 cursor-pointer disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>

                  <div className="hidden xs:flex sm:flex items-center gap-1">
                    {visiblePages.map((item, i) =>
                      item === "ellipsis" ? (
                        <span
                          key={`el-${i}`}
                          className="px-1.5 text-xs text-muted-foreground select-none"
                        >
                          …
                        </span>
                      ) : (
                        <Button
                          key={item}
                          type="button"
                          size="sm"
                          variant={item === historyPagination.page ? "default" : "outline"}
                          disabled={isFetchingHistory}
                          onClick={() => {
                            prepareHistoryTransition(item);
                            setHistoryPage(item);
                          }}
                          className={`h-8 min-w-8 px-2 text-xs font-semibold rounded-lg cursor-pointer ${
                            item === historyPagination.page
                              ? "bg-primary text-primary-foreground border-primary shadow-2xs"
                              : "bg-card text-foreground border-border/80 hover:bg-primary/10 hover:text-primary"
                          }`}
                        >
                          {item}
                        </Button>
                      )
                    )}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!historyPagination.hasNextPage || isFetchingHistory}
                    onClick={() => {
                      const next = Math.min(safeTotalPages, historyPage + 1);
                      prepareHistoryTransition(next);
                      setHistoryPage(next);
                    }}
                    className="h-8 px-2.5 text-xs gap-1 rounded-lg bg-card border-border/80 cursor-pointer disabled:opacity-45"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        );
      })()}

      {/* TAB 4: MONTHLY ATTENDANCE ANALYTICS & ALERTS */}
      {activeTab === "ANALYTICS" && (() => {
        const analyticsData = analyticsResponse;
        const analyticsClasses: any[] = analyticsData?.classes || classes || [];
        const studentSummary = analyticsData?.summary?.student || {
          rate: 0,
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          excusedCount: 0,
          totalLogs: 0,
          trackedStudents: 0,
          atRiskCount: 0,
          compliantCount: 0,
        };
        const staffSummary = analyticsData?.summary?.staff || {
          rate: 0,
          presentCount: 0,
          absentCount: 0,
          lateCount: 0,
          excusedCount: 0,
          totalLogs: 0,
        };
        const watchlist: any[] = analyticsData?.watchlist || [];
        const emailConfig = analyticsData?.emailConfig || {
          provider: "Resend",
          configured: false,
          fromEmail: "onboarding@resend.dev",
          usingSandboxSender: true,
        };

        const currentMonthIso = todayStr.slice(0, 7);
        const [curY, curM] = currentMonthIso.split("-").map(Number);
        const prevMonthDate = new Date(Date.UTC(curY, curM - 2, 1));
        const prevMonthIso = `${prevMonthDate.getUTCFullYear()}-${String(
          prevMonthDate.getUTCMonth() + 1
        ).padStart(2, "0")}`;

        const handleNotifyStudent = async (item: any) => {
          if (!item?.studentId) return;
          setNotifyingStudentId(item.studentId);
          try {
            const res = await notifyAttendanceAlert({
              tenantId: activeTenantId,
              studentId: item.studentId,
              periodLabel: analyticsData?.periodLabel || "Last 30 Days",
              attendanceRate: item.attendanceRate,
              presentDays: item.presentCount,
              lateDays: item.lateCount,
              absentDays: item.absentCount,
              excusedDays: item.excusedCount,
              recordedDays: item.recordedDays,
              threshold: analyticsData?.threshold ?? 75,
            }).unwrap();

            if (res?.success) {
              setNotifiedStudents((prev) => ({
                ...prev,
                [item.studentId]: res?.data?.recipientEmail || item.studentEmail || "Sent",
              }));
            }
          } catch {
            // Error toast is handled automatically by rtkQueryToastMiddleware
          } finally {
            setNotifyingStudentId(null);
          }
        };

        const watchlistWithEmail = watchlist.filter((item: any) => Boolean(item?.studentEmail));

        const handleNotifyAllStudents = async () => {
          if (watchlistWithEmail.length === 0) {
            toast.error("No at-risk students with registered email addresses to notify.");
            return;
          }
          setIsSendingAllNotifications(true);
          try {
            const res = await notifyAttendanceAlert({
              tenantId: activeTenantId,
              periodLabel: analyticsData?.periodLabel || "Last 30 Days",
              threshold: analyticsData?.threshold ?? 75,
              students: watchlistWithEmail.map((item: any) => ({
                studentId: item.studentId,
                attendanceRate: item.attendanceRate,
                presentDays: item.presentCount,
                lateDays: item.lateCount,
                absentDays: item.absentCount,
                excusedDays: item.excusedCount,
                recordedDays: item.recordedDays,
              })),
            }).unwrap();

            if (res?.data?.sentMap) {
              setNotifiedStudents((prev) => ({
                ...prev,
                ...res.data.sentMap,
              }));
            }
          } catch {
            // Error toast is handled automatically by rtkQueryToastMiddleware
          } finally {
            setIsSendingAllNotifications(false);
          }
        };

        const studentRateColorClass =
          studentSummary.rate >= 75
            ? "text-chart-2"
            : studentSummary.rate >= 60
            ? "text-chart-4"
            : "text-destructive";

        const studentBarColorClass =
          studentSummary.rate >= 75
            ? "bg-chart-2"
            : studentSummary.rate >= 60
            ? "bg-chart-4"
            : "bg-destructive";

        return (
        <div className="space-y-6">
          {/* Dynamic Analytics Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Student Attendance Rate Summary */}
            <Card className="rounded-xl border border-border border-t-2 border-t-chart-2 bg-gradient-to-br from-chart-2/[0.05] to-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-foreground">Student Overall Rate</h4>
                  <p className="text-xs text-muted-foreground">
                    {analyticsClassId === "ALL"
                      ? "All classes aggregate standing"
                      : `${analyticsClasses.find((c: any) => c.id === analyticsClassId)?.name || "Selected class"} standing`}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className={`text-xs ${
                    studentSummary.rate >= 75
                      ? "bg-chart-2/12 text-chart-2 border-chart-2/30"
                      : studentSummary.rate >= 60
                      ? "bg-chart-4/12 text-chart-4 border-chart-4/30"
                      : "bg-destructive/12 text-destructive border-destructive/30"
                  }`}
                >
                  {isFetchingAnalytics ? "..." : `${studentSummary.rate}%`}
                </Badge>
              </div>

              <div className="space-y-2">
                <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${studentBarColorClass}`}
                    style={{ width: `${Math.min(100, Math.max(0, studentSummary.rate))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Target: 75% Minimum ({studentSummary.totalLogs} logs)</span>
                  <span className={`font-semibold ${studentRateColorClass}`}>
                    {studentSummary.totalLogs === 0
                      ? "No Logs"
                      : studentSummary.rate >= 75
                      ? "Compliant"
                      : "Needs Review"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                <div className="p-2 rounded-lg bg-chart-2/12">
                  <span className="text-[10px] text-muted-foreground block">Present</span>
                  <span className="font-bold text-xs text-chart-2">
                    {studentSummary.presentCount}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-destructive/12">
                  <span className="text-[10px] text-muted-foreground block">Absent</span>
                  <span className="font-bold text-xs text-destructive">
                    {studentSummary.absentCount}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-chart-4/12">
                  <span className="text-[10px] text-muted-foreground block">Late</span>
                  <span className="font-bold text-xs text-chart-4">
                    {studentSummary.lateCount}
                  </span>
                </div>
              </div>
            </Card>

            {/* Staff Attendance Summary (Admin: Institutional, Teacher: Personal Only) */}
            <Card className="rounded-xl border border-border border-t-2 border-t-primary bg-gradient-to-br from-primary/[0.05] to-card p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-foreground">
                    {isTeacher ? "My Attendance Summary" : "Faculty Punctuality"}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {isTeacher ? "Personal duty adherence" : "Period duty adherence"}
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="text-xs bg-primary/12 text-primary border-primary/30"
                >
                  {isFetchingAnalytics ? "..." : `${staffSummary.rate}%`}
                </Badge>
              </div>

              <div className="space-y-2">
                <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${Math.min(100, Math.max(0, staffSummary.rate))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Logged Shifts: {staffSummary.totalLogs}</span>
                  <span className="font-semibold text-primary">
                    {staffSummary.totalLogs === 0
                      ? "No Logs"
                      : staffSummary.rate >= 85
                      ? "Punctual"
                      : "Needs Review"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border text-center">
                <div className="p-2 rounded-lg bg-chart-2/12">
                  <span className="text-[10px] text-muted-foreground block">On Duty</span>
                  <span className="font-bold text-xs text-chart-2">
                    {staffSummary.presentCount}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-destructive/12">
                  <span className="text-[10px] text-muted-foreground block">Leave/Off</span>
                  <span className="font-bold text-xs text-destructive">
                    {staffSummary.absentCount}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-chart-4/12">
                  <span className="text-[10px] text-muted-foreground block">Delayed</span>
                  <span className="font-bold text-xs text-chart-4">
                    {staffSummary.lateCount}
                  </span>
                </div>
              </div>
            </Card>

            {/* Resend Email Automation Status */}
            <Card className="rounded-xl border border-border border-t-2 border-t-chart-5 bg-gradient-to-br from-chart-5/[0.05] to-card p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-chart-5" />
                  <h4 className="text-sm font-bold text-foreground">Resend Email Alerts</h4>
                </div>
                <Badge
                  variant="outline"
                  className={`text-[10px] ${
                    !emailConfig.configured
                      ? "bg-chart-4/12 text-chart-4 border-chart-4/30"
                      : emailConfig.usingSandboxSender
                      ? "bg-chart-3/12 text-chart-3 border-chart-3/30"
                      : "bg-chart-2/12 text-chart-2 border-chart-2/30"
                  }`}
                >
                  {!emailConfig.configured
                    ? "API Key Needed"
                    : emailConfig.usingSandboxSender
                    ? "Sandbox Sender"
                    : "Verified Domain"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {emailConfig.usingSandboxSender
                  ? "Using onboarding@resend.dev (sandbox). Set RESEND_FROM_EMAIL in .env using your verified Resend domain to send to all student Gmail addresses."
                  : "Verified domain active — Notify dispatches monthly attendance alerts directly to every student's Gmail address."}
              </p>
              <div className="space-y-2 pt-1 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-border gap-2">
                  <span className="text-muted-foreground shrink-0">Sender Address</span>
                  <span className="text-foreground font-medium truncate max-w-[190px]" title={emailConfig.fromEmail}>
                    {emailConfig.fromEmail}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-muted-foreground">Alert Trigger Threshold</span>
                  <span className="text-foreground font-semibold">&lt; 75% Attendance</span>
                </div>
              </div>
            </Card>
          </div>

          {/* Analytics Period & Class Filter Card */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <div className="px-5 py-3 bg-gradient-to-r from-primary/[0.07] via-muted/30 to-chart-5/[0.05] border-b border-border/60 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="h-2 w-2 rounded-full bg-primary ring-4 ring-primary/15 shrink-0" />
                <span className="font-semibold text-foreground">
                  Monthly Attendance Analytics &amp; Alerts
                </span>
                <span className="text-muted-foreground/70">&bull;</span>
                <span className="text-muted-foreground text-[11px] font-medium">
                  {analyticsData?.periodLabel || "Last 30 Days"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold py-0.5 px-2.5 rounded-full bg-card/90 text-foreground border-border/80 shadow-2xs"
                >
                  {studentSummary.trackedStudents} Student(s) Tracked
                </Badge>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-semibold py-0.5 px-2.5 rounded-full ${
                    watchlist.length > 0
                      ? "bg-destructive/10 text-destructive border-destructive/25"
                      : "bg-chart-2/12 text-chart-2 border-chart-2/25"
                  }`}
                >
                  {watchlist.length} At-Risk (&lt; 75%)
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isExportingCsv || watchlist.length === 0}
                  onClick={() => handleExportCsv("ANALYTICS_WATCHLIST")}
                  className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/15 shadow-2xs disabled:opacity-50"
                >
                  {isExportingCsv ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KubaiDuotoneDownload className="h-3.5 w-3.5" />
                  )}
                  Export CSV
                </Button>
              </div>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
              <div className="lg:col-span-3 flex flex-col gap-1.5 min-w-0">
                <Label className="h-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 leading-none">
                  <UimCalender className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Reporting Period</span>
                </Label>
                <div className="w-full">
                  <ShadcnSelect
                    value={analyticsPeriod}
                    onValueChange={setAnalyticsPeriod}
                    className="w-full data-[size=default]:h-10 h-10 rounded-xl bg-background/70 border-border/80 text-xs font-medium shadow-2xs hover:border-primary/40 transition-colors"
                    options={[
                      { value: "LAST_30_DAYS", label: "Last 30 Days (Last 1 Month)" },
                      { value: "CURRENT_MONTH", label: `Current Month (${formatMonthLabel(currentMonthIso)})` },
                      { value: "PREVIOUS_MONTH", label: `Previous Month (${formatMonthLabel(prevMonthIso)})` },
                    ]}
                  />
                </div>
              </div>

              <div className="lg:col-span-3 flex flex-col gap-1.5 min-w-0">
                <Label className="h-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 leading-none">
                  <GraduationCap className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Filter by Class</span>
                </Label>
                <div className="w-full">
                  <ShadcnSelect
                    value={analyticsClassId}
                    onValueChange={setAnalyticsClassId}
                    className="w-full data-[size=default]:h-10 h-10 rounded-xl bg-background/70 border-border/80 text-xs font-medium shadow-2xs hover:border-primary/40 transition-colors"
                    options={[
                      { value: "ALL", label: "All Classes (Institution Wide)" },
                      ...analyticsClasses.map((cls: any) => ({
                        value: cls.id,
                        label:
                          typeof cls.atRiskCount === "number" && cls.atRiskCount > 0
                            ? `${cls.name} (${cls.atRiskCount} at-risk)`
                            : cls.name,
                      })),
                    ]}
                  />
                </div>
              </div>

              <div className="lg:col-span-4 flex flex-col gap-1.5 min-w-0">
                <Label className="h-4 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 leading-none">
                  <Search className="h-3.5 w-3.5 text-primary shrink-0" />
                  <span>Search Watchlist</span>
                </Label>
                <div className="relative w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-primary/75 pointer-events-none" />
                  <Input
                    type="text"
                    placeholder="Student name, email, roll, admission ID..."
                    value={analyticsSearch}
                    onChange={(e) => setAnalyticsSearch(e.target.value)}
                    className={`h-10 rounded-xl text-xs pl-8.5 w-full bg-background/70 border-border/80 font-medium shadow-2xs hover:border-primary/40 focus-visible:border-primary/50 transition-colors ${
                      analyticsSearch ? "pr-8" : "pr-3"
                    }`}
                  />
                  {analyticsSearch && (
                    <button
                      type="button"
                      onClick={() => setAnalyticsSearch("")}
                      aria-label="Clear watchlist search"
                      title="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer transition-colors"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2 flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAnalyticsPeriod("LAST_30_DAYS");
                    setAnalyticsClassId("ALL");
                    setAnalyticsSearch("");
                    refetchAnalytics();
                  }}
                  className={`h-10 w-full rounded-xl px-4 text-xs font-semibold cursor-pointer shadow-2xs transition-all ${
                    analyticsPeriod !== "LAST_30_DAYS" || analyticsClassId !== "ALL" || analyticsSearch
                      ? "bg-primary/5 border-primary/30 text-primary hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30"
                      : "bg-background/70 border-border/80 text-foreground hover:bg-muted/60 hover:border-border"
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Reset Filter
                </Button>
              </div>
            </div>
          </Card>

          {/* At-Risk Absentee Watchlist */}
          <Card className="rounded-2xl border border-border/80 bg-card shadow-xs overflow-hidden">
            <CardHeader className="p-5 pb-4 border-b border-border/70 bg-gradient-to-r from-destructive/[0.06] via-card to-chart-4/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <Bell className="h-4 w-4 text-destructive" />
                  At-Risk Student Attendance Watchlist (&lt; 75% Standing)
                </CardTitle>
                <CardDescription className="text-xs text-muted-foreground">
                  Students below the 75% compliance threshold during{" "}
                  <strong className="text-foreground font-semibold">
                    {analyticsData?.periodLabel || "Last 30 Days"}
                  </strong>
                  .
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Badge
                  variant={watchlist.length > 0 ? "destructive" : "outline"}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold w-fit ${
                    watchlist.length === 0
                      ? "bg-chart-2/12 text-chart-2 border-chart-2/30"
                      : ""
                  }`}
                >
                  {watchlist.length > 0 ? `${watchlist.length} High Priority` : "All Compliant"}
                </Badge>
                {canActivityModify && watchlist.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSendingAllNotifications || watchlistWithEmail.length === 0}
                    onClick={handleNotifyAllStudents}
                    className="h-8 px-3.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSendingAllNotifications ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                        Sending All...
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5 mr-1.5" />
                        Send All Student Notify ({watchlistWithEmail.length})
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div ref={historyTableWrapRef} className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow className="border-b border-border hover:bg-transparent">
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 pl-5">
                        Student &amp; Email
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Class &amp; Roll
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Attendance %
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80">
                        Absences / Recorded
                      </TableHead>
                      <TableHead className="text-[11px] font-bold uppercase tracking-wider text-foreground/80 text-right pr-5">
                        Intervention
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isFetchingAnalytics && watchlist.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-xs text-muted-foreground">
                          Calculating monthly attendance standing...
                        </TableCell>
                      </TableRow>
                    ) : watchlist.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-xs text-muted-foreground">
                          No students found below 75% attendance for the selected period and class filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      watchlist.map((item: any, idx: number) => {
                        const isSending = notifyingStudentId === item.studentId;
                        const sentEmail = notifiedStudents[item.studentId];
                        const isCritical = item.attendanceRate < 60;
                        const rateColor = isCritical ? "text-destructive" : "text-chart-4";
                        const barColor = isCritical ? "bg-destructive" : "bg-chart-4";

                        return (
                          <TableRow
                            key={item.studentId}
                            className={`border-b border-border/50 transition-colors hover:bg-primary/[0.03] ${
                              idx % 2 === 1 ? "bg-muted/15" : "bg-card"
                            }`}
                          >
                            <TableCell className="pl-5">
                              <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-destructive/15 to-chart-4/20 text-destructive border border-destructive/20 font-bold text-[11px] flex items-center justify-center shrink-0">
                                  {getInitials(item.name, "ST")}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-xs text-foreground truncate">
                                    {item.name}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground flex items-center gap-1 truncate">
                                    <Mail className="h-3 w-3 text-primary/70 shrink-0" />
                                    <span className="truncate">
                                      {item.studentEmail || "No student email"}
                                    </span>
                                  </div>
                                  {item.guardianName && (
                                    <div className="text-[10px] text-muted-foreground/80 truncate">
                                      Guardian: {item.guardianName}
                                      {item.guardianPhone ? ` (${item.guardianPhone})` : ""}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                <Badge
                                  variant="outline"
                                  className="text-[10px] font-semibold px-2 py-0 bg-primary/8 text-primary border-primary/20"
                                >
                                  {item.className}
                                </Badge>
                                <span>{item.sectionName}</span>
                                <span>&bull;</span>
                                <span className="font-semibold text-foreground">
                                  Roll #{item.rollNumber}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className={`font-bold text-xs w-11 ${rateColor}`}>
                                  {item.attendanceRate}%
                                </span>
                                <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${barColor}`}
                                    style={{ width: `${Math.min(100, Math.max(0, item.attendanceRate))}%` }}
                                  />
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="text-xs font-semibold text-destructive">
                                {item.absentCount} Absent
                                {item.lateCount > 0 && (
                                  <span className="text-chart-4 font-medium ml-1.5">
                                    &bull; {item.lateCount} Late
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {item.presentCount} Present / {item.recordedDays} Recorded Days
                              </div>
                            </TableCell>
                            <TableCell className="text-right pr-5">
                              <div className="inline-flex items-center justify-end gap-2">
                                {sentEmail && (
                                  <Badge
                                    variant="outline"
                                    className="text-[10px] font-semibold bg-chart-2/12 text-chart-2 border-chart-2/25"
                                  >
                                    <CheckCircle2 className="h-3 w-3 mr-1" />
                                    Sent
                                  </Badge>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isSending || !item.studentEmail}
                                  onClick={() => handleNotifyStudent(item)}
                                  title={
                                    !item.studentEmail
                                      ? "Student has no registered email"
                                      : `Send attendance warning email to ${item.studentEmail}`
                                  }
                                  className={`h-8 px-3 text-[11px] font-semibold rounded-lg cursor-pointer transition-colors ${
                                    isCritical
                                      ? "border-destructive/30 text-destructive bg-destructive/5 hover:bg-destructive/15"
                                      : "border-primary/30 text-primary bg-primary/5 hover:bg-primary/15"
                                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                                >
                                  {isSending ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                      Sending...
                                    </>
                                  ) : (
                                    <>
                                      <Send className="h-3.5 w-3.5 mr-1.5" />
                                      {sentEmail ? "Resend" : "Notify"}
                                    </>
                                  )}
                                </Button>
                              </div>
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
        </div>
        );
      })()}

      {/* Admin Edit Attendance Dialog */}
      <FormDialog
        open={!!editingRecord}
        onOpenChange={(open) => !open && setEditingRecord(null)}
        title={`Edit ${editingRecord?._type === "STAFF" ? "Faculty" : "Student"} Attendance`}
        description="Modify attendance status, clock timestamps, or administrative remarks. Changes sync to the audit log."
        icon={WithiconsEditDuo}
        badgeText="Admin Override"
        maxWidth="lg"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingRecord(null)}
              className="h-9 rounded-xl px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="edit-attendance-form"
              disabled={isUpdating}
              className="h-9 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90 shadow-xs"
            >
              {isUpdating ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        }
      >
        <form id="edit-attendance-form" onSubmit={handleSaveEdit} className="space-y-4">
          {/* Person & Date Context Card */}
          {editingRecord && (() => {
            const personName =
              editingRecord._type === "STAFF"
                ? editingRecord.staff?.user?.name || "Faculty Member"
                : editingRecord.student?.user?.name || "Student";
            const personMeta =
              editingRecord._type === "STAFF"
                ? `${editingRecord.staff?.department?.name || "Academics"} • ${editingRecord.staff?.employeeId || "Staff"}`
                : `Roll #${editingRecord.student?.rollNumber || "-"} • ${editingRecord.student?.admissionNumber || "Student"}`;
            const recDate = editingRecord.date
              ? new Date(editingRecord.date).toLocaleDateString("en-GB", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : selectedDate;

            return (
              <div className="p-3.5 rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/[0.05] via-card to-chart-5/[0.04] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-primary/12 text-primary border border-primary/25 font-bold text-xs flex items-center justify-center shrink-0">
                    {getInitials(personName, editingRecord._type === "STAFF" ? "FC" : "ST")}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground truncate">{personName}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{personMeta}</p>
                  </div>
                </div>
                <Badge
                  variant="outline"
                  className="text-[11px] font-semibold bg-card text-primary border-primary/25 inline-flex items-center gap-1.5 shrink-0"
                >
                  <UimCalender className="h-3.5 w-3.5" />
                  {recDate}
                </Badge>
              </div>
            );
          })()}

          {/* Interactive Attendance Status Pills */}
          <div className="rounded-2xl border border-border/80 bg-muted/20 p-3.5 space-y-2.5">
            <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              Attendance Status *
            </Label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { value: "PRESENT", label: "Present", dot: "bg-chart-2", active: "border-chart-2 bg-chart-2/12 text-chart-2 ring-1 ring-chart-2/25" },
                { value: "ABSENT", label: "Absent", dot: "bg-destructive", active: "border-destructive bg-destructive/12 text-destructive ring-1 ring-destructive/25" },
                { value: "LATE", label: "Late", dot: "bg-chart-4", active: "border-chart-4 bg-chart-4/12 text-chart-4 ring-1 ring-chart-4/25" },
                { value: "HALF_DAY", label: "Half Day", dot: "bg-chart-5", active: "border-chart-5 bg-chart-5/12 text-chart-5 ring-1 ring-chart-5/25" },
                { value: "EXCUSED", label: "Excused", dot: "bg-chart-3", active: "border-chart-3 bg-chart-3/12 text-chart-3 ring-1 ring-chart-3/25" },
              ].map((opt) => {
                const isSelected = editStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setEditStatus(opt.value as AttendanceStatus)}
                    className={`px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      isSelected
                        ? opt.active
                        : "border-border/80 bg-card text-muted-foreground hover:text-foreground hover:border-border"
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full shrink-0 ${opt.dot}`} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {editingRecord?._type === "STAFF" && (
            <div className="rounded-2xl border border-primary/15 bg-primary/[0.025] p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-primary">
                <UimClock className="h-3.5 w-3.5" />
                <span>Shift Clock Timestamps</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">Check-in Time</Label>
                  <Input
                    type="time"
                    value={editCheckIn}
                    onChange={(e) => setEditCheckIn(e.target.value)}
                    className="h-10 rounded-xl text-xs bg-card border-border/80"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground/85">Check-out Time</Label>
                  <Input
                    type="time"
                    value={editCheckOut}
                    onChange={(e) => setEditCheckOut(e.target.value)}
                    className="h-10 rounded-xl text-xs bg-card border-border/80"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Remarks / Admin Note
            </Label>
            <Textarea
              rows={2}
              placeholder="e.g. Approved medical certificate submitted, or biometric sync correction."
              value={editRemarks}
              onChange={(e) => setEditRemarks(e.target.value)}
              className="rounded-xl text-xs bg-card border-border/80 resize-none"
            />
          </div>
        </form>
      </FormDialog>

      {/* Configure Institutional Weekend Days, Month-Wise, Week-Wise & Specific Dates Modal */}
      <FormDialog
        open={showWeekendModal}
        onOpenChange={(open) => {
          setShowWeekendModal(open);
        }}
        title="Configure Institutional Weekends & Off-Dates"
        description="Set default weekly off-days, override weekends for a specific month or specific week, or block individual dates. Weekend dates cannot be selected and are excluded from working weekday counts."
        icon={UimCalender}
        badgeText="Attendance Schedule"
        maxWidth="2xl"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 w-full">
            <span className="text-[11px] text-muted-foreground text-center sm:text-left">
              {countWeekdaysInMonth(
                selectedMonth,
                draftWeekends,
                todayStr,
                draftWeekendDates,
                draftWeekendMonths,
                draftWeekendWeeks
              ).totalMonthWeekdays}{" "}
              working days in {formatMonthLabel(selectedMonth)} &bull;{" "}
              {Object.keys(draftWeekendMonths).length} month rule(s) &bull;{" "}
              {Object.keys(draftWeekendWeeks).length} week rule(s) &bull;{" "}
              {draftWeekendDates.length} date(s)
            </span>
            <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowWeekendModal(false)}
                className="flex-1 sm:flex-none h-9 rounded-xl px-4 text-xs cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="configure-weekend-form"
                disabled={isSubmitting}
                className="flex-1 sm:flex-none h-9 rounded-xl px-5 text-xs font-semibold cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {isSubmitting ? "Saving..." : "Save Weekend Schedule"}
              </Button>
            </div>
          </div>
        }
      >
        <form id="configure-weekend-form" onSubmit={handleSaveWeekendDays} className="space-y-4">
          {/* 4-Scope Segmented Switcher */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-muted/60 border border-border/70">
            {[
              { id: "WEEKLY", label: "Weekly Default" },
              { id: "MONTH", label: `Month-Wise (${Object.keys(draftWeekendMonths).length})` },
              { id: "WEEK", label: `Week-Wise (${Object.keys(draftWeekendWeeks).length})` },
              { id: "DATE", label: `Specific Dates (${draftWeekendDates.length})` },
            ].map((tab) => {
              const active = weekendConfigTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setWeekendConfigTab(tab.id as any);
                  }}
                  className={`px-3 py-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-card text-primary shadow-2xs border border-primary/25"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: WEEKLY RECURRING DEFAULT */}
          {weekendConfigTab === "WEEKLY" && (
            <div className="rounded-2xl border border-primary/15 bg-gradient-to-br from-primary/[0.03] via-card to-chart-5/[0.02] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                    Default Weekly Off-Days
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Applies to all months &amp; weeks unless overridden by a Month-Wise or Week-Wise rule.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDraftWeekends([5, 6]);
                    }}
                    className="h-7 px-2.5 rounded-lg text-[11px] cursor-pointer"
                  >
                    Fri &amp; Sat (BD)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDraftWeekends([0, 6]);
                    }}
                    className="h-7 px-2.5 rounded-lg text-[11px] cursor-pointer"
                  >
                    Sat &amp; Sun (Intl)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDraftWeekends([5]);
                    }}
                    className="h-7 px-2.5 rounded-lg text-[11px] cursor-pointer"
                  >
                    Friday Only
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {WEEKDAY_OPTIONS.map((item) => {
                  const isWeekend = draftWeekends.includes(item.day);
                  return (
                    <button
                      key={item.day}
                      type="button"
                      onClick={() => toggleDraftWeekendDay(item.day)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5 ${
                        isWeekend
                          ? "border-destructive/40 bg-destructive/[0.06] ring-1 ring-destructive/20"
                          : "border-chart-2/30 bg-chart-2/[0.05] hover:border-chart-2/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-foreground">{item.label}</span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isWeekend ? "bg-destructive" : "bg-chart-2"
                          }`}
                        />
                      </div>
                      <Badge
                        variant="outline"
                        className={`text-[9px] font-semibold px-1.5 py-0 ${
                          isWeekend
                            ? "bg-destructive/12 text-destructive border-destructive/25"
                            : "bg-chart-2/12 text-chart-2 border-chart-2/25"
                        }`}
                      >
                        {isWeekend ? "Weekend (Off)" : "Weekday"}
                      </Badge>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: MONTH-WISE WEEKEND OVERRIDE */}
          {weekendConfigTab === "MONTH" && (
            <div className="rounded-2xl border border-chart-5/20 bg-chart-5/[0.03] p-3.5 sm:p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-chart-5">
                    Month-Wise Weekend Override
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Set custom weekly off-days for a specific month (e.g. Friday Only during Ramadan/Exam month).
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5 space-y-1.5">
                  <Label className="text-[11px] font-semibold">Select Month</Label>
                  <ShadcnSelect
                    value={targetMonthKey.slice(5, 7)}
                    onValueChange={(m) => {
                      const nextKey = `${targetMonthKey.slice(0, 4)}-${m}`;
                      setTargetMonthKey(nextKey);
                      setTargetMonthDays(
                        draftWeekendMonths[nextKey]
                          ? [...draftWeekendMonths[nextKey]]
                          : [...draftWeekends]
                      );
                    }}
                    className="w-full h-9 bg-card"
                    options={[
                      { value: "01", label: "January" },
                      { value: "02", label: "February" },
                      { value: "03", label: "March" },
                      { value: "04", label: "April" },
                      { value: "05", label: "May" },
                      { value: "06", label: "June" },
                      { value: "07", label: "July" },
                      { value: "08", label: "August" },
                      { value: "09", label: "September" },
                      { value: "10", label: "October" },
                      { value: "11", label: "November" },
                      { value: "12", label: "December" },
                    ]}
                  />
                </div>
                <div className="sm:col-span-3 space-y-1.5">
                  <Label className="text-[11px] font-semibold">Year</Label>
                  <ShadcnSelect
                    value={targetMonthKey.slice(0, 4)}
                    onValueChange={(y) => {
                      const nextKey = `${y}-${targetMonthKey.slice(5, 7)}`;
                      setTargetMonthKey(nextKey);
                      setTargetMonthDays(
                        draftWeekendMonths[nextKey]
                          ? [...draftWeekendMonths[nextKey]]
                          : [...draftWeekends]
                      );
                    }}
                    className="w-full h-9 bg-card"
                    options={[
                      { value: "2025", label: "2025" },
                      { value: "2026", label: "2026" },
                      { value: "2027", label: "2027" },
                      { value: "2028", label: "2028" },
                    ]}
                  />
                </div>
                <div className="sm:col-span-4">
                  <Button
                    type="button"
                    onClick={handleApplyMonthRule}
                    className="w-full h-9 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Apply to {formatMonthLabel(targetMonthKey)}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {WEEKDAY_OPTIONS.map((item) => {
                  const isOff = targetMonthDays.includes(item.day);
                  return (
                    <button
                      key={item.day}
                      type="button"
                      onClick={() => toggleDayInList(item.day, setTargetMonthDays)}
                      className={`p-2 rounded-xl border text-center transition-colors cursor-pointer space-y-1 ${
                        isOff
                          ? "border-destructive/40 bg-destructive/10 text-destructive"
                          : "border-chart-2/30 bg-card text-foreground hover:border-chart-2/60"
                      }`}
                    >
                      <span className="block text-xs font-bold">{item.short}</span>
                      <span className="block text-[9px] font-semibold">
                        {isOff ? "Off" : "Work"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-1 border-t border-border/60">
                <span className="text-[11px] font-semibold text-muted-foreground block">
                  Configured Month-Wise Rules ({Object.keys(draftWeekendMonths).length})
                </span>
                {Object.keys(draftWeekendMonths).length === 0 ? (
                  <p className="text-[11px] text-muted-foreground italic">
                    No month-wise overrides configured. All months use the Weekly Default.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(draftWeekendMonths)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([mKey, days]) => (
                        <div
                          key={mKey}
                          className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-xl border border-chart-5/30 bg-card text-xs"
                        >
                          <span className="font-bold text-foreground">{formatMonthLabel(mKey)}:</span>
                          <span className="text-chart-5 font-semibold">
                            {formatWeekendDayList(days)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveMonthRule(mKey)}
                            aria-label={`Remove ${mKey}`}
                            className="h-5 w-5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: WEEK-WISE WEEKEND OVERRIDE */}
          {weekendConfigTab === "WEEK" && (
            <div className="rounded-2xl border border-chart-3/25 bg-chart-3/[0.03] p-3.5 sm:p-4 space-y-3.5">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-chart-3">
                  Week-Wise Weekend Override
                </h4>
                <p className="text-[11px] text-muted-foreground">
                  Pick any date inside a week to configure custom weekend days for that exact Sunday–Saturday week.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-7 space-y-1.5">
                  <Label className="text-[11px] font-semibold">
                    Pick Any Date in Target Week ({formatWeekRangeLabel(targetWeekAnchorDate)})
                  </Label>
                  <DatePicker
                    value={targetWeekAnchorDate}
                    onChange={(val) => {
                      if (!val) return;
                      setTargetWeekAnchorDate(val);
                      const wkKey = getWeekStartIso(val);
                      const monthKey = val.slice(0, 7);
                      setTargetWeekDays(
                        draftWeekendWeeks[wkKey]
                          ? [...draftWeekendWeeks[wkKey]]
                          : draftWeekendMonths[monthKey]
                          ? [...draftWeekendMonths[monthKey]]
                          : [...draftWeekends]
                      );
                    }}
                    className="bg-card"
                  />
                </div>
                <div className="sm:col-span-5">
                  <Button
                    type="button"
                    onClick={handleApplyWeekRule}
                    className="w-full h-9 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Apply to This Week
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {WEEKDAY_OPTIONS.map((item) => {
                  const isOff = targetWeekDays.includes(item.day);
                  return (
                    <button
                      key={item.day}
                      type="button"
                      onClick={() => toggleDayInList(item.day, setTargetWeekDays)}
                      className={`p-2 rounded-xl border text-center transition-colors cursor-pointer space-y-1 ${
                        isOff
                          ? "border-destructive/40 bg-destructive/10 text-destructive"
                          : "border-chart-2/30 bg-card text-foreground hover:border-chart-2/60"
                      }`}
                    >
                      <span className="block text-xs font-bold">{item.short}</span>
                      <span className="block text-[9px] font-semibold">
                        {isOff ? "Off" : "Work"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-1 border-t border-border/60">
                <span className="text-[11px] font-semibold text-muted-foreground block">
                  Configured Week-Wise Rules ({Object.keys(draftWeekendWeeks).length})
                </span>
                {Object.keys(draftWeekendWeeks).length === 0 ? (
                  <p className="text-[11px] text-muted-foreground italic">
                    No week-wise overrides configured yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(draftWeekendWeeks)
                      .sort(([a], [b]) => a.localeCompare(b))
                      .map(([wkStart, days]) => (
                        <div
                          key={wkStart}
                          className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-xl border border-chart-3/30 bg-card text-xs"
                        >
                          <span className="font-bold text-foreground">
                            {formatWeekRangeLabel(wkStart)}:
                          </span>
                          <span className="text-chart-3 font-semibold">
                            {formatWeekendDayList(days)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveWeekRule(wkStart)}
                            aria-label={`Remove week ${wkStart}`}
                            className="h-5 w-5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: SPECIFIC DATE WEEKENDS / CUSTOM OFF-DATES */}
          {weekendConfigTab === "DATE" && (
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.03] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    Specific Date Weekends / Custom Off-Dates
                  </h4>
                  <p className="text-[11px] text-muted-foreground">
                    Pick any specific calendar date (e.g. national holiday or campus off-day) to mark it as weekend.
                  </p>
                </div>
                <Badge
                  variant="outline"
                  className="text-[10px] font-semibold bg-card text-amber-700 dark:text-amber-300 border-amber-500/30"
                >
                  {draftWeekendDates.length} date(s)
                </Badge>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex-1">
                  <DatePicker
                    value={newWeekendDateInput}
                    onChange={setNewWeekendDateInput}
                    isDateDisabled={(iso) =>
                      isWeekendIsoDate(
                        iso,
                        draftWeekends,
                        draftWeekendDates,
                        draftWeekendMonths,
                        draftWeekendWeeks
                      )
                    }
                    placeholder="Pick specific date to mark as weekend"
                    className="bg-card"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAddSpecificWeekendDate}
                  disabled={!newWeekendDateInput}
                  className="h-9 px-3.5 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Date
                </Button>
              </div>

              {draftWeekendDates.length === 0 ? (
                <p className="text-[11px] text-muted-foreground italic">
                  No specific weekend dates added yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {draftWeekendDates.map((iso) => (
                    <div
                      key={iso}
                      className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-xl border border-destructive/25 bg-card text-xs font-medium text-foreground shadow-2xs"
                    >
                      <UimCalender className="h-3.5 w-3.5 text-destructive shrink-0" />
                      <span>{formatSpecificDateLabel(iso)}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveSpecificWeekendDate(iso)}
                        aria-label={`Remove ${iso}`}
                        className="h-5 w-5 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      </FormDialog>

      {/* Admin Delete Attendance Confirmation Dialog */}
      <FormDialog
        open={!!deletingRecord}
        onOpenChange={(open) => !open && setDeletingRecord(null)}
        title="Delete Attendance Entry"
        description="Are you sure you want to permanently remove this attendance record?"
        icon={IcTwotoneDelete}
        badgeText="Destructive Action"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            This will remove the entry for{" "}
            <span className="font-semibold text-foreground">{deletingRecord?.label}</span> from the
            institutional database. Roll counts and monthly percentages will recalculate
            automatically.
          </p>

          <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingRecord(null)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeleting}
              onClick={handleDeleteRecord}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              {isDeleting ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
