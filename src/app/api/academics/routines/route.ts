import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const sectionId = searchParams.get("sectionId");
    const teacherId = searchParams.get("teacherId");

    const tenantId = await resolveTenantId(tenantParam);
    const scope = await getCallerStudentScope(request, tenantId);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (sectionId) where.sectionId = sectionId;
    if (teacherId) where.teacherId = teacherId;
    if (scope.isScoped) {
      where.sectionId = { in: scope.sectionIds };
    }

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
    const {
      dayOfWeek,
      periodNumber,
      startTime,
      endTime,
      sectionId,
      subjectId,
      teacherId,
      timeSlotId,
      classroom,
      roomNumber,
      tenantId: rawTenantId,
    } = body;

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
    if (startTime && endTime) {
      // Find or create exact timeSlot matching dayOfWeek and start/end time
      const day = typeof dayOfWeek === "number" ? dayOfWeek : 0;
      const period = periodNumber ? Number(periodNumber) : 1;
      const existingSlot = await prisma.timeSlot.findFirst({
        where: {
          tenantId,
          dayOfWeek: day,
          startTime,
          endTime,
        },
      });

      if (existingSlot) {
        resolvedSlotId = existingSlot.id;
      } else {
        const slot = await prisma.timeSlot.create({
          data: {
            dayOfWeek: day,
            periodNumber: period,
            startTime,
            endTime,
            tenantId,
          },
        });
        resolvedSlotId = slot.id;
      }
    } else if (!resolvedSlotId) {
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

    // Upsert or create routine to avoid unique constraint collision
    const existing = await prisma.classRoutine.findUnique({
      where: {
        sectionId_timeSlotId: {
          sectionId,
          timeSlotId: resolvedSlotId,
        },
      },
    });

    let routine;
    if (existing) {
      routine = await prisma.classRoutine.update({
        where: { id: existing.id },
        data: {
          subjectId,
          teacherId: resolvedTeacherId,
          roomNumber: roomNumber || classroom || "Room 101",
        },
        include: {
          subject: true,
          section: { include: { gradeLevel: true } },
          teacher: { include: { user: true } },
          timeSlot: true,
        },
      });
    } else {
      routine = await prisma.classRoutine.create({
        data: {
          sectionId,
          subjectId,
          teacherId: resolvedTeacherId,
          timeSlotId: resolvedSlotId,
          roomNumber: roomNumber || classroom || "Room 101",
          tenantId,
        },
        include: {
          subject: true,
          section: { include: { gradeLevel: true } },
          teacher: { include: { user: true } },
          timeSlot: true,
        },
      });
    }

    return NextResponse.json({ success: true, data: routine, message: "Class period routine scheduled successfully!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create routine slot", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, message: "Routine ID is required for deletion" }, { status: 400 });
    }

    await prisma.classRoutine.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Routine period removed successfully" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete routine period", error: String(error) },
      { status: 500 }
    );
  }
}
