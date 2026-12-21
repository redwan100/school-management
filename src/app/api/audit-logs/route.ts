import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authorizeAndBuildAuditQuery } from "@/lib/audit-query";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const authResult = await authorizeAndBuildAuditQuery(request);
    if (!authResult.authorized) {
      return NextResponse.json(
        { success: false, message: authResult.message },
        { status: authResult.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawPage = parseInt(searchParams.get("page") || "1", 10);
    const rawLimit = parseInt(searchParams.get("limit") || "15", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 15;
    let page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;

    const { where, scopedTenantId, isCrossTenant } = authResult;
    const baseScopeWhere = scopedTenantId ? { tenantId: scopedTenantId } : {};

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [total, totalToday, criticalCount, financialChangesCount, distinctModules] =
      await Promise.all([
        prisma.auditLog.count({ where }),
        prisma.auditLog.count({
          where: {
            ...baseScopeWhere,
            createdAt: { gte: startOfToday },
          },
        }),
        prisma.auditLog.count({
          where: {
            ...baseScopeWhere,
            severity: "CRITICAL",
          },
        }),
        prisma.auditLog.count({
          where: {
            ...baseScopeWhere,
            module: { in: ["FEES", "FINANCE", "EXPENSES", "PAYROLL", "EXAMS"] },
            action: { in: ["UPDATE", "DELETE", "APPROVE", "REJECT"] },
          },
        }),
        prisma.auditLog.findMany({
          where: baseScopeWhere,
          select: { module: true },
          distinct: ["module"],
          orderBy: { module: "asc" },
        }),
      ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    if (page > totalPages) {
      page = totalPages;
    }

    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        tenant: {
          select: { id: true, name: true, slug: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    });

    return NextResponse.json({
      success: true,
      data: logs,
      summary: {
        totalToday,
        criticalCount,
        financialChangesCount,
        totalFiltered: total,
      },
      meta: {
        modules: distinctModules.map((m) => m.module),
        isCrossTenant,
        scopedTenantId,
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
    console.error("GET /api/audit-logs error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load audit logs", error: String(error) },
      { status: 500 }
    );
  }
}
