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

    const classes = await prisma.gradeLevel.findMany({
      where: {
        tenantId,
        ...(scope.isScoped ? { id: { in: scope.gradeLevelIds } } : {}),
      },
      include: {
        sections: {
          ...(scope.isScoped ? { where: { id: { in: scope.sectionIds } } } : {}),
          include: {
            classTeacher: {
              include: { user: { select: { name: true } } },
            },
            _count: { select: { students: true } },
          },
          orderBy: { name: "asc" },
        },
        subjects: {
          orderBy: { name: "asc" },
        },
        _count: { select: { students: true, sections: true, subjects: true } },
      },
      orderBy: { orderIndex: "asc" },
    });

    return NextResponse.json({ success: true, data: classes });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch classes", error: String(error) },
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
      orderIndex,
      gradeLevelId,
      capacity,
      sectionName,
      code,
      isOptional,
      tenantId: rawTenantId,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Create Section
    if (type === "SECTION") {
      if (!name || !gradeLevelId) {
        return NextResponse.json(
          { success: false, message: "name and gradeLevelId are required" },
          { status: 400 }
        );
      }

      const section = await prisma.section.create({
        data: {
          name: String(name).trim(),
          capacity: capacity ? Number(capacity) : 40,
          gradeLevelId,
          tenantId,
        },
      });

      return NextResponse.json(
        { success: true, data: section, message: "Section created successfully!" },
        { status: 201 }
      );
    }

    // 2. Create Subject under a Class
    if (type === "SUBJECT") {
      const cleanName = String(name || "").trim();
      const cleanCode = String(code || "").trim().toUpperCase();

      if (!cleanName || !cleanCode) {
        return NextResponse.json(
          { success: false, message: "Subject name and code are required" },
          { status: 400 }
        );
      }

      let resolvedGradeId = gradeLevelId;
      if (!resolvedGradeId) {
        const firstGrade = await prisma.gradeLevel.findFirst({ where: { tenantId } });
        resolvedGradeId = firstGrade?.id;
      }

      if (!resolvedGradeId) {
        return NextResponse.json(
          { success: false, message: "Please create a Class before creating subjects" },
          { status: 400 }
        );
      }

      const existingSubject = await prisma.subject.findFirst({
        where: {
          tenantId,
          gradeLevelId: resolvedGradeId,
          OR: [
            { code: { equals: cleanCode, mode: "insensitive" } },
            { name: { equals: cleanName, mode: "insensitive" } },
          ],
        },
      });

      if (existingSubject) {
        return NextResponse.json(
          {
            success: false,
            message: `Subject "${existingSubject.name}" (${existingSubject.code}) already exists in this class.`,
          },
          { status: 409 }
        );
      }

      const subject = await prisma.subject.create({
        data: {
          name: cleanName,
          code: cleanCode,
          isOptional: Boolean(isOptional),
          gradeLevelId: resolvedGradeId,
          tenantId,
        },
      });

      return NextResponse.json(
        { success: true, data: subject, message: `Subject "${cleanName}" created successfully!` },
        { status: 201 }
      );
    }

    // 3. Default: Create GradeLevel (Class)
    const cleanClassName = String(name || "").trim();
    if (!cleanClassName) {
      return NextResponse.json(
        { success: false, message: "Class name is required" },
        { status: 400 }
      );
    }

    const existingClass = await prisma.gradeLevel.findFirst({
      where: {
        tenantId,
        name: { equals: cleanClassName, mode: "insensitive" },
      },
    });

    if (existingClass) {
      return NextResponse.json(
        { success: false, message: `Class "${cleanClassName}" already exists.` },
        { status: 409 }
      );
    }

    const gradeLevel = await prisma.gradeLevel.create({
      data: {
        name: cleanClassName,
        orderIndex: orderIndex ? Number(orderIndex) : 1,
        tenantId,
        sections: {
          create: {
            name: sectionName?.trim() || "Section A",
            capacity: capacity ? Number(capacity) : 40,
            tenantId,
          },
        },
      },
      include: { sections: true, subjects: true },
    });

    return NextResponse.json(
      { success: true, data: gradeLevel, message: `Class "${cleanClassName}" created successfully!` },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create academic entity", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { type, id, name, code, isOptional, orderIndex, gradeLevelId } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID is required for update" },
        { status: 400 }
      );
    }

    if (type === "SUBJECT") {
      const existing = await prisma.subject.findUnique({ where: { id } });
      if (!existing) {
        return NextResponse.json(
          { success: false, message: "Subject not found" },
          { status: 404 }
        );
      }

      const cleanName = name !== undefined ? String(name).trim() : existing.name;
      const cleanCode = code !== undefined ? String(code).trim().toUpperCase() : existing.code;
      const targetGradeId = gradeLevelId || existing.gradeLevelId;

      if (!cleanName || !cleanCode) {
        return NextResponse.json(
          { success: false, message: "Subject name and code cannot be empty" },
          { status: 400 }
        );
      }

      const duplicate = await prisma.subject.findFirst({
        where: {
          id: { not: id },
          tenantId: existing.tenantId,
          gradeLevelId: targetGradeId,
          OR: [
            { code: { equals: cleanCode, mode: "insensitive" } },
            { name: { equals: cleanName, mode: "insensitive" } },
          ],
        },
      });

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            message: `Another subject "${duplicate.name}" (${duplicate.code}) already exists in this class.`,
          },
          { status: 409 }
        );
      }

      const updated = await prisma.subject.update({
        where: { id },
        data: {
          name: cleanName,
          code: cleanCode,
          gradeLevelId: targetGradeId,
          ...(isOptional !== undefined ? { isOptional: Boolean(isOptional) } : {}),
        },
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: `Subject "${cleanName}" updated successfully!`,
      });
    }

    // Default: Update GradeLevel (Class)
    const existingClass = await prisma.gradeLevel.findUnique({ where: { id } });
    if (!existingClass) {
      return NextResponse.json({ success: false, message: "Class not found" }, { status: 404 });
    }

    const updatedClass = await prisma.gradeLevel.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name: String(name).trim() } : {}),
        ...(orderIndex !== undefined ? { orderIndex: Number(orderIndex) } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      data: updatedClass,
      message: `Class "${updatedClass.name}" updated successfully!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update academic entity", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let type = searchParams.get("type");
    let id = searchParams.get("id");

    if (!id) {
      try {
        const body = await request.json();
        id = body?.id;
        type = type || body?.type;
      } catch {
        // Ignore empty body
      }
    }

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID is required for deletion" },
        { status: 400 }
      );
    }

    if (type === "SUBJECT") {
      await prisma.subject.delete({ where: { id } });
      return NextResponse.json({
        success: true,
        message: "Subject deleted successfully!",
      });
    }

    if (type === "SECTION") {
      const studentCount = await prisma.studentProfile.count({ where: { sectionId: id } });
      if (studentCount > 0) {
        return NextResponse.json(
          {
            success: false,
            message: `Cannot delete section: ${studentCount} student(s) are currently enrolled.`,
          },
          { status: 409 }
        );
      }
      await prisma.section.delete({ where: { id } });
      return NextResponse.json({
        success: true,
        message: "Section deleted successfully!",
      });
    }

    // Default: Delete GradeLevel (Class)
    const enrolledStudents = await prisma.studentProfile.count({ where: { gradeLevelId: id } });
    if (enrolledStudents > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot delete class: ${enrolledStudents} student(s) are currently enrolled in this class.`,
        },
        { status: 409 }
      );
    }

    await prisma.gradeLevel.delete({ where: { id } });
    return NextResponse.json({
      success: true,
      message: "Class deleted successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete academic entity", error: String(error) },
      { status: 500 }
    );
  }
}
