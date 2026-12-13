import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const studentId = searchParams.get("studentId");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;

    if (studentId) {
      const marks = await prisma.examMark.findMany({
        where: { studentId, ...(tenantId ? { tenantId } : {}) },
        include: {
          examSchedule: {
            include: { subject: true, examGroup: true },
          },
        },
      });

      const reportCards = await prisma.reportCard.findMany({
        where: { studentId, ...(tenantId ? { tenantId } : {}) },
        include: { examGroup: true },
      });

      return NextResponse.json({ success: true, marks, reportCards });
    }

    const examGroups = await prisma.examGroup.findMany({
      where,
      include: {
        schedules: {
          include: {
            subject: true,
            gradeLevel: true,
            marks: {
              include: {
                student: {
                  include: {
                    user: { select: { name: true } },
                    gradeLevel: { select: { id: true, name: true } },
                    section: { select: { id: true, name: true } },
                  },
                },
              },
            },
          },
          orderBy: [{ gradeLevel: { orderIndex: "asc" } }, { examDate: "asc" }],
        },
        reportCards: {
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
      examScheduleId,
      studentId,
      marksObtained,
      gradeLetter,
      gradePoint,
      examGroupId,
      tenantId: rawTenantId,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Record marks
    if (type === "MARKS_ENTRY") {
      if (!examScheduleId || !studentId || marksObtained === undefined) {
        return NextResponse.json({ success: false, message: "Schedule, Student, and Marks are required" }, { status: 400 });
      }

      const mark = await prisma.examMark.upsert({
        where: {
          examScheduleId_studentId: { examScheduleId, studentId },
        },
        update: {
          marksObtained: Number(marksObtained),
          gradeLetter: gradeLetter || "A+",
          gradePoint: gradePoint ? Number(gradePoint) : 5.0,
        },
        create: {
          examScheduleId,
          studentId,
          marksObtained: Number(marksObtained),
          gradeLetter: gradeLetter || "A+",
          gradePoint: gradePoint ? Number(gradePoint) : 5.0,
          tenantId,
        },
      });

      return NextResponse.json({ success: true, data: mark, message: "Mark recorded successfully!" });
    }

    // 2. Generate Report Card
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
    return NextResponse.json(
      { success: false, message: "Failed to process exam operation", error: String(error) },
      { status: 500 }
    );
  }
}
