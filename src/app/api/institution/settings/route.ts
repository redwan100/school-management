import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";
import { resolveTenantId } from "@/lib/tenantHelper";
import { normalizeBrandingRecord, normalizeHexColor } from "@/lib/branding";
import { TENANT_BRANDING_SELECT } from "@/lib/tenant-branding";

export const dynamic = "force-dynamic";

const ALLOWED_UPDATE_ROLES = new Set(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

const updateSettingsSchema = z.object({
  tenantId: z.string().trim().optional().nullable(),
  name: z
    .string()
    .trim()
    .min(2, "Institute name must be at least 2 characters.")
    .max(120, "Institute name is too long."),
  siteTitle: z.string().trim().max(160).optional().nullable(),
  tagline: z.string().trim().max(160).optional().nullable(),
  description: z.string().trim().max(800).optional().nullable(),
  brandColor: z
    .string()
    .trim()
    .regex(/^#?([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/, "Brand color must be a valid hex color (e.g. #174BD7).")
    .optional(),
  logoUrl: z.string().trim().max(1000).optional().nullable(),
  bannerUrl: z.string().trim().max(1000).optional().nullable(),
  email: z.string().trim().email("Please enter a valid official email address."),
  phone: z.string().trim().max(60).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  website: z.string().trim().max(250).optional().nullable(),
  establishedYear: z.string().trim().max(20).optional().nullable(),
  officeHours: z.string().trim().max(140).optional().nullable(),
  currency: z.string().trim().min(1).max(12).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
});

function cleanNullable(value?: string | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedTenant =
      searchParams.get("tenantId") ||
      request.headers.get("x-tenant-id") ||
      null;

    const tenantId = await resolveTenantId(requestedTenant);
    if (!tenantId) {
      return NextResponse.json(
        { success: false, message: "No institution record found." },
        { status: 404 }
      );
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: TENANT_BRANDING_SELECT,
    });

    if (!tenant) {
      return NextResponse.json(
        { success: false, message: "Institution not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: normalizeBrandingRecord(tenant),
    });
  } catch (error) {
    console.error("Failed to load institution settings:", error);
    return NextResponse.json(
      {
        success: false,
        message: "Failed to load institution settings",
        error: String(error),
      },
      { status: 500 }
    );
  }
}

async function handleUpdate(request: Request) {
  try {
    const actor = await resolveAuditActor(request);
    if (!ALLOWED_UPDATE_ROLES.has(actor.actorRole)) {
      return NextResponse.json(
        {
          success: false,
          message: "Access denied. Only Super Admin or School Admin can update institute branding.",
        },
        { status: 403 }
      );
    }

    const json = await request.json();
    const parsed = updateSettingsSchema.safeParse(json);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          message: firstIssue?.message || "Invalid settings payload.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const requestedTenantId =
      input.tenantId ||
      request.headers.get("x-tenant-id") ||
      actor.tenantId ||
      null;

    const tenantId = await resolveTenantId(requestedTenantId);
    if (!tenantId) {
      return NextResponse.json(
        { success: false, message: "Target institution not found." },
        { status: 404 }
      );
    }

    const beforeTenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: TENANT_BRANDING_SELECT,
    });

    if (!beforeTenant) {
      return NextResponse.json(
        { success: false, message: "Target institution not found." },
        { status: 404 }
      );
    }

    const updatedTenant = await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        name: input.name.trim(),
        siteTitle: cleanNullable(input.siteTitle),
        tagline: cleanNullable(input.tagline),
        description: cleanNullable(input.description),
        brandColor: normalizeHexColor(input.brandColor || beforeTenant.brandColor),
        logoUrl: input.logoUrl === undefined ? beforeTenant.logoUrl : cleanNullable(input.logoUrl),
        bannerUrl:
          input.bannerUrl === undefined ? beforeTenant.bannerUrl : cleanNullable(input.bannerUrl),
        email: input.email.trim(),
        phone: cleanNullable(input.phone),
        address: cleanNullable(input.address),
        city: cleanNullable(input.city),
        country: cleanNullable(input.country) || beforeTenant.country,
        website: cleanNullable(input.website),
        establishedYear: cleanNullable(input.establishedYear),
        officeHours: cleanNullable(input.officeHours),
        currency: cleanNullable(input.currency) || beforeTenant.currency,
        timezone: cleanNullable(input.timezone) || beforeTenant.timezone,
      },
      select: TENANT_BRANDING_SELECT,
    });

    await createAuditLog({
      tenantId: updatedTenant.id,
      actorId: actor.actorId,
      actorName: actor.actorName,
      actorRole: actor.actorRole,
      action: "UPDATE",
      module: "SETTINGS",
      entityType: "Tenant",
      entityId: updatedTenant.id,
      severity: "WARNING",
      summary: `Updated institutional branding & contact settings for ${updatedTenant.name}`,
      before: beforeTenant as unknown as Record<string, unknown>,
      after: updatedTenant as unknown as Record<string, unknown>,
      request,
    });

    return NextResponse.json({
      success: true,
      data: normalizeBrandingRecord(updatedTenant),
      message: "Institute branding and contact settings updated across portal & email templates!",
    });
  } catch (error) {
    console.error("Failed to update institution settings:", error);
    const detail = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        success: false,
        message: detail
          ? `Failed to update institution settings: ${detail}`
          : "Failed to update institution settings",
        error: detail,
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  return handleUpdate(request);
}

export async function PUT(request: Request) {
  return handleUpdate(request);
}
