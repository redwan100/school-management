import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const staffId = searchParams.get("staffId");
    const status = searchParams.get("status");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (staffId) where.staffId = staffId;
    if (status) where.status = status;

    const leaves = await prisma.leaveRequest.findMany({
      where,
      include: {
        staff: {
          include: {
            user: { select: { name: true, email: true } },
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
    const { type, leaveId, staffId, startDate, endDate, reason, status, reviewNotes, reviewerId, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Review / Approve / Reject leave
    if (type === "REVIEW" || type === "APPROVE" || type === "REJECT") {
      if (!leaveId) {
        return NextResponse.json({ success: false, message: "leaveId is required" }, { status: 400 });
      }

      const newStatus = type === "APPROVE" ? "APPROVED" : type === "REJECT" ? "REJECTED" : status || "APPROVED";

      const updated = await prisma.leaveRequest.update({
        where: { id: leaveId },
        data: {
          status: newStatus,
          reviewNotes: reviewNotes || null,
          reviewedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: `Leave request has been marked as ${newStatus}!`,
      });
    }

    // 2. Default: Submit Leave Application
    if (!startDate || !endDate || !reason) {
      return NextResponse.json({ success: false, message: "Start date, end date, and reason are required" }, { status: 400 });
    }

    let resolvedStaffId = staffId;
    if (!resolvedStaffId) {
      const firstStaff = await prisma.staffProfile.findFirst({ where: { tenantId } });
      resolvedStaffId = firstStaff?.id;
    }

    if (!resolvedStaffId) {
      return NextResponse.json({ success: false, message: "Eligible staff profile not found" }, { status: 400 });
    }

    const leave = await prisma.leaveRequest.create({
      data: {
        staffId: resolvedStaffId,
        startDate: new Date(startDate),
        endDate: new Date(endDate),
        reason,
        status: "PENDING",
        tenantId,
      },
      include: {
        staff: {
          include: { user: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: leave,
      message: "Leave application submitted and queued for administrative approval!",
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to process leave request", error: String(error) },
      { status: 500 }
    );
  }
}
