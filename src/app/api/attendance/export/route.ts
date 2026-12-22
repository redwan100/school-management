import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { buildCsvDocument } from "@/lib/csv";
import {
  countWeekdaysInMonth,
  formatMonthLabel,
  getIsoDateFromDbDate,
  getLocalTodayIso,
  isWeekendIsoDate,
  normalizeWeekendDates,
  normalizeWeekendDays,
  normalizeWeekendMonths,
  normalizeWeekendWeeks,
} from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

function shiftIsoDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getPreviousMonthIso(todayIso: string): string {
  const [y, m] = todayIso.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;
}

function resolveAnalyticsRange(rawPeriod: string, todayIso: string) {
  const period = (rawPeriod || "LAST_30_DAYS").trim().toUpperCase();

  if (period === "CURRENT_MONTH") {
    const monthIso = todayIso.slice(0, 7);
    return {
      periodKey: "CURRENT_MONTH",
      periodLabel: formatMonthLabel(monthIso),
      startIso: `${monthIso}-01`,
      endIso: todayIso,
    };
  }

  if (period === "PREVIOUS_MONTH") {
    const prevMonth = getPreviousMonthIso(todayIso);
    const [py, pm] = prevMonth.split("-").map(Number);
    const lastDay = new Date(Date.UTC(py, pm, 0)).toISOString().slice(0, 10);
    return {
      periodKey: "PREVIOUS_MONTH",
      periodLabel: formatMonthLabel(prevMonth),
      startIso: `${prevMonth}-01`,
      endIso: lastDay,
    };
  }

  if (/^\d{4}-\d{2}$/.test(rawPeriod.trim())) {
    const monthIso = rawPeriod.trim();
    const [my, mm] = monthIso.split("-").map(Number);
    const lastDay = new Date(Date.UTC(my, mm, 0)).toISOString().slice(0, 10);
    return {
      periodKey: monthIso,
      periodLabel: formatMonthLabel(monthIso),
      startIso: `${monthIso}-01`,
      endIso: lastDay > todayIso ? todayIso : lastDay,
    };
  }

  const startIso = shiftIsoDays(todayIso, -29);
  return {
    periodKey: "LAST_30_DAYS",
    periodLabel: `Last 30 Days (${startIso} to ${todayIso})`,
    startIso,
    endIso: todayIso,
  };
}

