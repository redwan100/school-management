import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { isClassFeePaid } from "@/lib/fee-matching";

export const dynamic = "force-dynamic";

function isFeeAdmin(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN" || role === "ACCOUNTANT";
}

function getCallerRole(request: Request, fallbackRole?: string | null): string {
  return String(request.headers.get("x-user-role") || fallbackRole || "")
    .trim()
    .toUpperCase();
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const gradeLevelId = searchParams.get("gradeLevelId")?.trim() || "";
    const feeId = searchParams.get("feeId")?.trim() || "";
    const search = searchParams.get("search")?.trim().toLowerCase() || "";
    const rollFilter = searchParams.get("roll")?.trim().toLowerCase() || "";
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");

    const role = getCallerRole(request, searchParams.get("role"));
    if (!isFeeAdmin(role)) {
      return NextResponse.json(
        {
          success: false,
          message: "Your role does not have permission to access pending class fee students.",
        },
        { status: 403 }
      );
    }

    const rawPage = pageParam ? parseInt(pageParam, 10) : 1;
    const rawLimit = limitParam ? parseInt(limitParam, 10) : 10;
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 10;
    let page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;

    const tenantId = await resolveTenantId(tenantParam);

    const allActiveFees = await prisma.classFee.findMany({
      where: {
        tenantId,
        isActive: true,
      },
      include: {
        gradeLevel: {
          select: { id: true, name: true, orderIndex: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    const activeFeesForDropdown =
      gradeLevelId && gradeLevelId !== "ALL"
        ? allActiveFees.filter((f) => f.gradeLevelId === gradeLevelId)
        : allActiveFees;

    const targetFees = activeFeesForDropdown.filter(
      (f) => !feeId || feeId === "ALL" || f.id === feeId
    );

    if (allActiveFees.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
        activeFees: [],
        summary: {
          totalUnpaid: 0,
          filteredUnpaid: 0,
          clearedCount: 0,
        },
        pagination: {
          page: 1,
          limit,
          total: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });
    }

    const allGradeIds = Array.from(new Set(allActiveFees.map((f) => f.gradeLevelId)));

    const students = await prisma.studentProfile.findMany({
      where: {
        tenantId,
        gradeLevelId: { in: allGradeIds },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
          },
        },
        gradeLevel: { select: { id: true, name: true, orderIndex: true } },
        section: { select: { id: true, name: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    const studentIds = students.map((s) => s.id);

    const invoices =
      studentIds.length > 0
        ? await prisma.studentInvoice.findMany({
            where: {
              tenantId,
              studentId: { in: studentIds },
            },
            include: { items: true },
          })
        : [];

    const invoicesByStudent = new Map<string, typeof invoices>();
    for (const inv of invoices) {
      const list = invoicesByStudent.get(inv.studentId) || [];
      list.push(inv);
      invoicesByStudent.set(inv.studentId, list);
    }

    const studentsByGrade = new Map<string, typeof students>();
    for (const st of students) {
      const list = studentsByGrade.get(st.gradeLevelId) || [];
      list.push(st);
      studentsByGrade.set(st.gradeLevelId, list);
    }

    // Compute overall total unpaid & cleared count across all active fees
    let totalUnpaid = 0;
    let clearedCount = 0;

    for (const fee of allActiveFees) {
      const enrolledInClass = studentsByGrade.get(fee.gradeLevelId) || [];
      for (const st of enrolledInClass) {
        const stInvoices = invoicesByStudent.get(st.id) || [];
        if (isClassFeePaid(fee, stInvoices)) {
          clearedCount += 1;
        } else {
          totalUnpaid += 1;
        }
      }
    }

    // Build filtered pending entries for requested class / fee / roll / search
    const filteredEntries: any[] = [];

    for (const fee of targetFees) {
      const enrolledInClass = studentsByGrade.get(fee.gradeLevelId) || [];
      const normalizedTitle = String(fee.title || "").trim().toLowerCase();

      for (const st of enrolledInClass) {
        const stInvoices = invoicesByStudent.get(st.id) || [];
        if (isClassFeePaid(fee, stInvoices)) {
          continue;
        }

        const matchingOpenInvoice =
          stInvoices.find((inv) => {
            if (String(inv.status || "").toUpperCase() === "PAID") return false;
            const items = inv.items || [];
            return items.some((item: any) => {
              if (item.classFeeId && item.classFeeId === fee.id) return true;
              const desc = String(item.description || "").trim().toLowerCase();
              return Boolean(normalizedTitle && desc && desc === normalizedTitle);
            });
          }) || null;

        if (rollFilter) {
          const rollVal = String(st.rollNumber || "").toLowerCase();
          if (!rollVal.includes(rollFilter)) continue;
        }

        if (search) {
          const stName = String(st.user?.name || "").toLowerCase();
          const stEmail = String(st.user?.email || "").toLowerCase();
          const rollVal = String(st.rollNumber || "").toLowerCase();
          const admNo = String(st.admissionNumber || "").toLowerCase();
          const feeTitle = String(fee.title || "").toLowerCase();
          const clsName = String(fee.gradeLevel?.name || "").toLowerCase();
          const invNum = String(matchingOpenInvoice?.invoiceNumber || "").toLowerCase();

          if (
            !stName.includes(search) &&
            !stEmail.includes(search) &&
            !rollVal.includes(search) &&
            !admNo.includes(search) &&
            !feeTitle.includes(search) &&
            !clsName.includes(search) &&
            !invNum.includes(search)
          ) {
            continue;
          }
        }

        const totalFeeAmount = matchingOpenInvoice
          ? Number(matchingOpenInvoice.totalAmount || fee.amount || 0)
          : Number(fee.amount || 0);
        const paidSoFar = matchingOpenInvoice
          ? Number(matchingOpenInvoice.paidAmount || 0)
          : 0;
        const remainingAmount = Math.max(0, totalFeeAmount - paidSoFar);

        filteredEntries.push({
          key: `${fee.id}__${st.id}`,
          fee,
          student: st,
          matchingInvoice: matchingOpenInvoice,
          totalAmount: totalFeeAmount,
          paidAmount: paidSoFar,
          remainingAmount,
          dueDate: matchingOpenInvoice?.dueDate || fee.dueDate || null,
          status: matchingOpenInvoice?.status || "UNPAID",
        });
      }
    }

    const total = filteredEntries.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    if (page > totalPages) page = totalPages;

    const skip = (page - 1) * limit;
    const paginatedData = filteredEntries.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: paginatedData,
      activeFees: activeFeesForDropdown,
      summary: {
        totalUnpaid,
        filteredUnpaid: total,
        clearedCount,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to load pending class fee students",
        error: String(error),
      },
      { status: 500 }
    );
  }
}
