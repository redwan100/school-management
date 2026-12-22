import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import { getEmailConfigStatus } from "@/lib/email";
import {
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

function resolveAnalyticsRange(
  rawPeriod: string,
  todayIso: string
): {
  periodKey: string;
  periodLabel: string;
  startIso: string;
  endIso: string;
} {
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

  // Default: rolling last 30 days (last 1 month up to today)
  const startIso = shiftIsoDays(todayIso, -29);
  return {
    periodKey: "LAST_30_DAYS",
    periodLabel: `Last 30 Days (${startIso} to ${todayIso})`,
    startIso,
    endIso: todayIso,
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawTenantId = searchParams.get("tenantId") || request.headers.get("x-tenant-id");
    const periodParam = searchParams.get("period") || "LAST_30_DAYS";
    const gradeLevelIdParam = (searchParams.get("gradeLevelId") || "").trim();
    const gradeLevelId = gradeLevelIdParam && gradeLevelIdParam !== "ALL" ? gradeLevelIdParam : "";
    const thresholdRaw = Number(searchParams.get("threshold") || "75");
    const threshold =
      Number.isFinite(thresholdRaw) && thresholdRaw > 0 && thresholdRaw <= 100
        ? thresholdRaw
        : 75;
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const tenantId = (await resolveTenantId(rawTenantId)) || "";
    if (!tenantId) {
      return NextResponse.json(
        { success: false, message: "Tenant context is required." },
        { status: 400 }
      );
    }

    const scope = await getCallerStudentScope(request, tenantId);
    const todayIso = getLocalTodayIso();
    const range = resolveAnalyticsRange(periodParam, todayIso);

    const startDate = new Date(`${range.startIso}T00:00:00.000Z`);
    const endDate = new Date(`${range.endIso}T23:59:59.999Z`);

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        email: true,
        weekendDays: true,
        weekendDates: true,
        weekendMonths: true,
        weekendWeeks: true,
      },
    });

    const weekendDays = normalizeWeekendDays(tenant?.weekendDays);
    const weekendDates = normalizeWeekendDates(tenant?.weekendDates);
    const weekendMonths = normalizeWeekendMonths(tenant?.weekendMonths);
    const weekendWeeks = normalizeWeekendWeeks(tenant?.weekendWeeks);

    const studentWhere: any = {
      tenantId,
      date: { gte: startDate, lte: endDate },
    };
    if (scope.isScoped) {
      studentWhere.studentId = { in: scope.studentIds };
    }

    const callerRole = (request.headers.get("x-user-role") || "").trim().toUpperCase();
    const staffWhere: any = {
      tenantId,
      date: { gte: startDate, lte: endDate },
    };
    if (callerRole === "TEACHER") {
      const userId = (request.headers.get("x-user-id") || "").trim();
      const userEmail = (request.headers.get("x-user-email") || "").trim().toLowerCase();
      const orConds: Array<Record<string, unknown>> = [];
      if (userId) orConds.push({ userId });
      if (userEmail) orConds.push({ user: { email: userEmail } });
      const selfStaff = orConds.length
        ? await prisma.staffProfile.findFirst({
            where: { tenantId, OR: orConds },
            select: { id: true },
          })
        : null;
      staffWhere.staffId = selfStaff ? selfStaff.id : "__NONE__";
    }

    const [gradeLevels, rawStudentLogs, rawStaffLogs] = await Promise.all([
      prisma.gradeLevel.findMany({
        where: { tenantId },
        orderBy: { orderIndex: "asc" },
        select: { id: true, name: true, orderIndex: true },
      }),
      prisma.studentAttendance.findMany({
        where: studentWhere,
        include: {
          student: {
            include: {
              user: { select: { name: true, email: true } },
              gradeLevel: { select: { id: true, name: true, orderIndex: true } },
              section: { select: { id: true, name: true } },
              parent: {
                select: {
                  guardianName: true,
                  guardianPhone: true,
                  guardianRelation: true,
                  fatherName: true,
                  fatherPhone: true,
                  motherName: true,
                  motherPhone: true,
                },
              },
            },
          },
          section: { select: { id: true, name: true } },
        },
        orderBy: [{ date: "desc" }],
      }),
      scope.isScoped
        ? Promise.resolve([])
        : prisma.staffAttendance.findMany({
            where: staffWhere,
            select: { id: true, status: true, date: true },
          }),
    ]);

    // Filter out any logs falling on configured weekends
    const validStudentLogs = rawStudentLogs.filter((log) => {
      const iso = getIsoDateFromDbDate(log.date);
      return !isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks);
    });

    const validStaffLogs = rawStaffLogs.filter((log) => {
      const iso = getIsoDateFromDbDate(log.date);
      return !isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks);
    });

    // Aggregate per-student stats across the period (first over all logs to compute per-class summary too)
    type StudentAgg = {
      studentId: string;
      name: string;
      studentEmail: string;
      admissionNumber: string;
      rollNumber: string;
      gradeLevelId: string;
      className: string;
      sectionId: string;
      sectionName: string;
      guardianName: string | null;
      guardianPhone: string | null;
      guardianRelation: string | null;
      presentCount: number;
      lateCount: number;
      absentCount: number;
      excusedCount: number;
      recordedDays: number;
      attendanceRate: number;
    };

    const byStudent = new Map<string, StudentAgg>();
    const classLogStats = new Map<
      string,
      { present: number; late: number; absent: number; excused: number; total: number }
    >();

    for (const log of validStudentLogs) {
      const st = log.student;
      if (!st) continue;
      const gId = st.gradeLevelId;

      if (!classLogStats.has(gId)) {
        classLogStats.set(gId, { present: 0, late: 0, absent: 0, excused: 0, total: 0 });
      }
      const clsStat = classLogStats.get(gId)!;
      clsStat.total += 1;

      if (!byStudent.has(st.id)) {
        const p = st.parent;
        const resolvedGuardianName =
          p?.guardianName || p?.fatherName || p?.motherName || null;
        const resolvedGuardianPhone =
          p?.guardianPhone || p?.fatherPhone || p?.motherPhone || null;

        byStudent.set(st.id, {
          studentId: st.id,
          name: st.user?.name || "Student",
          studentEmail: st.user?.email || "",
          admissionNumber: st.admissionNumber,
          rollNumber: st.rollNumber,
          gradeLevelId: st.gradeLevelId,
          className: st.gradeLevel?.name || "Class",
          sectionId: st.sectionId,
          sectionName: st.section?.name || log.section?.name || "Section",
          guardianName: resolvedGuardianName,
          guardianPhone: resolvedGuardianPhone,
          guardianRelation: p?.guardianRelation || null,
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

      if (log.status === "PRESENT") {
        agg.presentCount += 1;
        clsStat.present += 1;
      } else if (log.status === "LATE" || log.status === "HALF_DAY") {
        agg.lateCount += 1;
        clsStat.late += 1;
      } else if (log.status === "ABSENT") {
        agg.absentCount += 1;
        clsStat.absent += 1;
      } else if (log.status === "EXCUSED") {
        agg.excusedCount += 1;
        clsStat.excused += 1;
      }
    }

    const classAtRiskCount = new Map<string, number>();
    for (const agg of byStudent.values()) {
      const attended = agg.presentCount + agg.lateCount;
      agg.attendanceRate =
        agg.recordedDays > 0 ? Math.round((attended / agg.recordedDays) * 1000) / 10 : 100;
      if (agg.attendanceRate < threshold) {
        classAtRiskCount.set(agg.gradeLevelId, (classAtRiskCount.get(agg.gradeLevelId) || 0) + 1);
      }
    }

    const classSummaries = gradeLevels.map((g) => {
      const stat = classLogStats.get(g.id) || {
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
        total: 0,
      };
      const attended = stat.present + stat.late;
      const rate = stat.total > 0 ? Math.round((attended / stat.total) * 100) : 100;
      return {
        id: g.id,
        name: g.name,
        orderIndex: g.orderIndex,
        studentRate: rate,
        totalLogs: stat.total,
        atRiskCount: classAtRiskCount.get(g.id) || 0,
      };
    });

    // Apply class-wise filter for summary.student and watchlist
    const filteredStudents = Array.from(byStudent.values()).filter(
      (st) => !gradeLevelId || st.gradeLevelId === gradeLevelId
    );

    let studentPresentCount = 0;
    let studentLateCount = 0;
    let studentAbsentCount = 0;
    let studentExcusedCount = 0;
    let studentTotalLogs = 0;

    for (const st of filteredStudents) {
      studentPresentCount += st.presentCount;
      studentLateCount += st.lateCount;
      studentAbsentCount += st.absentCount;
      studentExcusedCount += st.excusedCount;
      studentTotalLogs += st.recordedDays;
    }

    const studentAttendedLogs = studentPresentCount + studentLateCount;
    const studentOverallRate =
      studentTotalLogs > 0 ? Math.round((studentAttendedLogs / studentTotalLogs) * 100) : 0;

    const allAtRiskInScope = filteredStudents.filter((st) => st.attendanceRate < threshold);
    const compliantCount = filteredStudents.length - allAtRiskInScope.length;

    const watchlist = allAtRiskInScope
      .filter((st) => {
        if (!search) return true;
        return (
          st.name.toLowerCase().includes(search) ||
          st.studentEmail.toLowerCase().includes(search) ||
          st.rollNumber.toLowerCase().includes(search) ||
          st.admissionNumber.toLowerCase().includes(search) ||
          st.className.toLowerCase().includes(search) ||
          (st.guardianName || "").toLowerCase().includes(search)
        );
      })
      .sort((a, b) => {
        if (a.attendanceRate !== b.attendanceRate) return a.attendanceRate - b.attendanceRate;
        if (a.absentCount !== b.absentCount) return b.absentCount - a.absentCount;
        return a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true });
      });

    // Aggregate staff punctuality for the same period
    let staffPresentCount = 0;
    let staffAbsentCount = 0;
    let staffLateCount = 0;
    let staffExcusedCount = 0;

    for (const log of validStaffLogs) {
      if (log.status === "PRESENT") staffPresentCount += 1;
      else if (log.status === "ABSENT") staffAbsentCount += 1;
      else if (log.status === "LATE" || log.status === "HALF_DAY") staffLateCount += 1;
      else if (log.status === "EXCUSED") staffExcusedCount += 1;
    }
    const staffTotalLogs = validStaffLogs.length;
    const staffRate =
      staffTotalLogs > 0
        ? Math.round(((staffPresentCount + staffLateCount) / staffTotalLogs) * 100)
        : 0;

    return NextResponse.json({
      success: true,
      period: range.periodKey,
      periodLabel: range.periodLabel,
      startDate: range.startIso,
      endDate: range.endIso,
      threshold,
      gradeLevelId: gradeLevelId || "ALL",
      classes: classSummaries,
      summary: {
        student: {
          rate: studentOverallRate,
          presentCount: studentPresentCount,
          absentCount: studentAbsentCount,
          lateCount: studentLateCount,
          excusedCount: studentExcusedCount,
          totalLogs: studentTotalLogs,
          trackedStudents: filteredStudents.length,
          atRiskCount: allAtRiskInScope.length,
          compliantCount,
        },
        staff: {
          rate: staffRate,
          presentCount: staffPresentCount,
          absentCount: staffAbsentCount,
          lateCount: staffLateCount,
          excusedCount: staffExcusedCount,
          totalLogs: staffTotalLogs,
        },
      },
      watchlist,
      emailConfig: getEmailConfigStatus(tenant?.name),
    });
  } catch (error: any) {
    console.error("Attendance Analytics GET Error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Failed to load attendance analytics." },
      { status: 500 }
    );
  }
}
