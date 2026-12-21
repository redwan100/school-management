import { AuditAction, AuditSeverity, Prisma } from "@/generated/prisma/client";
import { canReadAuditLogs, resolveAuditActor } from "@/lib/audit";
import { resolveTenantId } from "@/lib/tenantHelper";

const VALID_ACTIONS = new Set<string>(Object.values(AuditAction));
const VALID_SEVERITIES = new Set<string>(Object.values(AuditSeverity));

export interface ParsedAuditFilterState {
  search: string;
  module: string;
  action: string;
  severity: string;
  actorId: string;
  fromDate: string;
  toDate: string;
}

export async function authorizeAndBuildAuditQuery(request: Request) {
  const actor = await resolveAuditActor(request);
  if (!canReadAuditLogs(actor.actorRole, actor.permissions)) {
    return {
      authorized: false as const,
      status: 403,
      message: "Forbidden: Only Super Admin, School Admin, or audit:read users can view audit logs.",
    };
  }

  const { searchParams } = new URL(request.url);
  const rawTenantId = searchParams.get("tenantId")?.trim() || "";
  const isSuperAdmin = actor.actorRole === "SUPER_ADMIN";
  const isCrossTenant = isSuperAdmin && rawTenantId.toUpperCase() === "ALL";

  let scopedTenantId: string | undefined;
  if (!isCrossTenant) {
    if (isSuperAdmin) {
      scopedTenantId = await resolveTenantId(rawTenantId || actor.tenantId || undefined);
    } else {
      // Non-super-admin roles are locked strictly to their own institution tenant
      scopedTenantId = actor.tenantId || (await resolveTenantId(rawTenantId || undefined));
    }
  }

  const search = (searchParams.get("search") || "").trim();
  const moduleParam = (searchParams.get("module") || "").trim().toUpperCase();
  const actionParam = (searchParams.get("action") || "").trim().toUpperCase();
  const severityParam = (searchParams.get("severity") || "").trim().toUpperCase();
  const actorId = (searchParams.get("actorId") || "").trim();
  const fromDate = (searchParams.get("fromDate") || "").trim();
  const toDate = (searchParams.get("toDate") || "").trim();

  const andConditions: Prisma.AuditLogWhereInput[] = [];

  if (scopedTenantId) {
    andConditions.push({ tenantId: scopedTenantId });
  }

  if (moduleParam && moduleParam !== "ALL") {
    andConditions.push({ module: moduleParam });
  }

  if (actionParam && actionParam !== "ALL" && VALID_ACTIONS.has(actionParam)) {
    andConditions.push({ action: actionParam as AuditAction });
  }

  if (severityParam && severityParam !== "ALL" && VALID_SEVERITIES.has(severityParam)) {
    andConditions.push({ severity: severityParam as AuditSeverity });
  }

  if (actorId) {
    andConditions.push({ actorId });
  }

  if (fromDate || toDate) {
    const createdAtFilter: Prisma.DateTimeFilter = {};
    if (fromDate) {
      const start = new Date(`${fromDate}T00:00:00.000Z`);
      if (!Number.isNaN(start.getTime())) {
        createdAtFilter.gte = start;
      }
    }
    if (toDate) {
      const end = new Date(`${toDate}T23:59:59.999Z`);
      if (!Number.isNaN(end.getTime())) {
        createdAtFilter.lte = end;
      }
    }
    if (createdAtFilter.gte || createdAtFilter.lte) {
      andConditions.push({ createdAt: createdAtFilter });
    }
  }

  if (search) {
    andConditions.push({
      OR: [
        { summary: { contains: search, mode: "insensitive" } },
        { actorName: { contains: search, mode: "insensitive" } },
        { entityId: { contains: search, mode: "insensitive" } },
        { entityType: { contains: search, mode: "insensitive" } },
        { module: { contains: search, mode: "insensitive" } },
      ],
    });
  }

  const where: Prisma.AuditLogWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const filters: ParsedAuditFilterState = {
    search,
    module: moduleParam || "ALL",
    action: actionParam || "ALL",
    severity: severityParam || "ALL",
    actorId,
    fromDate,
    toDate,
  };

  return {
    authorized: true as const,
    actor,
    scopedTenantId: scopedTenantId || null,
    isCrossTenant,
    where,
    filters,
  };
}
