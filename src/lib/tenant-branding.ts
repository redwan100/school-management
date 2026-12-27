import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import {
  DEFAULT_INSTITUTION_BRANDING,
  InstitutionBranding,
  normalizeBrandingRecord,
} from "@/lib/branding";

export const TENANT_BRANDING_SELECT = {
  id: true,
  name: true,
  slug: true,
  logoUrl: true,
  bannerUrl: true,
  siteTitle: true,
  tagline: true,
  description: true,
  brandColor: true,
  email: true,
  phone: true,
  address: true,
  city: true,
  country: true,
  website: true,
  establishedYear: true,
  officeHours: true,
  currency: true,
  timezone: true,
} as const;

/**
 * Fetches normalized branding & contact details for a tenant (or primary campus fallback)
 * safely from PostgreSQL, returning defaults if the database is unavailable during build.
 */
export async function getResolvedTenantBranding(
  tenantIdOrSlug?: string | null
): Promise<InstitutionBranding> {
  try {
    const resolvedId = await resolveTenantId(tenantIdOrSlug);
    if (!resolvedId) {
      return DEFAULT_INSTITUTION_BRANDING;
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: resolvedId },
      select: TENANT_BRANDING_SELECT,
    });

    if (!tenant) {
      return DEFAULT_INSTITUTION_BRANDING;
    }

    return normalizeBrandingRecord(tenant);
  } catch (err) {
    console.warn("Unable to load tenant branding; using defaults:", err);
    return DEFAULT_INSTITUTION_BRANDING;
  }
}
