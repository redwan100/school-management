import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import { authorizeAndBuildAuditQuery } from "@/lib/audit-query";

export const dynamic = "force-dynamic";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = typeof value === "object" ? JSON.stringify(value) : String(value);
  // Mitigate spreadsheet formula injection when opened in Excel/Sheets
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  try {
    const authResult = await authorizeAndBuildAuditQuery(request);
    if (!authResult.authorized) {
      return NextResponse.json(
        { success: false, message: authResult.message },
        { status: authResult.status }
      );
    }

    const { actor, scopedTenantId, where, filters } = authResult;

    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        tenant: {
          select: { name: true, slug: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });

    // Self-audit every CSV export into the immutable trail
    await createAuditLog({
      tenantId: scopedTenantId ?? actor.tenantId,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "EXPORT",
      module: "SECURITY",
      entityType: "AuditLog",
      severity: "WARNING",
      summary: `Exported ${logs.length} audit log record(s) to CSV`,
      newValues: {
        exportedCount: logs.length,
        filters,
      },
      request,
    });

    const headers = [
      "Event ID",
      "Timestamp (ISO)",
      "Institution",
      "Actor Name",
      "Actor Role",
      "Actor ID",
      "Action",
      "Module",
      "Severity",
      "Entity Type",
      "Entity ID",
      "Summary",
      "Old Values",
      "New Values",
      "IP Address",
      "User Agent",
    ];

    const lines = [
      headers.map(escapeCsvCell).join(","),
      ...logs.map((row) =>
        [
          row.id,
          row.createdAt.toISOString(),
          row.tenant?.name || "Global / System",
          row.actorName,
          row.actorRole,
          row.actorId || "",
          row.action,
          row.module,
          row.severity,
          row.entityType,
          row.entityId || "",
          row.summary,
          row.oldValues ?? "",
          row.newValues ?? "",
          row.ipAddress || "",
          row.userAgent || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];

    const csvContent = `\uFEFF${lines.join("\r\n")}`;
    const stamp = new Date().toISOString().slice(0, 10);

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="audit-logs-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/audit-logs/export error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to export audit logs", error: String(error) },
      { status: 500 }
    );
  }
}
