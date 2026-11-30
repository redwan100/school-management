import { prisma } from "@/lib/prisma";

/**
 * Resolves a valid Tenant ID from either a CUID ID, a URL slug (e.g. "ideal-school"),
 * or falls back to the primary/first active tenant in the database.
 */
export async function resolveTenantId(tenantIdOrSlug?: string | null): Promise<string> {
  try {
    if (tenantIdOrSlug && tenantIdOrSlug !== "undefined" && tenantIdOrSlug !== "null") {
      const tenant = await prisma.tenant.findFirst({
        where: {
          OR: [
            { id: tenantIdOrSlug },
            { slug: tenantIdOrSlug },
          ],
        },
        select: { id: true },
      });
      if (tenant) {
        return tenant.id;
      }
    }

    // Fallback to the first available tenant in PostgreSQL
    const defaultTenant = await prisma.tenant.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    return defaultTenant?.id || "";
  } catch (err) {
    console.error("Error resolving tenantId:", err);
    return "";
  }
}
