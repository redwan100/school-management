import { NextResponse } from "next/server";
import { resolveAuditActor } from "@/lib/audit";
import { resolveTenantId } from "@/lib/tenantHelper";

const ALLOWED_BACKUP_ROLES = new Set(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

export type BackupAuthResult =
  | {
      authorized: true;
      actor: Awaited<ReturnType<typeof resolveAuditActor>>;
      tenantId: string;
    }
  | {
      authorized: false;
      response: NextResponse;
    };

/**
 * Enforces RBAC (`SCHOOL_ADMIN` or `SUPER_ADMIN`) and strict `tenantId` isolation
 * for manual backup exports, history queries, and archive downloads.
 */
export async function authorizeBackupRequest(
  request: Request,
  explicitTenantId?: string | null
): Promise<BackupAuthResult> {
  const actor = await resolveAuditActor(request);

  if (!ALLOWED_BACKUP_ROLES.has(actor.actorRole)) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          success: false,
          message: "Forbidden: Only School Admin or Super Admin can access backups and exports.",
        },
        { status: 403 }
      ),
    };
  }

  const isSuperAdmin = actor.actorRole === "SUPER_ADMIN";
  const cleanedExplicit = explicitTenantId?.trim() || "";

  if (!isSuperAdmin && cleanedExplicit && actor.tenantId && cleanedExplicit !== actor.tenantId) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          success: false,
          message: "Forbidden: You can only export or download backups for your own institution.",
        },
        { status: 403 }
      ),
    };
  }

  const tenantId = isSuperAdmin
    ? await resolveTenantId(cleanedExplicit || actor.tenantId || undefined)
    : actor.tenantId || (await resolveTenantId(undefined));

  if (!tenantId) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, message: "No active institution found for backup operation." },
        { status: 404 }
      ),
    };
  }

  return {
    authorized: true,
    actor,
    tenantId,
  };
}
