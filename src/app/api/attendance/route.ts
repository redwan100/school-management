import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import {
  WeekendMonthsMap,
  WeekendWeeksMap,
  countWeekdaysInMonth,
  formatWeekendSummary,
  getDayOfWeekFromIsoDate,
  getEffectiveWeekendDaysForDate,
  getIsoDateFromDbDate,
  getLocalTodayIso,
  getWeekdayName,
  isWeekendIsoDate,
  normalizeWeekendDates,
  normalizeWeekendDays,
  normalizeWeekendMonths,
  normalizeWeekendWeeks,
} from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

async function resolveCallerStaff(
  request: Request,
  tenantId?: string | null
): Promise<{ role: string; staffProfile: { id: string; employeeId: string; userId: string } | null }> {
  const role = (request.headers.get("x-user-role") || "").trim().toUpperCase();
  const userId = (request.headers.get("x-user-id") || "").trim();
  const userEmail = (request.headers.get("x-user-email") || "").trim().toLowerCase();

  if (!userId && !userEmail) {
    return { role, staffProfile: null };
  }

  const orConditions: Array<Record<string, unknown>> = [];
  if (userId) orConditions.push({ userId });
  if (userEmail) orConditions.push({ user: { email: userEmail } });

  const staffProfile = await prisma.staffProfile.findFirst({
    where: {
      ...(tenantId ? { tenantId } : {}),
      OR: orConditions,
    },
    select: { id: true, employeeId: true, userId: true },
  });

  return { role, staffProfile };
}

