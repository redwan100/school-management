import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveAuditActor } from "@/lib/audit";
import { authorizeAndBuildAuditQuery } from "@/lib/audit-query";
import { resolveTenantId } from "@/lib/tenantHelper";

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

export async function DELETE(request: Request) {
  try {
    const actor = await resolveAuditActor(request);
    if (actor.actorRole !== "SUPER_ADMIN") {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Only Super Admin can delete audit logs.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const queryId = searchParams.get("id")?.trim();
    const queryTenantId = searchParams.get("tenantId")?.trim();

    let body: { id?: string; ids?: unknown; tenantId?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Allow query-param-only DELETE
    }

    const idsInput = Array.isArray(body.ids)
      ? body.ids.map((v) => String(v || "").trim()).filter(Boolean)
      : [];
    const singleId = String(body.id || queryId || "").trim();
    const targetIds = Array.from(
      new Set(idsInput.length > 0 ? idsInput : singleId ? [singleId] : [])
    );

    if (targetIds.length === 0) {
      return NextResponse.json(
        { success: false, message: "At least one audit log ID is required." },
        { status: 400 }
      );
    }

    const rawTenantId = String(body.tenantId || queryTenantId || "").trim();
    const isAllTenants = !rawTenantId || rawTenantId.toUpperCase() === "ALL";
    const scopedTenantId = isAllTenants ? undefined : await resolveTenantId(rawTenantId);

    const result = await prisma.auditLog.deleteMany({
      where: {
        id: { in: targetIds },
        ...(scopedTenantId ? { tenantId: scopedTenantId } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      deletedCount: result.count,
      message:
        result.count === 1
          ? "Audit log deleted successfully!"
          : `${result.count} audit log(s) deleted successfully!`,
    });
  } catch (error) {
    console.error("DELETE /api/audit-logs error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to delete audit logs", error: String(error) },
      { status: 500 }
    );
  }
}
