import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { UserRole } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

const ALLOWED_STAFF_BASE_ROLES: UserRole[] = [
  "TEACHER",
  "SCHOOL_ADMIN",
  "ACCOUNTANT",
  "LIBRARIAN",
];

const DEFAULT_ROLES: { label: string; baseRole: UserRole; isSystem: boolean }[] = [
  { label: "Teaching Faculty / Lecturer", baseRole: "TEACHER", isSystem: true },
  { label: "School Administrator / Principal", baseRole: "SCHOOL_ADMIN", isSystem: true },
  { label: "Accountant / Bursar", baseRole: "ACCOUNTANT", isSystem: true },
  { label: "Head Librarian", baseRole: "LIBRARIAN", isSystem: true },
];

function isAdminRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
}

async function resolveEffectiveRole(request: Request, tenantId: string, body?: any): Promise<string> {
  const headerRole = String(request.headers.get("x-user-role") || body?.role || "")
    .trim()
    .toUpperCase();
  const callerUserId = String(request.headers.get("x-user-id") || body?.userId || "").trim();
  const callerEmail = String(request.headers.get("x-user-email") || body?.email || "")
    .trim()
    .toLowerCase();

  let effectiveRole = headerRole;
  if (callerUserId || callerEmail) {
    const caller = await prisma.user.findFirst({
      where: callerUserId
        ? { id: callerUserId }
        : { email: callerEmail, OR: [{ tenantId }, { tenantId: null }] },
      select: { role: true },
    });
    if (caller?.role) effectiveRole = String(caller.role).toUpperCase();
  }
  return effectiveRole;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantId = await resolveTenantId(searchParams.get("tenantId"));

    let roles = await prisma.institutionalRole.findMany({
      where: { tenantId },
      orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
    });

    if (roles.length === 0) {
      await prisma.institutionalRole.createMany({
        data: DEFAULT_ROLES.map((r) => ({ ...r, tenantId })),
        skipDuplicates: true,
      });
      roles = await prisma.institutionalRole.findMany({
        where: { tenantId },
        orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
      });
    }

    return NextResponse.json({ success: true, data: roles });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to load institutional roles", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tenantId = await resolveTenantId(body?.tenantId);
    const effectiveRole = await resolveEffectiveRole(request, tenantId, body);

    if (!isAdminRole(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators can create institutional roles." },
        { status: 403 }
      );
    }

    const label = String(body?.label || "").trim();
    const rawBaseRole = String(body?.baseRole || "TEACHER").trim().toUpperCase() as UserRole;

    if (!label || label.length < 2) {
      return NextResponse.json(
        { success: false, message: "Role title must be at least 2 characters long." },
        { status: 400 }
      );
    }

    const baseRole: UserRole = ALLOWED_STAFF_BASE_ROLES.includes(rawBaseRole)
      ? rawBaseRole
      : "TEACHER";

    const existing = await prisma.institutionalRole.findFirst({
      where: {
        tenantId,
        label: { equals: label, mode: "insensitive" },
      },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, message: `Role "${label}" already exists.` },
        { status: 409 }
      );
    }

    const created = await prisma.institutionalRole.create({
      data: {
        label,
        baseRole,
        isSystem: false,
        tenantId,
      },
    });

    return NextResponse.json(
      { success: true, data: created, message: `Role "${label}" added successfully!` },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create institutional role", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const tenantId = await resolveTenantId(searchParams.get("tenantId"));
    const effectiveRole = await resolveEffectiveRole(request, tenantId);

    if (!isAdminRole(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators can delete institutional roles." },
        { status: 403 }
      );
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Role ID is required." },
        { status: 400 }
      );
    }

    const roleCount = await prisma.institutionalRole.count({ where: { tenantId } });
    if (roleCount <= 1) {
      return NextResponse.json(
        { success: false, message: "At least one institutional role must remain active." },
        { status: 400 }
      );
    }

    const existing = await prisma.institutionalRole.findFirst({
      where: { id, tenantId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Institutional role not found." },
        { status: 404 }
      );
    }

    await prisma.institutionalRole.delete({ where: { id: existing.id } });

    return NextResponse.json({
      success: true,
      message: `Role "${existing.label}" deleted successfully.`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete institutional role", error: String(error) },
      { status: 500 }
    );
  }
}
