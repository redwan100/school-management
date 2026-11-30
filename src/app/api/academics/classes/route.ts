import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);

    const classes = await prisma.gradeLevel.findMany({
      where: { tenantId },
      include: {
        sections: {
          include: {
            classTeacher: {
              include: { user: { select: { name: true } } },
            },
            _count: { select: { students: true } },
          },
        },
        subjects: true,
        _count: { select: { students: true, sections: true } },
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
    const { type, name, orderIndex, gradeLevelId, capacity, sectionName, code, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Create Section
    if (type === "SECTION") {
      if (!name || !gradeLevelId) {
        return NextResponse.json({ success: false, message: "name and gradeLevelId are required" }, { status: 400 });
      }

      const section = await prisma.section.create({
        data: {
          name,
          capacity: capacity ? Number(capacity) : 40,
          gradeLevelId,
          tenantId,
        },
      });

      return NextResponse.json({ success: true, data: section, message: "Section created successfully!" }, { status: 201 });
    }

    // 2. Create Subject
    if (type === "SUBJECT") {
      if (!name || !code) {
        return NextResponse.json({ success: false, message: "name and code are required" }, { status: 400 });
      }

      let resolvedGradeId = gradeLevelId;
      if (!resolvedGradeId) {
        const firstGrade = await prisma.gradeLevel.findFirst({ where: { tenantId } });
        resolvedGradeId = firstGrade?.id;
      }

      if (!resolvedGradeId) {
        return NextResponse.json({ success: false, message: "Please create a Class before creating subjects" }, { status: 400 });
      }

      const subject = await prisma.subject.create({
        data: {
          name,
          code,
          gradeLevelId: resolvedGradeId,
          tenantId,
        },
      });

      return NextResponse.json({ success: true, data: subject, message: "Subject created successfully!" }, { status: 201 });
    }

    // 3. Default: Create GradeLevel (Class)
    if (!name) {
      return NextResponse.json({ success: false, message: "Class name is required" }, { status: 400 });
    }

    const gradeLevel = await prisma.gradeLevel.create({
      data: {
        name,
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
      include: { sections: true },
    });

    return NextResponse.json({ success: true, data: gradeLevel, message: "Class created successfully!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create academic entity", error: String(error) },
      { status: 500 }
    );
  }
}
