import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const sectionId = searchParams.get("sectionId");
    const teacherId = searchParams.get("teacherId");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (sectionId) where.sectionId = sectionId;
    if (teacherId) where.teacherId = teacherId;

    const routines = await prisma.classRoutine.findMany({
      where,
      include: {
        subject: true,
        section: { include: { gradeLevel: true } },
        teacher: { include: { user: { select: { name: true } } } },
        timeSlot: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: routines });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch timetable routines", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { dayOfWeek, sectionId, subjectId, teacherId, timeSlotId, classroom, roomNumber, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    if (!sectionId || !subjectId) {
      return NextResponse.json({ success: false, message: "sectionId and subjectId are required" }, { status: 400 });
    }

    let resolvedTeacherId = teacherId;
    if (!resolvedTeacherId) {
      const firstStaff = await prisma.staffProfile.findFirst({ where: { tenantId } });
      resolvedTeacherId = firstStaff?.id;
    }

    let resolvedSlotId = timeSlotId;
    if (!resolvedSlotId) {
      const firstSlot = await prisma.timeSlot.findFirst({ where: { tenantId } });
      resolvedSlotId = firstSlot?.id;
    }

    if (!resolvedSlotId) {
      const slot = await prisma.timeSlot.create({
        data: {
          periodNumber: 1,
          dayOfWeek: typeof dayOfWeek === "number" ? dayOfWeek : 0,
          startTime: "09:00",
          endTime: "09:45",
          tenantId,
        },
      });
      resolvedSlotId = slot.id;
    }

    const routine = await prisma.classRoutine.create({
      data: {
        sectionId,
        subjectId,
        teacherId: resolvedTeacherId,
        timeSlotId: resolvedSlotId,
        roomNumber: roomNumber || classroom || "Room 201",
        tenantId,
      },
      include: {
        subject: true,
        section: true,
        teacher: { include: { user: true } },
        timeSlot: true,
      },
    });

    return NextResponse.json({ success: true, data: routine, message: "Routine slot scheduled!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create routine slot", error: String(error) },
      { status: 500 }
    );
  }
}
