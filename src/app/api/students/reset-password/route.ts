import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

function isAdminRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      studentId,
      mode = "DEFAULT",
      customPassword,
      allowOneTimeChange,
      tenantId: rawTenantId,
      role: bodyRole,
      userId: bodyUserId,
      email: bodyEmail,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    const headerRole = String(request.headers.get("x-user-role") || bodyRole || "")
      .trim()
      .toUpperCase();
    const callerUserId = String(request.headers.get("x-user-id") || bodyUserId || "").trim();
    const callerEmail = String(request.headers.get("x-user-email") || bodyEmail || "")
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

    if (!isAdminRole(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators can reset student passwords." },
        { status: 403 }
      );
    }

    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Student ID is required." },
        { status: 400 }
      );
    }

    const student = await prisma.studentProfile.findUnique({
      where: { id: studentId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!student || !student.user) {
      return NextResponse.json(
        { success: false, message: "Student account not found." },
        { status: 404 }
      );
    }

    const isDefaultMode = mode !== "CUSTOM";
    const targetPassword = isDefaultMode
      ? "student123"
      : String(customPassword || "").trim();

    if (!isDefaultMode && targetPassword.length < 6) {
      return NextResponse.json(
        { success: false, message: "Custom password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const nextIsDefaultFlag = isDefaultMode
      ? true
      : targetPassword === "student123" || Boolean(allowOneTimeChange);

    const passwordHash = await hashPassword(targetPassword);

    await prisma.user.update({
      where: { id: student.user.id },
      data: {
        passwordHash,
        isDefaultPassword: nextIsDefaultFlag,
      },
    });

    const msg = isDefaultMode
      ? `Password for ${student.user.name} reset to default ('student123'). Student can change it once from their profile.`
      : `Password for ${student.user.name} updated successfully!`;

    return NextResponse.json({
      success: true,
      data: {
        studentId: student.id,
        userId: student.user.id,
        isDefaultPassword: nextIsDefaultFlag,
      },
      message: msg,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to reset student password",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
