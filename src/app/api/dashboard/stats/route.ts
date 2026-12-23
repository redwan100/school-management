import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import {
  getIsoDateFromDbDate,
  isWeekendIsoDate,
  normalizeWeekendDates,
  normalizeWeekendDays,
  normalizeWeekendMonths,
  normalizeWeekendWeeks,
} from "@/lib/attendance-helpers";

export const dynamic = "force-dynamic";

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantIdParam = searchParams.get("tenantId");
    const role = searchParams.get("role") || "SCHOOL_ADMIN";

    // 1. Super Admin Stats (supports tenant-scoped view when tenantId is provided, plus SaaS totals)
    if (role === "SUPER_ADMIN") {
      const scopedTenantId = tenantIdParam ? await resolveTenantId(tenantIdParam) : "";
      const tenantScopeWhere = scopedTenantId ? { tenantId: scopedTenantId } : {};

      const [
        totalTenants,
        totalUsers,
        totalStudents,
        totalTeachers,
        totalStaff,
        publishedNoticesCount,
        feeAggregate,
        paymentAggregate,
        activeSubscriptions,
        recentTenants,
      ] = await Promise.all([
        prisma.tenant.count(),
        prisma.user.count(),
        prisma.studentProfile.count({ where: tenantScopeWhere }),
        prisma.staffProfile.count({
          where: {
            ...tenantScopeWhere,
            user: { role: "TEACHER" },
          },
        }),
        prisma.staffProfile.count({ where: tenantScopeWhere }),
        prisma.notice.count({ where: tenantScopeWhere }),
        prisma.studentInvoice.aggregate({
          where: tenantScopeWhere,
          _sum: {
            totalAmount: true,
            paidAmount: true,
          },
        }),
        prisma.paymentTransaction.aggregate({
          where: tenantScopeWhere,
          _sum: {
            amount: true,
          },
        }),
        prisma.tenant.count({ where: { subscriptionStatus: "ACTIVE" } }),
        prisma.tenant.findMany({
          take: 5,
          orderBy: { createdAt: "desc" },
          include: {
            _count: { select: { studentProfiles: true, staffProfiles: true } },
          },
        }),
      ]);

      const totalBilled = Number(feeAggregate._sum.totalAmount || 0);
      const paidFromInvoices = Number(feeAggregate._sum.paidAmount || 0);
      const paidFromTransactions = Number(paymentAggregate._sum.amount || 0);
      const collectedRevenue = Math.max(paidFromInvoices, paidFromTransactions);
      const pendingDues = Math.max(0, totalBilled - collectedRevenue);

      return NextResponse.json({
        success: true,
        scope: scopedTenantId ? "TENANT_ISOLATED" : "GLOBAL_SAAS",
        stats: {
          totalTenants,
          totalUsers,
          totalStudents,
          totalTeachers,
          totalStaff,
          publishedNoticesCount,
          totalBilled,
          collectedRevenue,
          collectedFees: collectedRevenue,
          totalRevenue: collectedRevenue,
          pendingDues,
          activeSubscriptions,
          mrr: totalTenants * 12500,
          recentTenants,
        },
      });
    }

    // 2. School-Level Isolated Stats & Real Analytics Charts for active Tenant
    const tenantId = await resolveTenantId(tenantIdParam);

    const [
      tenant,
      studentCount,
      staffCount,
      gradeLevels,
      sectionCount,
      notices,
      recentStudents,
      feeSummary,
      allStudentsForCharts,
      allInvoices,
      allPayments,
      allExpenses,
      allAttendance,
      allLeaves,
      allNoticesForHeatmap,
      publishedBlogsCount,
      activeClassFeesCount,
    ] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, slug: true, subscriptionPlan: true, currency: true },
      }),
      prisma.studentProfile.count({ where: { tenantId } }),
      prisma.staffProfile.count({ where: { tenantId } }),
      prisma.gradeLevel.findMany({
        where: { tenantId },
        orderBy: { orderIndex: "asc" },
        select: {
          id: true,
          name: true,
          orderIndex: true,
          _count: { select: { subjects: true, sections: true } },
        },
      }),
      prisma.section.count({ where: { tenantId } }),
      prisma.notice.findMany({
        where: { tenantId },
        take: 4,
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      }),
      prisma.studentProfile.findMany({
        where: { tenantId },
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          user: { select: { name: true, email: true } },
          gradeLevel: { select: { name: true } },
          section: { select: { name: true } },
        },
      }),
      prisma.studentInvoice.aggregate({
        where: { tenantId },
        _sum: {
          totalAmount: true,
          paidAmount: true,
        },
      }),
      prisma.studentProfile.findMany({
        where: { tenantId },
        select: { gradeLevelId: true, gender: true, createdAt: true },
      }),
      prisma.studentInvoice.findMany({
        where: { tenantId },
        select: { totalAmount: true, paidAmount: true, status: true, createdAt: true },
      }),
      prisma.paymentTransaction.findMany({
        where: { tenantId },
        select: { amount: true, paymentMethod: true, paymentDate: true },
      }),
      prisma.expense.findMany({
        where: { tenantId },
        select: { amount: true, date: true },
      }),
      prisma.studentAttendance.findMany({
        where: { tenantId },
        select: { status: true, date: true },
      }),
      prisma.leaveRequest.findMany({
        where: { tenantId },
        select: { status: true, createdAt: true },
      }),
      prisma.notice.findMany({
        where: { tenantId },
        select: { createdAt: true },
      }),
      prisma.blogPost.count({ where: { tenantId, status: "PUBLISHED" } }),
      prisma.classFee.count({ where: { tenantId, isActive: true } }),
    ]);

    const totalRevenue = Number(feeSummary._sum.totalAmount || 0);
    const collectedRevenue = Number(feeSummary._sum.paidAmount || 0);
    const pendingDues = Math.max(0, totalRevenue - collectedRevenue);

    // Real Attendance Breakdown & Rate (excluding configured tenant weekends, month/week overrides & specific off-dates)
    const weekendDays = normalizeWeekendDays((tenant as any)?.weekendDays);
    const weekendDates = normalizeWeekendDates((tenant as any)?.weekendDates);
    const weekendMonths = normalizeWeekendMonths((tenant as any)?.weekendMonths);
    const weekendWeeks = normalizeWeekendWeeks((tenant as any)?.weekendWeeks);
    const weekdayAttendanceLogs = allAttendance.filter(
      (att) =>
        !att.date ||
        !isWeekendIsoDate(
          getIsoDateFromDbDate(att.date),
          weekendDays,
          weekendDates,
          weekendMonths,
          weekendWeeks
        )
    );
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    for (const att of weekdayAttendanceLogs) {
      if (att.status === "PRESENT") presentCount += 1;
      else if (att.status === "LATE") lateCount += 1;
      else if (att.status === "ABSENT") absentCount += 1;
    }
    const attendanceTotal = weekdayAttendanceLogs.length;
    const realAttendanceRate =
      attendanceTotal > 0
        ? Math.round(((presentCount + lateCount) / attendanceTotal) * 1000) / 10
        : 0;

    // Class-wise Enrollment + Gender + Subject Count
    const classStatsMap = new Map<
      string,
      { total: number; male: number; female: number }
    >();
    for (const st of allStudentsForCharts) {
      const entry = classStatsMap.get(st.gradeLevelId) || {
        total: 0,
        male: 0,
        female: 0,
      };
      entry.total += 1;
      if (st.gender === "FEMALE") entry.female += 1;
      else entry.male += 1;
      classStatsMap.set(st.gradeLevelId, entry);
    }

    const classEnrollment = gradeLevels.map((gl) => {
      const counts = classStatsMap.get(gl.id) || { total: 0, male: 0, female: 0 };
      const numMatch = gl.name.match(/\d+/);
      const shortName = numMatch ? `C${numMatch[0]}` : gl.name.slice(0, 4);
      return {
        id: gl.id,
        name: gl.name,
        shortName,
        totalStudents: counts.total,
        maleCount: counts.male,
        femaleCount: counts.female,
        subjectCount: gl._count.subjects,
        sectionCount: gl._count.sections,
      };
    });

    // Monthly Finance Series (from real PaymentTransaction, StudentInvoice, Expense)
    let financeYear = new Date().getFullYear();
    for (const p of allPayments) {
      if (p.paymentDate) financeYear = Math.max(financeYear, p.paymentDate.getFullYear());
    }
    for (const e of allExpenses) {
      if (e.date) financeYear = Math.max(financeYear, e.date.getFullYear());
    }

    const monthlyRaw = MONTH_LABELS.map((month, idx) => ({
      index: idx,
      month,
      fullLabel: `${month}, ${financeYear}`,
      collected: 0,
      billed: 0,
      expense: 0,
      txCount: 0,
    }));

    for (const p of allPayments) {
      if (!p.paymentDate || p.paymentDate.getFullYear() !== financeYear) continue;
      const b = monthlyRaw[p.paymentDate.getMonth()];
      if (b) {
        b.collected += Number(p.amount || 0);
        b.txCount += 1;
      }
    }

    for (const inv of allInvoices) {
      if (!inv.createdAt || inv.createdAt.getFullYear() !== financeYear) continue;
      const b = monthlyRaw[inv.createdAt.getMonth()];
      if (b) {
        b.billed += Number(inv.totalAmount || 0);
      }
    }

    for (const exp of allExpenses) {
      if (!exp.date || exp.date.getFullYear() !== financeYear) continue;
      const b = monthlyRaw[exp.date.getMonth()];
      if (b) {
        b.expense += Number(exp.amount || 0);
      }
    }

    let runningCollected = 0;
    const monthlyFinance = monthlyRaw.map((m) => {
      runningCollected += m.collected;
      return {
        ...m,
        cumulativeCollected: runningCollected,
      };
    });

    // Real Payment Method Breakdown
    const methodTotals = new Map<string, { amount: number; count: number }>();
    for (const p of allPayments) {
      const key = String(p.paymentMethod || "CASH");
      const cur = methodTotals.get(key) || { amount: 0, count: 0 };
      cur.amount += Number(p.amount || 0);
      cur.count += 1;
      methodTotals.set(key, cur);
    }
    const paymentMethods = Array.from(methodTotals.entries()).map(
      ([method, val]) => ({
        method,
        label:
          method === "BKASH"
            ? "bKash"
            : method === "NAGAD"
            ? "Nagad"
            : method === "BANK_TRANSFER"
            ? "Bank Transfer"
            : method === "CREDIT_CARD"
            ? "Card"
            : "Cash",
        amount: val.amount,
        count: val.count,
      })
    );

    // Real Weekday Activity Heatmap across 5 institutional operations
    const makeWeekRow = () => ({ 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 } as Record<number, number>);
    const heatmapRows = {
      STUDENTS: makeWeekRow(),
      PAYMENTS: makeWeekRow(),
      ATTENDANCE: makeWeekRow(),
      LEAVES: makeWeekRow(),
      NOTICES: makeWeekRow(),
    };

    for (const st of allStudentsForCharts) {
      if (st.createdAt) heatmapRows.STUDENTS[st.createdAt.getDay()] += 1;
    }
    for (const p of allPayments) {
      if (p.paymentDate) heatmapRows.PAYMENTS[p.paymentDate.getDay()] += 1;
    }
    for (const att of allAttendance) {
      if (att.date) heatmapRows.ATTENDANCE[att.date.getDay()] += 1;
    }
    for (const lv of allLeaves) {
      if (lv.createdAt) heatmapRows.LEAVES[lv.createdAt.getDay()] += 1;
    }
    for (const nt of allNoticesForHeatmap) {
      if (nt.createdAt) heatmapRows.NOTICES[nt.createdAt.getDay()] += 1;
    }

    const leavesPending = allLeaves.filter((l) => l.status === "PENDING").length;
    const leavesApproved = allLeaves.filter((l) => l.status === "APPROVED").length;

    return NextResponse.json({
      success: true,
      tenant,
      stats: {
        totalStudents: studentCount,
        totalStaff: staffCount,
        totalClasses: gradeLevels.length,
        totalSections: sectionCount,
        dailyAttendanceRate: realAttendanceRate,
        attendanceTotalLogs: attendanceTotal,
        totalRevenue,
        collectedRevenue,
        pendingDues,
        notices,
        recentStudents,
      },
      charts: {
        financeYear,
        classEnrollment,
        monthlyFinance,
        paymentMethods,
        attendanceBreakdown: {
          total: attendanceTotal,
          present: presentCount,
          late: lateCount,
          absent: absentCount,
          rate: realAttendanceRate,
        },
        activityHeatmap: heatmapRows,
        operationsSummary: {
          leavesPending,
          leavesApproved,
          leavesTotal: allLeaves.length,
          publishedBlogs: publishedBlogsCount,
          activeClassFees: activeClassFeesCount,
          totalExpenses: allExpenses.reduce((acc, e) => acc + Number(e.amount || 0), 0),
        },
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate dashboard analytics",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