function formatTimeCell(dt?: Date | null): string {
  if (!dt) return "";
  return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const mode = (searchParams.get("mode") || "STUDENT_SHEET").trim().toUpperCase();
    const sectionId = (searchParams.get("sectionId") || "").trim();
    const dateStr = (searchParams.get("date") || "").trim();
    const monthParam =
      (searchParams.get("month") || "").trim() ||
      (dateStr && /^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : getLocalTodayIso().slice(0, 7));
    const search = (searchParams.get("search") || "").trim();
    const periodParam = searchParams.get("period") || "LAST_30_DAYS";
    const gradeLevelIdParam = (searchParams.get("gradeLevelId") || "").trim();
    const gradeLevelId = gradeLevelIdParam && gradeLevelIdParam !== "ALL" ? gradeLevelIdParam : "";
    const thresholdRaw = Number(searchParams.get("threshold") || "75");
    const threshold =
      Number.isFinite(thresholdRaw) && thresholdRaw > 0 && thresholdRaw <= 100 ? thresholdRaw : 75;

    const tenantId = await resolveTenantId(tenantParam);
    const actor = await resolveAuditActor(request);
    const scope = await getCallerStudentScope(request, tenantId);
    const todayIso = getLocalTodayIso();

    const tenant = tenantId
      ? await prisma.tenant.findUnique({
          where: { id: tenantId },
          select: {
            id: true,
            weekendDays: true,
            weekendDates: true,
            weekendMonths: true,
            weekendWeeks: true,
          },
        })
      : null;

    const weekendDays = normalizeWeekendDays(tenant?.weekendDays);
    const weekendDates = normalizeWeekendDates(tenant?.weekendDates);
    const weekendMonths = normalizeWeekendMonths(tenant?.weekendMonths);
    const weekendWeeks = normalizeWeekendWeeks(tenant?.weekendWeeks);

    // 1. STAFF DAILY SHEET OR STAFF HISTORY
    if (mode === "STAFF_SHEET" || mode === "HISTORY_STAFF") {
      if (scope.isScoped || actor.actorRole === "STUDENT" || actor.actorRole === "PARENT") {
        return NextResponse.json(
          { success: false, message: "Forbidden: Only staff or administrators can export faculty attendance." },
          { status: 403 }
        );
      }

      let teacherStaffId: string | null = null;
      if (actor.actorRole === "TEACHER") {
        const userId = (request.headers.get("x-user-id") || "").trim();
        const userEmail = (request.headers.get("x-user-email") || "").trim().toLowerCase();
        const orConds: Array<Record<string, unknown>> = [];
        if (userId) orConds.push({ userId });
        if (userEmail) orConds.push({ user: { email: userEmail } });
        const selfStaff = orConds.length
          ? await prisma.staffProfile.findFirst({
              where: {
                ...(tenantId ? { tenantId } : {}),
                OR: orConds,
              },
              select: { id: true },
            })
          : null;
        if (!selfStaff) {
          return NextResponse.json(
            { success: false, message: "Forbidden: Teacher profile not found." },
            { status: 403 }
          );
        }
        teacherStaffId = selfStaff.id;
      }

      if (mode === "STAFF_SHEET") {
        const targetDate = dateStr || todayIso;
        const staffWhere: Record<string, unknown> = {};
        if (tenantId) staffWhere.tenantId = tenantId;
        if (teacherStaffId) staffWhere.id = teacherStaffId;
        if (search) {
          staffWhere.OR = [
            { employeeId: { contains: search, mode: "insensitive" } },
            { designation: { contains: search, mode: "insensitive" } },
            { user: { name: { contains: search, mode: "insensitive" } } },
            { user: { email: { contains: search, mode: "insensitive" } } },
            { department: { name: { contains: search, mode: "insensitive" } } },
          ];
        }

        const [staffMembers, dayLogs] = await Promise.all([
          prisma.staffProfile.findMany({
            where: staffWhere,
            include: {
              user: { select: { name: true, email: true } },
              department: { select: { name: true } },
            },
            orderBy: { employeeId: "asc" },
          }),
          prisma.staffAttendance.findMany({
            where: {
              ...(tenantId ? { tenantId } : {}),
              date: new Date(targetDate),
            },
          }),
        ]);

        const logByStaff = new Map(dayLogs.map((l) => [l.staffId, l]));
        const headers = [
          "Date",
          "Employee ID",
          "Faculty Name",
          "Email",
          "Department",
          "Designation",
          "Status",
          "Check-in",
          "Check-out",
          "Remarks",
        ];

        const rows = staffMembers.map((m) => {
          const log = logByStaff.get(m.id);
          return [
            targetDate,
            m.employeeId,
            m.user?.name || "Faculty",
            m.user?.email || "",
            m.department?.name || "Academics",
            m.designation || "Faculty Member",
            log?.status || "NOT_RECORDED",
            log?.checkIn ? formatTimeCell(log.checkIn) : "",
            log?.checkOut ? formatTimeCell(log.checkOut) : "",
            log?.remarks || "",
          ];
        });

        await createAuditLog({
          tenantId: tenantId || actor.tenantId,
          actorId: actor.actorId,
          actorName: actor.actorName,
          actorRole: actor.actorRole,
          action: "EXPORT",
          module: "ATTENDANCE",
          entityType: "StaffAttendance",
          severity: "INFO",
          summary: `Exported ${rows.length} daily faculty attendance row(s) for ${targetDate}`,
          newValues: { mode, date: targetDate, exportedCount: rows.length },
          request,
        });

        const csv = buildCsvDocument(headers, rows);
        return new NextResponse(csv, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="faculty-attendance-${targetDate}.csv"`,
            "Cache-Control": "no-store",
          },
        });
      }

      // HISTORY_STAFF
      const staffLogWhere: Record<string, unknown> = {};
      if (tenantId) staffLogWhere.tenantId = tenantId;
      if (teacherStaffId) staffLogWhere.staffId = teacherStaffId;
      if (dateStr) staffLogWhere.date = new Date(dateStr);
      if (search) {
        staffLogWhere.OR = [
          { staff: { employeeId: { contains: search, mode: "insensitive" } } },
          { staff: { user: { name: { contains: search, mode: "insensitive" } } } },
          { staff: { user: { email: { contains: search, mode: "insensitive" } } } },
          { staff: { department: { name: { contains: search, mode: "insensitive" } } } },
        ];
      }

      const logs = await prisma.staffAttendance.findMany({
        where: staffLogWhere,
        include: {
          staff: {
            include: {
              user: { select: { name: true, email: true } },
              department: { select: { name: true } },
            },
          },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 5000,
      });

      const headers = [
        "Date",
        "Employee ID",
        "Faculty Name",
        "Email",
        "Department",
        "Designation",
        "Status",
        "Check-in",
        "Check-out",
        "Remarks",
      ];

      const rows = logs.map((row) => [
        getIsoDateFromDbDate(row.date),
        row.staff?.employeeId || "",
        row.staff?.user?.name || "Faculty",
        row.staff?.user?.email || "",
        row.staff?.department?.name || "Academics",
        row.staff?.designation || "",
        row.status,
        formatTimeCell(row.checkIn),
        formatTimeCell(row.checkOut),
        row.remarks || "",
      ]);

      await createAuditLog({
        tenantId: tenantId || actor.tenantId,
        actorId: actor.actorId,
        actorName: actor.actorName,
        actorRole: actor.actorRole,
        action: "EXPORT",
        module: "ATTENDANCE",
        entityType: "StaffAttendance",
        severity: "INFO",
        summary: `Exported ${rows.length} faculty attendance history log(s) to CSV`,
        newValues: { mode, date: dateStr || "ALL", search: search || null, exportedCount: rows.length },
        request,
      });

      const csv = buildCsvDocument(headers, rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="faculty-attendance-logs-${todayIso}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // 2. ANALYTICS WATCHLIST EXPORT
    if (mode === "ANALYTICS_WATCHLIST") {
      if (scope.isScoped || actor.actorRole === "STUDENT" || actor.actorRole === "PARENT") {
        return NextResponse.json(
          { success: false, message: "Forbidden: Only staff or administrators can export attendance analytics." },
          { status: 403 }
        );
      }

      const range = resolveAnalyticsRange(periodParam, todayIso);
      const startDate = new Date(`${range.startIso}T00:00:00.000Z`);
      const endDate = new Date(`${range.endIso}T23:59:59.999Z`);

      const rawStudentLogs = await prisma.studentAttendance.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          date: { gte: startDate, lte: endDate },
        },
        include: {
          student: {
            include: {
              user: { select: { name: true, email: true } },
              gradeLevel: { select: { id: true, name: true } },
              section: { select: { name: true } },
              parent: {
                select: {
                  guardianName: true,
                  guardianPhone: true,
                  fatherName: true,
                  fatherPhone: true,
                  motherName: true,
                  motherPhone: true,
                },
              },
            },
          },
          section: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }],
      });

      const validStudentLogs = rawStudentLogs.filter((log) => {
        const iso = getIsoDateFromDbDate(log.date);
        return !isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks);
      });

      const byStudent = new Map<
        string,
        {
          name: string;
          email: string;
          admissionNumber: string;
          rollNumber: string;
          gradeLevelId: string;
          className: string;
          sectionName: string;
          guardianName: string;
          guardianPhone: string;
          presentCount: number;
          lateCount: number;
          absentCount: number;
          excusedCount: number;
          recordedDays: number;
          attendanceRate: number;
        }
      >();

      for (const log of validStudentLogs) {
        const st = log.student;
        if (!st) continue;
        if (!byStudent.has(st.id)) {
          const p = st.parent;
          byStudent.set(st.id, {
            name: st.user?.name || "Student",
            email: st.user?.email || "",
            admissionNumber: st.admissionNumber,
            rollNumber: st.rollNumber,
            gradeLevelId: st.gradeLevelId,
            className: st.gradeLevel?.name || "Class",
            sectionName: st.section?.name || log.section?.name || "Section",
            guardianName: p?.guardianName || p?.fatherName || p?.motherName || "",
            guardianPhone: p?.guardianPhone || p?.fatherPhone || p?.motherPhone || "",
            presentCount: 0,
            lateCount: 0,
            absentCount: 0,
            excusedCount: 0,
            recordedDays: 0,
            attendanceRate: 100,
          });
        }
        const agg = byStudent.get(st.id)!;
        agg.recordedDays += 1;
        if (log.status === "PRESENT") agg.presentCount += 1;
        else if (log.status === "LATE" || log.status === "HALF_DAY") agg.lateCount += 1;
        else if (log.status === "ABSENT") agg.absentCount += 1;
        else if (log.status === "EXCUSED") agg.excusedCount += 1;
      }

      const searchLower = search.toLowerCase();
      const watchlist = Array.from(byStudent.values())
        .map((agg) => {
          const attended = agg.presentCount + agg.lateCount;
          const rate = agg.recordedDays > 0 ? Math.round((attended / agg.recordedDays) * 1000) / 10 : 100;
          return { ...agg, attendanceRate: rate };
        })
        .filter((st) => (!gradeLevelId || st.gradeLevelId === gradeLevelId) && st.attendanceRate < threshold)
        .filter((st) => {
          if (!searchLower) return true;
          return (
            st.name.toLowerCase().includes(searchLower) ||
            st.email.toLowerCase().includes(searchLower) ||
            st.rollNumber.toLowerCase().includes(searchLower) ||
            st.admissionNumber.toLowerCase().includes(searchLower) ||
            st.className.toLowerCase().includes(searchLower) ||
            st.guardianName.toLowerCase().includes(searchLower)
          );
        })
        .sort((a, b) => a.attendanceRate - b.attendanceRate || b.absentCount - a.absentCount);

      const headers = [
        "Period",
        "Student Name",
        "Student Email",
        "Class",
        "Section",
        "Roll Number",
        "Admission ID",
        "Guardian Name",
        "Guardian Phone",
        "Attendance %",
        "Present Days",
        "Late Days",
        "Absent Days",
        "Excused Days",
        "Recorded Days",
      ];

      const rows = watchlist.map((item) => [
        range.periodLabel,
        item.name,
        item.email,
        item.className,
        item.sectionName,
        item.rollNumber,
        item.admissionNumber,
        item.guardianName,
        item.guardianPhone,
        `${item.attendanceRate}%`,
        item.presentCount,
        item.lateCount,
        item.absentCount,
        item.excusedCount,
        item.recordedDays,
      ]);

      await createAuditLog({
        tenantId: tenantId || actor.tenantId,
        actorId: actor.actorId,
        actorName: actor.actorName,
        actorRole: actor.actorRole,
        action: "EXPORT",
        module: "ATTENDANCE",
        entityType: "StudentAttendance",
        severity: "INFO",
        summary: `Exported ${rows.length} at-risk student attendance alert(s) (${range.periodLabel})`,
        newValues: { mode, period: range.periodKey, gradeLevelId: gradeLevelId || "ALL", exportedCount: rows.length },
        request,
      });

      const csv = buildCsvDocument(headers, rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="attendance-at-risk-watchlist-${todayIso}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // 3. HISTORY_STUDENT OR STUDENT PERSONAL RECORD (scoped)
    if (mode === "HISTORY_STUDENT" || scope.isScoped) {
      const logWhere: Record<string, unknown> = {};
      if (tenantId) logWhere.tenantId = tenantId;
      if (dateStr && !scope.isScoped) logWhere.date = new Date(dateStr);
      if (scope.isScoped) {
        logWhere.studentId = { in: scope.studentIds };
      }
      if (search && !scope.isScoped) {
        logWhere.OR = [
          { student: { rollNumber: { contains: search, mode: "insensitive" } } },
          { student: { admissionNumber: { contains: search, mode: "insensitive" } } },
          { student: { user: { name: { contains: search, mode: "insensitive" } } } },
          { student: { user: { email: { contains: search, mode: "insensitive" } } } },
          { section: { name: { contains: search, mode: "insensitive" } } },
        ];
      }

      const logs = await prisma.studentAttendance.findMany({
        where: logWhere,
        include: {
          student: {
            include: {
              user: { select: { name: true, email: true } },
              gradeLevel: { select: { name: true } },
              section: { select: { name: true } },
            },
          },
          section: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 5000,
      });

      const headers = [
        "Date",
        "Roll Number",
        "Student Name",
        "Email",
        "Admission No",
        "Class",
        "Section",
        "Status",
        "Remarks",
      ];

      const rows = logs.map((row) => [
        getIsoDateFromDbDate(row.date),
        row.student?.rollNumber || "",
        row.student?.user?.name || "Student",
        row.student?.user?.email || "",
        row.student?.admissionNumber || "",
        row.student?.gradeLevel?.name || "",
        row.section?.name || row.student?.section?.name || "",
        row.status,
        row.remarks || "",
      ]);

      await createAuditLog({
        tenantId: tenantId || actor.tenantId,
        actorId: actor.actorId,
        actorName: actor.actorName,
        actorRole: actor.actorRole,
        action: "EXPORT",
        module: "ATTENDANCE",
        entityType: "StudentAttendance",
        severity: "INFO",
        summary: `Exported ${rows.length} student attendance log(s) to CSV`,
        newValues: { mode, date: dateStr || "ALL", search: search || null, exportedCount: rows.length },
        request,
      });

      const csv = buildCsvDocument(headers, rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="student-attendance-logs-${todayIso}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // 4. DAILY STUDENT ROLL CALL SHEET (STUDENT_SHEET)
    const targetDate = dateStr || todayIso;
    const studentWhere: Record<string, unknown> = {};
    if (tenantId) studentWhere.tenantId = tenantId;
    if (sectionId) studentWhere.sectionId = sectionId;

    const mMatch = /^(\d{4})-(\d{2})$/.exec(monthParam);
    const mYear = mMatch ? Number(mMatch[1]) : new Date().getFullYear();
    const mIndex = mMatch ? Number(mMatch[2]) - 1 : new Date().getMonth();
    const monthStart = new Date(Date.UTC(mYear, mIndex, 1));
    const monthEnd = new Date(Date.UTC(mYear, mIndex + 1, 0));

    const [sectionStudents, dayLogs, rawMonthlyLogs] = await Promise.all([
      prisma.studentProfile.findMany({
        where: studentWhere,
        include: {
          user: { select: { name: true, email: true } },
          gradeLevel: { select: { name: true } },
          section: { select: { name: true } },
        },
        orderBy: [{ rollNumber: "asc" }, { createdAt: "asc" }],
      }),
      prisma.studentAttendance.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          ...(sectionId ? { sectionId } : {}),
          date: new Date(targetDate),
        },
      }),
      prisma.studentAttendance.findMany({
        where: {
          ...(tenantId ? { tenantId } : {}),
          ...(sectionId ? { sectionId } : {}),
          date: { gte: monthStart, lte: monthEnd },
        },
        select: { studentId: true, status: true, date: true },
      }),
    ]);

    const { elapsedWeekdays } = countWeekdaysInMonth(
      `${mYear}-${String(mIndex + 1).padStart(2, "0")}`,
      weekendDays,
      todayIso,
      weekendDates,
      weekendMonths,
      weekendWeeks
    );

    const attendedByStudent = new Map<string, number>();
    for (const log of rawMonthlyLogs) {
      const iso = getIsoDateFromDbDate(log.date);
      if (isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks)) continue;
      if (log.status === "PRESENT" || log.status === "LATE" || log.status === "HALF_DAY") {
        attendedByStudent.set(log.studentId, (attendedByStudent.get(log.studentId) || 0) + 1);
      }
    }

    const dayLogMap = new Map(dayLogs.map((l) => [l.studentId, l]));

    const headers = [
      "Date",
      "Roll Number",
      "Student Name",
      "Email",
      "Admission No",
      "Class",
      "Section",
      "Daily Status",
      "Month Attended Days",
      "Elapsed Weekdays",
      "Monthly Attendance %",
      "Remarks",
    ];

    const rows = sectionStudents.map((st) => {
      const log = dayLogMap.get(st.id);
      const attended = attendedByStudent.get(st.id) || 0;
      const rate = elapsedWeekdays > 0 ? Math.min(100, Math.round((attended / elapsedWeekdays) * 100)) : 0;
      return [
        targetDate,
        st.rollNumber,
        st.user?.name || "Student",
        st.user?.email || "",
        st.admissionNumber,
        st.gradeLevel?.name || "",
        st.section?.name || "",
        log?.status || "NOT_RECORDED",
        attended,
        elapsedWeekdays,
        `${rate}%`,
        log?.remarks || "",
      ];
    });

    await createAuditLog({
      tenantId: tenantId || actor.tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "EXPORT",
      module: "ATTENDANCE",
      entityType: "StudentAttendance",
      severity: "INFO",
      summary: `Exported ${rows.length} student roll call row(s) for ${targetDate}`,
      newValues: { mode, sectionId: sectionId || "ALL", date: targetDate, exportedCount: rows.length },
      request,
    });

    const csv = buildCsvDocument(headers, rows);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="student-roll-call-${targetDate}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/attendance/export error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to export attendance records", error: String(error) },
      { status: 500 }
    );
  }
}
