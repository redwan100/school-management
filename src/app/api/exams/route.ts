import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);
    const scope = await getCallerStudentScope(request, tenantId);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (scope.isScoped) {
      where.OR = [
        { isPublished: true },
        {
          reportCards: {
            some: {
              studentId: { in: scope.studentIds },
              isFinalized: true,
            },
          },
        },
      ];
    }

    const examGroups = await prisma.examGroup.findMany({
      where,
      include: {
        tenant: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            country: true,
          },
        },
        schedules: {
          ...(scope.isScoped ? { where: { gradeLevelId: { in: scope.gradeLevelIds } } } : {}),
          include: {
            subject: true,
            gradeLevel: true,
            marks: {
              ...(scope.isScoped ? { where: { studentId: { in: scope.studentIds } } } : {}),
              include: {
                student: {
                  include: {
                    user: { select: { name: true } },
                    gradeLevel: { select: { id: true, name: true, orderIndex: true } },
                    section: { select: { id: true, name: true } },
                  },
                },
              },
            },
          },
          orderBy: [{ gradeLevel: { orderIndex: "asc" } }, { examDate: "asc" }, { startTime: "asc" }],
        },
        reportCards: {
          ...(scope.isScoped
            ? { where: { studentId: { in: scope.studentIds }, isFinalized: true } }
            : {}),
          include: {
            student: { include: { user: { select: { name: true, email: true } } } },
          },
        },
        _count: { select: { reportCards: true } },
      },
      orderBy: { startDate: "desc" },
    });

    return NextResponse.json({ success: true, data: examGroups });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch examination records", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      type,
      name,
      academicYearId,
      startDate,
      endDate,
      studentId,
      examGroupId,
      tenantId: rawTenantId,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Generate Report Card
    if (type === "GENERATE_REPORT_CARD") {
      if (!examGroupId || !studentId) {
        return NextResponse.json({ success: false, message: "examGroupId and studentId required" }, { status: 400 });
      }

      const allMarks = await prisma.examMark.findMany({
        where: {
          studentId,
          examSchedule: { examGroupId },
        },
      });

      const totalMarks = allMarks.reduce((acc, curr) => acc + Number(curr.marksObtained), 0);
      const avgMarks = allMarks.length > 0 ? totalMarks / allMarks.length : 85;
      const gpa = avgMarks >= 80 ? 5.0 : avgMarks >= 70 ? 4.0 : avgMarks >= 60 ? 3.5 : 3.0;
      const grade = gpa === 5.0 ? "A+" : gpa >= 4.0 ? "A" : "B";

      const report = await prisma.reportCard.upsert({
        where: {
          examGroupId_studentId: { examGroupId, studentId },
        },
        update: {
          totalMarks,
          gpa,
          letterGrade: grade,
          remarks: "Passed with outstanding academic merit.",
        },
        create: {
          examGroupId,
          studentId,
          totalMarks,
          gpa,
          letterGrade: grade,
          remarks: "Passed with outstanding academic merit.",
          tenantId,
        },
      });

      return NextResponse.json({ success: true, data: report, message: "Report Card generated!" });
    }

    // 2. Class-Wise Bulk Exam Routine Create / Upsert
    if (type === "CREATE_CLASS_ROUTINE") {
      const callerRole = String(request.headers.get("x-user-role") || "").toUpperCase();
      if (callerRole === "STUDENT" || callerRole === "PARENT") {
        return NextResponse.json(
          { success: false, message: "Only faculty and administrators can create exam routines." },
          { status: 403 }
        );
      }

      const { gradeLevelId, items } = body;
      if (!examGroupId || !gradeLevelId || !Array.isArray(items) || items.length === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Exam session, class, and at least one subject schedule row are required.",
          },
          { status: 400 }
        );
      }

      const validItems = items.filter((item: any) => item?.subjectId && item?.examDate);

      if (validItems.length === 0) {
        return NextResponse.json(
          {
            success: false,
            message: "Each selected subject must have a valid exam date.",
          },
          { status: 400 }
        );
      }

      const toExamDate = (raw: unknown): Date => {
        const str = String(raw || "").trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
          return new Date(`${str}T00:00:00.000Z`);
        }
        return new Date(str);
      };

      for (const item of validItems) {
        if (Number.isNaN(toExamDate(item.examDate).getTime())) {
          return NextResponse.json(
            {
              success: false,
              message: `Invalid exam date provided ("${item.examDate}").`,
            },
            { status: 400 }
          );
        }
      }

      const grade = await prisma.gradeLevel.findUnique({
        where: { id: gradeLevelId },
        select: { id: true, name: true },
      });

      const savedSchedules = await prisma.$transaction(
        validItems.map((item: any) => {
          const parsedDate = toExamDate(item.examDate);
          const cleanDuration = Number(item.durationMinutes) || 120;
          const cleanTotal = Number(item.totalMarks) || 100;
          const cleanPass = Number.isFinite(Number(item.passMarks)) ? Number(item.passMarks) : 33;
          const cleanRoom = item.roomNumber ? String(item.roomNumber).trim() : null;
          const cleanNotes = item.instructions ? String(item.instructions).trim() : null;
          const cleanStartTime = String(item.startTime || "10:00 AM").trim();

          return prisma.examSchedule.upsert({
            where: {
              examGroupId_gradeLevelId_subjectId: {
                examGroupId,
                gradeLevelId,
                subjectId: item.subjectId,
              },
            },
            update: {
              examDate: parsedDate,
              startTime: cleanStartTime,
              durationMinutes: cleanDuration,
              roomNumber: cleanRoom,
              instructions: cleanNotes,
              totalMarks: cleanTotal,
              passMarks: cleanPass,
            },
            create: {
              examGroupId,
              gradeLevelId,
              subjectId: item.subjectId,
              examDate: parsedDate,
              startTime: cleanStartTime,
              durationMinutes: cleanDuration,
              roomNumber: cleanRoom,
              instructions: cleanNotes,
              totalMarks: cleanTotal,
              passMarks: cleanPass,
              tenantId,
            },
            include: {
              subject: true,
              gradeLevel: true,
            },
          });
        })
      );

      return NextResponse.json(
        {
          success: true,
          data: savedSchedules,
          message: `Saved ${grade?.name || "Class"} exam routine (${savedSchedules.length} subject${savedSchedules.length === 1 ? "" : "s"})!`,
        },
        { status: 201 }
      );
    }

    // 3. Create Single Exam Schedule (Subject paper for an Exam Session + Class)
    if (type === "CREATE_SCHEDULE") {
      const {
        gradeLevelId,
        subjectId,
        examDate,
        startTime,
        durationMinutes,
        roomNumber,
        instructions,
        totalMarks,
        passMarks,
      } = body;

      if (!examGroupId || !gradeLevelId || !subjectId || !examDate) {
        return NextResponse.json(
          {
            success: false,
            message: "Exam session, class, subject, and exam date are required.",
          },
          { status: 400 }
        );
      }

      const existingSchedule = await prisma.examSchedule.findUnique({
        where: {
          examGroupId_gradeLevelId_subjectId: {
            examGroupId,
            gradeLevelId,
            subjectId,
          },
        },
      });

      if (existingSchedule) {
        return NextResponse.json(
          {
            success: false,
            message: "A schedule for this class and subject already exists in the selected exam session.",
          },
          { status: 409 }
        );
      }

      const schedule = await prisma.examSchedule.create({
        data: {
          examGroupId,
          gradeLevelId,
          subjectId,
          examDate: new Date(examDate),
          startTime: String(startTime || "10:00 AM").trim(),
          durationMinutes: Number(durationMinutes) || 120,
          roomNumber: roomNumber ? String(roomNumber).trim() : null,
          instructions: instructions ? String(instructions).trim() : null,
          totalMarks: Number(totalMarks) || 100,
          passMarks: Number(passMarks) || 33,
          tenantId,
        },
        include: {
          subject: true,
          gradeLevel: true,
        },
      });

      return NextResponse.json(
        {
          success: true,
          data: schedule,
          message: `Scheduled ${schedule.subject?.name || "subject"} for ${schedule.gradeLevel?.name || "class"}!`,
        },
        { status: 201 }
      );
    }

    // 3. Default: Create Exam Group
    const { isPublished } = body;
    if (!name || !String(name).trim()) {
      return NextResponse.json({ success: false, message: "Exam name is required" }, { status: 400 });
    }

    const cleanName = String(name).trim();
    const duplicate = await prisma.examGroup.findFirst({
      where: {
        tenantId,
        name: { equals: cleanName, mode: "insensitive" },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        { success: false, message: `Exam "${cleanName}" already exists.` },
        { status: 409 }
      );
    }

    let resolvedYearId = academicYearId;
    if (!resolvedYearId) {
      const firstYear = await prisma.academicYear.findFirst({
        where: { tenantId },
        orderBy: { startDate: "desc" },
      });
      if (firstYear) {
        resolvedYearId = firstYear.id;
      } else {
        const yearNow = new Date().getFullYear();
        const createdYear = await prisma.academicYear.create({
          data: {
            name: `${yearNow}-${yearNow + 1}`,
            startDate: new Date(`${yearNow}-01-01`),
            endDate: new Date(`${yearNow}-12-31`),
            isCurrent: true,
            tenantId,
          },
        });
        resolvedYearId = createdYear.id;
      }
    }

    const examGroup = await prisma.examGroup.create({
      data: {
        name: cleanName,
        academicYearId: resolvedYearId,
        startDate: startDate ? new Date(startDate) : new Date(),
        endDate: endDate ? new Date(endDate) : new Date(Date.now() + 7 * 86400000),
        isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
        tenantId,
      },
    });

    return NextResponse.json(
      { success: true, data: examGroup, message: `Exam "${cleanName}" created successfully!` },
      { status: 201 }
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error("POST /api/exams error:", error);
    return NextResponse.json(
      { success: false, message: `Failed to process exam operation: ${errMsg}`, error: errMsg },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { type, id } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: "Record id is required" }, { status: 400 });
    }

    if (type === "UPDATE_SCHEDULE") {
      const { examDate, startTime, durationMinutes, roomNumber, instructions, totalMarks, passMarks } = body;
      const updated = await prisma.examSchedule.update({
        where: { id },
        data: {
          ...(examDate ? { examDate: new Date(examDate) } : {}),
          ...(startTime !== undefined ? { startTime: String(startTime).trim() } : {}),
          ...(durationMinutes !== undefined ? { durationMinutes: Number(durationMinutes) || 120 } : {}),
          ...(roomNumber !== undefined ? { roomNumber: roomNumber ? String(roomNumber).trim() : null } : {}),
          ...(instructions !== undefined ? { instructions: instructions ? String(instructions).trim() : null } : {}),
          ...(totalMarks !== undefined ? { totalMarks: Number(totalMarks) || 100 } : {}),
          ...(passMarks !== undefined ? { passMarks: Number(passMarks) || 33 } : {}),
        },
        include: { subject: true, gradeLevel: true },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: `Updated exam schedule for ${updated.subject?.name || "subject"}!`,
      });
    }

    // Default: Update Exam Group
    const { name, startDate, endDate, isPublished } = body;
    const updatedGroup = await prisma.examGroup.update({
      where: { id },
      data: {
        ...(name?.trim() ? { name: name.trim() } : {}),
        ...(startDate ? { startDate: new Date(startDate) } : {}),
        ...(endDate ? { endDate: new Date(endDate) } : {}),
        ...(isPublished !== undefined ? { isPublished: Boolean(isPublished) } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      data: updatedGroup,
      message: `Updated exam session "${updatedGroup.name}"!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update examination record", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const type = searchParams.get("type") || "schedule";
    const examGroupId = searchParams.get("examGroupId");
    const gradeLevelId = searchParams.get("gradeLevelId");

    const callerRole = String(request.headers.get("x-user-role") || "").toUpperCase();
    if (callerRole === "STUDENT" || callerRole === "PARENT") {
      return NextResponse.json(
        { success: false, message: "Only faculty and administrators can delete exam routines." },
        { status: 403 }
      );
    }

    if (type === "class_routine") {
      if (!examGroupId || !gradeLevelId) {
        return NextResponse.json(
          { success: false, message: "examGroupId and gradeLevelId are required" },
          { status: 400 }
        );
      }

      const deleted = await prisma.examSchedule.deleteMany({
        where: { examGroupId, gradeLevelId },
      });

      return NextResponse.json({
        success: true,
        message: `Deleted ${deleted.count} paper schedule(s) for this class routine!`,
      });
    }

    if (!id) {
      return NextResponse.json({ success: false, message: "Record id is required" }, { status: 400 });
    }

    if (type === "group") {
      await prisma.examGroup.delete({ where: { id } });
      return NextResponse.json({
        success: true,
        message: "Exam session and its schedules deleted successfully!",
      });
    }

    await prisma.examSchedule.delete({ where: { id } });
    return NextResponse.json({
      success: true,
      message: "Exam schedule deleted successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete examination record", error: String(error) },
      { status: 500 }
    );
  }
}