async function getTenantWeekendConfig(tenantId?: string | null): Promise<{
  weekendDays: number[];
  weekendDates: string[];
  weekendMonths: WeekendMonthsMap;
  weekendWeeks: WeekendWeeksMap;
}> {
  if (!tenantId) {
    return { weekendDays: [5, 6], weekendDates: [], weekendMonths: {}, weekendWeeks: {} };
  }
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { weekendDays: true, weekendDates: true, weekendMonths: true, weekendWeeks: true },
  });
  return {
    weekendDays: normalizeWeekendDays(tenant?.weekendDays),
    weekendDates: normalizeWeekendDates(tenant?.weekendDates),
    weekendMonths: normalizeWeekendMonths(tenant?.weekendMonths),
    weekendWeeks: normalizeWeekendWeeks(tenant?.weekendWeeks),
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const target = searchParams.get("target") || "STUDENT"; // "STUDENT" or "STAFF"
    const sectionId = searchParams.get("sectionId");
    const studentId = searchParams.get("studentId");
    const staffId = searchParams.get("staffId");
    const dateStr = searchParams.get("date");
    const search = (searchParams.get("search") || "").trim();
    const hasPageParam = searchParams.has("page") || searchParams.has("limit");
    const requestedPage = Math.max(1, Number(searchParams.get("page")) || 1);
    const requestedLimit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 10));
    const monthParam =
      searchParams.get("month") ||
      (dateStr && /^\d{4}-\d{2}/.test(dateStr)
        ? dateStr.slice(0, 7)
        : getLocalTodayIso().slice(0, 7));

    const tenantId = await resolveTenantId(tenantParam);
    const [scope, weekendConfig, callerInfo] = await Promise.all([
      getCallerStudentScope(request, tenantId),
      getTenantWeekendConfig(tenantId),
      resolveCallerStaff(request, tenantId),
    ]);
    const { weekendDays, weekendDates, weekendMonths, weekendWeeks } = weekendConfig;

    // 1. Staff / Teacher Attendance Query
    if (target === "STAFF" || staffId) {
      if (scope.isScoped || callerInfo.role === "STUDENT" || callerInfo.role === "PARENT") {
        return NextResponse.json({
          success: true,
          target: "STAFF",
          data: [],
          weekendDays,
          weekendDates,
          weekendMonths,
          weekendWeeks,
        });
      }
      const staffWhere: any = {};
      if (tenantId) staffWhere.tenantId = tenantId;

      if (callerInfo.role === "TEACHER") {
        if (!callerInfo.staffProfile) {
          return NextResponse.json({
            success: true,
            target: "STAFF",
            data: [],
            pagination: hasPageParam
              ? {
                  page: 1,
                  limit: requestedLimit,
                  total: 0,
                  totalPages: 1,
                  hasPrevPage: false,
                  hasNextPage: false,
                }
              : undefined,
            weekendDays,
            weekendDates,
            weekendMonths,
            weekendWeeks,
          });
        }
        if (staffId && staffId !== callerInfo.staffProfile.id) {
          return NextResponse.json(
            {
              success: false,
              message: "Forbidden: Teachers can only view their own attendance records.",
            },
            { status: 403 }
          );
        }
        staffWhere.staffId = callerInfo.staffProfile.id;
      } else if (staffId) {
        staffWhere.staffId = staffId;
      }
      if (dateStr) staffWhere.date = new Date(dateStr);
      if (search) {
        staffWhere.OR = [
          { staff: { employeeId: { contains: search, mode: "insensitive" } } },
          { staff: { user: { name: { contains: search, mode: "insensitive" } } } },
          { staff: { user: { email: { contains: search, mode: "insensitive" } } } },
          { staff: { department: { name: { contains: search, mode: "insensitive" } } } },
        ];
      }

      const staffTotal = hasPageParam ? await prisma.staffAttendance.count({ where: staffWhere }) : 0;
      const staffTotalPages = hasPageParam ? Math.max(1, Math.ceil(staffTotal / requestedLimit)) : 1;
      const safeStaffPage = hasPageParam ? Math.min(requestedPage, staffTotalPages) : 1;

      const staffAttendances = await prisma.staffAttendance.findMany({
        where: staffWhere,
        include: {
          staff: {
            include: {
              user: { select: { id: true, name: true, email: true, phone: true } },
              department: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: hasPageParam ? (safeStaffPage - 1) * requestedLimit : undefined,
        take: hasPageParam ? requestedLimit : 100,
      });

      return NextResponse.json({
        success: true,
        target: "STAFF",
        data: staffAttendances,
        pagination: hasPageParam
          ? {
              page: safeStaffPage,
              limit: requestedLimit,
              total: staffTotal,
              totalPages: staffTotalPages,
              hasPrevPage: safeStaffPage > 1,
              hasNextPage: safeStaffPage < staffTotalPages,
            }
          : undefined,
        weekendDays,
        weekendDates,
        weekendMonths,
        weekendWeeks,
      });
    }

    // 2. Student Attendance Query
    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (sectionId) where.sectionId = sectionId;
    if (studentId) where.studentId = studentId;
    if (dateStr) where.date = new Date(dateStr);
    if (scope.isScoped) {
      where.studentId = { in: scope.studentIds };
    }
    if (search) {
      where.OR = [
        { student: { rollNumber: { contains: search, mode: "insensitive" } } },
        { student: { admissionNumber: { contains: search, mode: "insensitive" } } },
        { student: { user: { name: { contains: search, mode: "insensitive" } } } },
        { student: { user: { email: { contains: search, mode: "insensitive" } } } },
        { section: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    // Monthly range for weekday-based student present calculation
    const mMatch = /^(\d{4})-(\d{2})$/.exec(monthParam);
    const mYear = mMatch ? Number(mMatch[1]) : new Date().getFullYear();
    const mIndex = mMatch ? Number(mMatch[2]) - 1 : new Date().getMonth();
    const monthStart = new Date(Date.UTC(mYear, mIndex, 1));
    const monthEnd = new Date(Date.UTC(mYear, mIndex + 1, 0));

    const monthlyWhere: any = {
      date: { gte: monthStart, lte: monthEnd },
    };
    if (tenantId) monthlyWhere.tenantId = tenantId;
    if (sectionId) monthlyWhere.sectionId = sectionId;
    if (studentId) monthlyWhere.studentId = studentId;
    if (scope.isScoped) {
      monthlyWhere.studentId = { in: scope.studentIds };
    }

    const totalCount = hasPageParam ? await prisma.studentAttendance.count({ where }) : 0;
    const totalPages = hasPageParam ? Math.max(1, Math.ceil(totalCount / requestedLimit)) : 1;
    const safePage = hasPageParam ? Math.min(requestedPage, totalPages) : 1;

    const [attendances, rawMonthlyLogs] = await Promise.all([
      prisma.studentAttendance.findMany({
        where,
        include: {
          student: {
            include: {
              user: { select: { name: true, email: true } },
              gradeLevel: { select: { name: true } },
            },
          },
          section: true,
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: hasPageParam ? (safePage - 1) * requestedLimit : undefined,
        take: hasPageParam ? requestedLimit : 200,
      }),
      prisma.studentAttendance.findMany({
        where: monthlyWhere,
        select: { studentId: true, status: true, date: true },
      }),
    ]);

    const todayIso = getLocalTodayIso();
    const { totalMonthWeekdays, elapsedWeekdays } = countWeekdaysInMonth(
      `${mYear}-${String(mIndex + 1).padStart(2, "0")}`,
      weekendDays,
      todayIso,
      weekendDates,
      weekendMonths,
      weekendWeeks
    );

    const byStudent: Record<
      string,
      {
        presentDays: number;
        lateDays: number;
        absentDays: number;
        excusedDays: number;
        halfDayDays: number;
        attendedDays: number;
        recordedWeekdays: number;
        elapsedWeekdays: number;
        totalMonthWeekdays: number;
        rate: number;
      }
    > = {};

    for (const log of rawMonthlyLogs) {
      const iso = getIsoDateFromDbDate(log.date);
      if (isWeekendIsoDate(iso, weekendDays, weekendDates, weekendMonths, weekendWeeks)) continue;

      if (!byStudent[log.studentId]) {
        byStudent[log.studentId] = {
          presentDays: 0,
          lateDays: 0,
          absentDays: 0,
          excusedDays: 0,
          halfDayDays: 0,
          attendedDays: 0,
          recordedWeekdays: 0,
          elapsedWeekdays,
          totalMonthWeekdays,
          rate: 0,
        };
      }
      const rec = byStudent[log.studentId];
      rec.recordedWeekdays += 1;
      if (log.status === "PRESENT") {
        rec.presentDays += 1;
        rec.attendedDays += 1;
      } else if (log.status === "LATE") {
        rec.lateDays += 1;
        rec.attendedDays += 1;
      } else if (log.status === "HALF_DAY") {
        rec.halfDayDays += 1;
        rec.attendedDays += 1;
      } else if (log.status === "ABSENT") {
        rec.absentDays += 1;
      } else if (log.status === "EXCUSED") {
        rec.excusedDays += 1;
      }
    }

    for (const stId of Object.keys(byStudent)) {
      const rec = byStudent[stId];
      const denom = elapsedWeekdays > 0 ? elapsedWeekdays : rec.recordedWeekdays;
      rec.rate = denom > 0 ? Math.min(100, Math.round((rec.attendedDays / denom) * 100)) : 0;
    }

    return NextResponse.json({
      success: true,
      target: "STUDENT",
      data: attendances,
      pagination: hasPageParam
        ? {
            page: safePage,
            limit: requestedLimit,
            total: totalCount,
            totalPages,
            hasPrevPage: safePage > 1,
            hasNextPage: safePage < totalPages,
          }
        : undefined,
      weekendDays,
      weekendDates,
      weekendMonths,
      weekendWeeks,
      weekdayStats: {
        month: `${mYear}-${String(mIndex + 1).padStart(2, "0")}`,
        weekendDays,
        weekendDates,
        weekendMonths,
        weekendWeeks,
        totalMonthWeekdays,
        elapsedWeekdays,
        byStudent,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch attendance logs", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, date, sectionId, tenantId: rawTenantId, records, staffId, checkIn, checkOut, status, remarks } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 0. Configure Tenant Weekend Days (Teacher / School Admin / Super Admin ONLY)
    if (type === "SET_WEEKEND") {
      const callerRole = String(
        request.headers.get("x-user-role") || body.role || ""
      )
        .trim()
        .toUpperCase();
      if (!["TEACHER", "SCHOOL_ADMIN", "SUPER_ADMIN"].includes(callerRole)) {
        return NextResponse.json(
          {
            success: false,
            message: "Only Teacher, School Admin, or Super Admin can configure weekend days.",
          },
          { status: 403 }
        );
      }

      const currentCfg = await getTenantWeekendConfig(tenantId);

      let nextWeekendDays = currentCfg.weekendDays;
      if (body.weekendDays !== undefined) {
        if (!Array.isArray(body.weekendDays)) {
          return NextResponse.json(
            { success: false, message: "weekendDays array (0-6) is required." },
            { status: 400 }
          );
        }

        const rawUnique = Array.from(
          new Set(
            body.weekendDays
              .map((v: unknown) => Number(v))
              .filter((n: number) => Number.isInteger(n) && n >= 0 && n <= 6)
          )
        );
        if (rawUnique.length >= 7) {
          return NextResponse.json(
            {
              success: false,
              message: "At least 1 active weekday is required. You cannot mark all 7 days as weekends.",
            },
            { status: 400 }
          );
        }
        nextWeekendDays = normalizeWeekendDays(rawUnique, []);
      }

      let nextWeekendDates = currentCfg.weekendDates;
      if (body.weekendDates !== undefined) {
        if (!Array.isArray(body.weekendDates)) {
          return NextResponse.json(
            { success: false, message: "weekendDates must be an array of YYYY-MM-DD dates." },
            { status: 400 }
          );
        }
        nextWeekendDates = normalizeWeekendDates(body.weekendDates);
      }

      let nextWeekendMonths = currentCfg.weekendMonths;
      if (body.weekendMonths !== undefined) {
        if (typeof body.weekendMonths !== "object" || Array.isArray(body.weekendMonths) || body.weekendMonths === null) {
          return NextResponse.json(
            { success: false, message: "weekendMonths must be a map of YYYY-MM -> weekday numbers." },
            { status: 400 }
          );
        }
        for (const [, val] of Object.entries(body.weekendMonths)) {
          if (Array.isArray(val) && new Set(val.map(Number).filter((n) => n >= 0 && n <= 6)).size >= 7) {
            return NextResponse.json(
              { success: false, message: "Every month must retain at least 1 active weekday." },
              { status: 400 }
            );
          }
        }
        nextWeekendMonths = normalizeWeekendMonths(body.weekendMonths);
      }

      let nextWeekendWeeks = currentCfg.weekendWeeks;
      if (body.weekendWeeks !== undefined) {
        if (typeof body.weekendWeeks !== "object" || Array.isArray(body.weekendWeeks) || body.weekendWeeks === null) {
          return NextResponse.json(
            { success: false, message: "weekendWeeks must be a map of weekStart YYYY-MM-DD -> weekday numbers." },
            { status: 400 }
          );
        }
        for (const [, val] of Object.entries(body.weekendWeeks)) {
          if (Array.isArray(val) && new Set(val.map(Number).filter((n) => n >= 0 && n <= 6)).size >= 7) {
            return NextResponse.json(
              { success: false, message: "Every week must retain at least 1 active weekday." },
              { status: 400 }
            );
          }
        }
        nextWeekendWeeks = normalizeWeekendWeeks(body.weekendWeeks);
      }

      await prisma.tenant.update({
        where: { id: tenantId },
        data: {
          weekendDays: nextWeekendDays,
          weekendDates: nextWeekendDates,
          weekendMonths: nextWeekendMonths,
          weekendWeeks: nextWeekendWeeks,
        },
      });

      return NextResponse.json({
        success: true,
        weekendDays: nextWeekendDays,
        weekendDates: nextWeekendDates,
        weekendMonths: nextWeekendMonths,
        weekendWeeks: nextWeekendWeeks,
        message: `Weekend updated (${formatWeekendSummary(nextWeekendDays, nextWeekendDates, nextWeekendMonths, nextWeekendWeeks)}). Attendance counts active weekdays only.`,
      });
    }

    const { weekendDays, weekendDates, weekendMonths, weekendWeeks } = await getTenantWeekendConfig(tenantId);
    const targetDateIso = date ? String(date).slice(0, 10) : getLocalTodayIso();

    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDateIso)) {
        return NextResponse.json(
          { success: false, message: "Invalid attendance date format. Use YYYY-MM-DD." },
          { status: 400 }
        );
      }
      const now = new Date();
      const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const utcToday = now.toISOString().slice(0, 10);
      const maxAllowedToday = localToday > utcToday ? localToday : utcToday;
      if (targetDateIso > maxAllowedToday) {
        return NextResponse.json(
          {
            success: false,
            message: `Future / advanced dates (${targetDateIso}) cannot be set for attendance. Maximum allowed date is ${localToday}.`,
          },
          { status: 400 }
        );
      }
    }

    // Block marking attendance on configured weekend dates (specific, week-wise, month-wise, or weekly default)
    if (isWeekendIsoDate(targetDateIso, weekendDays, weekendDates, weekendMonths, weekendWeeks)) {
      const dow = getDayOfWeekFromIsoDate(targetDateIso);
      const isSpecific = weekendDates.includes(targetDateIso);
      const { source } = getEffectiveWeekendDaysForDate(
        targetDateIso,
        weekendDays,
        weekendMonths,
        weekendWeeks
      );
      return NextResponse.json(
        {
          success: false,
          message: isSpecific
            ? `Cannot mark attendance on ${targetDateIso} (${getWeekdayName(dow)}) because it is configured as a specific weekend/off-date.`
            : source === "WEEK"
            ? `Cannot mark attendance on ${getWeekdayName(dow)} (${targetDateIso}) because it is configured as a weekend for this week.`
            : source === "MONTH"
            ? `Cannot mark attendance on ${getWeekdayName(dow)} (${targetDateIso}) because it is configured as a weekend for ${targetDateIso.slice(0, 7)}.`
            : `Cannot mark attendance on ${getWeekdayName(dow)} (${targetDateIso}) because it is configured as a weekend.`,
        },
        { status: 400 }
      );
    }

    const attendanceDate = date ? new Date(`${targetDateIso}T00:00:00.000Z`) : new Date(`${targetDateIso}T00:00:00.000Z`);

    // 1. Teacher / Staff Attendance Recording (Batch or Self-Submit)
    if (type === "STAFF") {
      const callerInfo = await resolveCallerStaff(request, tenantId);
      const callerRole = callerInfo.role || String(body.role || "").trim().toUpperCase();

      if (callerRole === "STUDENT" || callerRole === "PARENT") {
        return NextResponse.json(
          { success: false, message: "Forbidden: Students and parents cannot submit teacher attendance." },
          { status: 403 }
        );
      }

      if (callerRole === "TEACHER") {
        if (!callerInfo.staffProfile) {
          return NextResponse.json(
            { success: false, message: "Teacher staff profile not found for your account." },
            { status: 403 }
          );
        }
        if (Array.isArray(records)) {
          if (records.length !== 1 || records[0]?.staffId !== callerInfo.staffProfile.id) {
            return NextResponse.json(
              {
                success: false,
                message: "Forbidden: Teachers can only submit their own attendance and cannot mark others.",
              },
              { status: 403 }
            );
          }
        }
        const submittedStaffId = staffId || callerInfo.staffProfile.id;
        if (submittedStaffId !== callerInfo.staffProfile.id) {
          return NextResponse.json(
            {
              success: false,
              message: "Forbidden: Teachers can only submit their own attendance.",
            },
            { status: 403 }
          );
        }

        const dayStart = new Date(`${targetDateIso}T00:00:00.000Z`);
        const dayEnd = new Date(`${targetDateIso}T23:59:59.999Z`);
        const existingRecord = await prisma.staffAttendance.findFirst({
          where: {
            staffId: callerInfo.staffProfile.id,
            date: { gte: dayStart, lte: dayEnd },
          },
        });

        if (existingRecord) {
          return NextResponse.json(
            {
              success: false,
              message: `Attendance already submitted for ${targetDateIso}. Teachers cannot update submitted attendance.`,
            },
            { status: 403 }
          );
        }

        const singleStatus =
          (Array.isArray(records) ? records[0]?.status : undefined) || status || "PRESENT";
        const singleRemarks =
          (Array.isArray(records) ? records[0]?.remarks : undefined) ?? remarks;

        const created = await prisma.staffAttendance.create({
          data: {
            staffId: callerInfo.staffProfile.id,
            date: dayStart,
            checkIn: checkIn ? new Date(checkIn) : new Date(),
            status: singleStatus,
            remarks: singleRemarks,
            tenantId,
          },
        });

        return NextResponse.json({
          success: true,
          data: created,
          message: `Your attendance (${singleStatus}) for ${targetDateIso} has been submitted!`,
        });
      }

      // Single Teacher Clock-in / status update (Admin)
      if (staffId) {
        const record = await prisma.staffAttendance.upsert({
          where: {
            staffId_date: { staffId, date: attendanceDate },
          },
          update: {
            status: status || "PRESENT",
            checkIn: checkIn ? new Date(checkIn) : new Date(),
            checkOut: checkOut ? new Date(checkOut) : undefined,
            remarks,
          },
          create: {
            staffId,
            date: attendanceDate,
            checkIn: checkIn ? new Date(checkIn) : new Date(),
            status: status || "PRESENT",
            remarks,
            tenantId,
          },
        });

        return NextResponse.json({
          success: true,
          data: record,
          message: "Faculty clock-in attendance logged!",
        });
      }

      // Batch Staff Attendance Roster
      if (Array.isArray(records)) {
        const staffRecords = await Promise.all(
          records.map((r: { staffId: string; status: any; checkIn?: string; checkOut?: string; remarks?: string }) =>
            prisma.staffAttendance.upsert({
              where: {
                staffId_date: { staffId: r.staffId, date: attendanceDate },
              },
              update: {
                status: r.status || "PRESENT",
                checkIn: r.checkIn ? new Date(r.checkIn) : undefined,
                checkOut: r.checkOut ? new Date(r.checkOut) : undefined,
                remarks: r.remarks,
              },
              create: {
                staffId: r.staffId,
                date: attendanceDate,
                status: r.status || "PRESENT",
                checkIn: r.checkIn ? new Date(r.checkIn) : new Date(),
                checkOut: r.checkOut ? new Date(r.checkOut) : undefined,
                remarks: r.remarks,
                tenantId,
              },
            })
          )
        );

        return NextResponse.json({
          success: true,
          data: staffRecords,
          message: `Synchronized attendance for ${staffRecords.length} faculty and staff!`,
        });
      }
    }

    // 2. Student Roll Call Attendance
    if (!sectionId || !Array.isArray(records)) {
      return NextResponse.json({ success: false, message: "sectionId and records array required for student roll call" }, { status: 400 });
    }

    const createdRecords = await Promise.all(
      records.map((r: { studentId: string; status: any; remarks?: string }) =>
        prisma.studentAttendance.upsert({
          where: {
            studentId_date: { studentId: r.studentId, date: attendanceDate },
          },
          update: {
            status: r.status || "PRESENT",
            remarks: r.remarks,
          },
          create: {
            studentId: r.studentId,
            sectionId,
            date: attendanceDate,
            status: r.status || "PRESENT",
            remarks: r.remarks,
            tenantId,
          },
        })
      )
    );

    return NextResponse.json({
      success: true,
      data: createdRecords,
      message: `Synchronized attendance for ${createdRecords.length} students!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to submit attendance records", error: String(error) },
      { status: 500 }
    );
  }
}

// 3. Admin / Authorized Update of Individual Attendance Record
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, type = "STUDENT", status, remarks, checkIn, checkOut } = body;
    const callerRole = (request.headers.get("x-user-role") || body.role || "").trim().toUpperCase();

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Attendance record ID is required for editing" },
        { status: 400 }
      );
    }

    if (type === "STAFF") {
      if (callerRole === "TEACHER" || callerRole === "STUDENT" || callerRole === "PARENT") {
        return NextResponse.json(
          {
            success: false,
            message: "Forbidden: Teachers cannot update teacher/staff attendance records.",
          },
          { status: 403 }
        );
      }
      const updated = await prisma.staffAttendance.update({
        where: { id },
        data: {
          status: status || undefined,
          remarks: remarks !== undefined ? remarks : undefined,
          checkIn: checkIn ? new Date(checkIn) : undefined,
          checkOut: checkOut ? new Date(checkOut) : undefined,
        },
        include: {
          staff: {
            include: {
              user: { select: { id: true, name: true, email: true } },
              department: { select: { id: true, name: true } },
            },
          },
        },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: "Staff attendance record updated successfully",
      });
    }

    // Default to STUDENT attendance update
    const updated = await prisma.studentAttendance.update({
      where: { id },
      data: {
        status: status || undefined,
        remarks: remarks !== undefined ? remarks : undefined,
      },
      include: {
        student: {
          include: { user: { select: { name: true, email: true } } },
        },
        section: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Student attendance record updated successfully",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update attendance record", error: String(error) },
      { status: 500 }
    );
  }
}

// 4. Admin Delete of Attendance Record
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const type = searchParams.get("type") || "STUDENT"; // "STUDENT" or "STAFF"
    const callerRole = (request.headers.get("x-user-role") || searchParams.get("role") || "").trim().toUpperCase();

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Attendance record ID is required for deletion" },
        { status: 400 }
      );
    }

    if (type === "STAFF") {
      if (callerRole === "TEACHER" || callerRole === "STUDENT" || callerRole === "PARENT") {
        return NextResponse.json(
          {
            success: false,
            message: "Forbidden: Teachers cannot delete teacher/staff attendance records.",
          },
          { status: 403 }
        );
      }
      await prisma.staffAttendance.delete({
        where: { id },
      });
      return NextResponse.json({
        success: true,
        message: "Staff attendance entry deleted successfully",
      });
    }

    await prisma.studentAttendance.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Student attendance entry deleted successfully",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete attendance record", error: String(error) },
      { status: 500 }
    );
  }
}
