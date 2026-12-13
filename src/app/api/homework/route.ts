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

    const homeworkList = await prisma.homework.findMany({
      where,
      include: {
        subject: true,
        section: { include: { gradeLevel: true } },
        teacher: { include: { user: { select: { name: true } } } },
        submissions: {
          ...(scope.isScoped ? { where: { studentId: { in: scope.studentIds } } } : {}),
          include: {
            student: {
              include: { user: { select: { name: true, email: true } } },
            },
          },
        },
        _count: { select: { submissions: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: homeworkList });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch homework", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      type,
      homeworkId,
      studentId,
      content,
      title,
      description,
      dueDate,
      sectionId,
      subjectId,
      teacherId,
      tenantId: rawTenantId,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Submit homework by student
    if (type === "SUBMIT") {
      let resolvedStudentId = studentId;
      if (!resolvedStudentId) {
        const firstStudent = await prisma.studentProfile.findFirst({
          where: { tenantId },
        });
        resolvedStudentId = firstStudent?.id;
      }

      if (!homeworkId || !resolvedStudentId) {
        return NextResponse.json({ success: false, message: "homeworkId and studentId required" }, { status: 400 });
      }

      const submission = await prisma.homeworkSubmission.upsert({
        where: {
          homeworkId_studentId: { homeworkId, studentId: resolvedStudentId },
        },
        update: {
          content: content || "Completed submission work attached.",
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
        create: {
          homeworkId,
          studentId: resolvedStudentId,
          content: content || "Completed submission work attached.",
          status: "SUBMITTED",
          tenantId,
        },
      });

      return NextResponse.json({ success: true, data: submission, message: "Homework successfully submitted!" });
    }

    // 2. Assign new homework by teacher/admin
    if (!title) {
      return NextResponse.json({ success: false, message: "Title is required" }, { status: 400 });
    }

    // Auto-resolve section, subject, and teacher if missing
    let resolvedSectionId = sectionId;
    let resolvedSubjectId = subjectId;
    let resolvedTeacherId = teacherId;

    if (!resolvedSectionId) {
      const firstSection = await prisma.section.findFirst({ where: { tenantId } });
      resolvedSectionId = firstSection?.id;
    }

    if (!resolvedSubjectId) {
      const firstSubject = await prisma.subject.findFirst({ where: { tenantId } });
      resolvedSubjectId = firstSubject?.id;
    }

    if (!resolvedTeacherId) {
      const firstStaff = await prisma.staffProfile.findFirst({ where: { tenantId } });
      resolvedTeacherId = firstStaff?.id;
    }

    if (!resolvedSectionId || !resolvedSubjectId || !resolvedTeacherId) {
      return NextResponse.json(
        { success: false, message: "Please configure Class Section, Subject, and Teacher first." },
        { status: 400 }
      );
    }

    const homework = await prisma.homework.create({
      data: {
        title,
        description: description || "",
        dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 2 * 86400000),
        sectionId: resolvedSectionId,
        subjectId: resolvedSubjectId,
        teacherId: resolvedTeacherId,
        tenantId,
      },
      include: {
        subject: true,
        section: true,
      },
    });

    return NextResponse.json({ success: true, data: homework, message: "Homework successfully broadcasted!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to process homework", error: String(error) },
      { status: 500 }
    );
  }
}
