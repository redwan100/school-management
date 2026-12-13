import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

async function resolveStaffForUser(
  tenantId: string,
  userId?: string | null,
  email?: string | null
) {
  if (!userId && !email) return null;
  const conditions: any[] = [];
  if (userId) conditions.push({ userId });
  if (email) conditions.push({ user: { email: email.toLowerCase().trim() } });

  return prisma.staffProfile.findFirst({
    where: {
      tenantId,
      OR: conditions,
    },
  });
}

function getCallerRole(request: Request, fallbackRole?: string | null): string {
  return (
    request.headers.get("x-user-role") ||
    fallbackRole ||
    ""
  ).toUpperCase();
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const staffId = searchParams.get("staffId");
    const status = searchParams.get("status");
    const userId = searchParams.get("userId") || request.headers.get("x-user-id");
    const email = searchParams.get("email") || request.headers.get("x-user-email");
    const role = getCallerRole(request, searchParams.get("role"));

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (status) where.status = status;

    // Teachers only view their own leave applications
    if (role === "TEACHER") {
      if (staffId) {
        where.staffId = staffId;
      } else {
        const teacherStaff = await resolveStaffForUser(tenantId, userId, email);
        if (!teacherStaff) {
          return NextResponse.json({ success: true, data: [] });
        }
        where.staffId = teacherStaff.id;
      }
    } else if (staffId) {
      where.staffId = staffId;
    }

    const leaves = await prisma.leaveRequest.findMany({
      where,
      include: {
        staff: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: leaves });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch leave requests", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      type,
      leaveId,
      staffId,
      userId,
      email,
      role: bodyRole,
      startDate,
      endDate,
      reason,
      status,
      reviewNotes,
      tenantId: rawTenantId,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);
    const role = getCallerRole(request, bodyRole);

    // 1. Review / Approve / Reject leave (Admins only)
    if (type === "REVIEW" || type === "APPROVE" || type === "REJECT") {
      if (role === "TEACHER") {
        return NextResponse.json(
          { success: false, message: "Teachers are not authorized to approve or reject leave requests." },
          { status: 403 }
        );
      }

      if (!leaveId) {
        return NextResponse.json({ success: false, message: "leaveId is required" }, { status: 400 });
      }

      const newStatus =
        type === "APPROVE"
          ? "APPROVED"
          : type === "REJECT"
          ? "REJECTED"
          : status || "APPROVED";

      if (newStatus === "REJECTED" && (!reviewNotes || !String(reviewNotes).trim())) {
        return NextResponse.json(
          { success: false, message: "Please provide a rejection remark before confirming." },
          { status: 400 }
        );
      }

      const updated = await prisma.leaveRequest.update({
        where: { id: leaveId },
        data: {
          status: newStatus,
          reviewNotes: reviewNotes ? String(reviewNotes).trim() : null,
          reviewedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: `Leave request has been marked as ${newStatus}!`,
      });
    }

    // 2. Submit Leave Application
    if (!startDate || !endDate || !reason) {
      return NextResponse.json(
        { success: false, message: "Start date, end date, and reason are required" },
        { status: 400 }
      );
    }

    if (new Date(endDate) < new Date(startDate)) {
      return NextResponse.json(
        { success: false, message: "End date cannot be earlier than start date." },
        { status: 400 }
      );
    }

    let resolvedStaffId = staffId;
    if (!resolvedStaffId) {
      const matchedStaff = await resolveStaffForUser(
        tenantId,
        userId || request.headers.get("x-user-id"),
        email || request.headers.get("x-user-email")
      );
      resolvedStaffId = matchedStaff?.id;
    }

    if (!resolvedStaffId && role !== "TEACHER") {
      const firstStaff = await prisma.staffProfile.findFirst({ where: { tenantId } });
      resolvedStaffId = firstStaff?.id;
    }

    if (!resolvedStaffId) {
      return NextResponse.json(
        { success: false, message: "Eligible staff profile not found for this account." },
        { status: 400 }
      );
    }

    const leave = await prisma.leaveRequest.create({
      data: {
        staffId: resolvedStaffId,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        reason: String(reason).trim(),
        status: "PENDING",
        tenantId,
      },
      include: {
        staff: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            department: { select: { name: true } },
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: leave,
        message: "Leave application submitted successfully!",
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to process leave request", error: String(error) },
      { status: 500 }
    );
  }
}

function isAdminRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { leaveId, startDate, endDate, status, reviewNotes, role: bodyRole } = body;

    const role = getCallerRole(request, bodyRole);
    if (!isAdminRole(role)) {
      return NextResponse.json(
        { success: false, message: "Only Admin / Super Admin is authorized to edit leave applications." },
        { status: 403 }
      );
    }

    if (!leaveId) {
      return NextResponse.json(
        { success: false, message: "leaveId is required" },
        { status: 400 }
      );
    }

    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      return NextResponse.json(
        { success: false, message: "End date cannot be earlier than start date." },
        { status: 400 }
      );
    }

    const updated = await prisma.leaveRequest.update({
      where: { id: leaveId },
      data: {
        ...(startDate ? { startDate: new Date(startDate) } : {}),
        ...(endDate ? { endDate: new Date(endDate) } : {}),
        ...(status ? { status } : {}),
        ...(reviewNotes !== undefined ? { reviewNotes: reviewNotes || null } : {}),
        ...(status && status !== "PENDING" ? { reviewedAt: new Date() } : {}),
      },
      include: {
        staff: {
          include: {
            user: { select: { id: true, name: true, email: true } },
            department: { select: { name: true } },
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Leave application updated successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update leave application", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const role = getCallerRole(request, searchParams.get("role"));

    if (!isAdminRole(role)) {
      return NextResponse.json(
        { success: false, message: "Only Admin / Super Admin is authorized to delete leave applications." },
        { status: 403 }
      );
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Leave application ID is required" },
        { status: 400 }
      );
    }

    await prisma.leaveRequest.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: "Leave application deleted successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete leave application", error: String(error) },
      { status: 500 }
    );
  }
}
