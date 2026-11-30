import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const search = searchParams.get("search") || "";

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) {
      where.tenantId = tenantId;
    }
    if (search) {
      where.OR = [
        { admissionNumber: { contains: search, mode: "insensitive" } },
        { rollNumber: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
        { user: { email: { contains: search, mode: "insensitive" } } },
      ];
    }

    const students = await prisma.studentProfile.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        gradeLevel: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        parent: {
          select: {
            fatherName: true,
            fatherPhone: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: students,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch student records",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      name,
      email,
      phone,
      admissionNumber,
      rollNumber,
      gradeLevelId,
      sectionId,
      tenantId: rawTenantId,
      gender,
      dateOfBirth,
      bloodGroup,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    if (!name || !email) {
      return NextResponse.json(
        { success: false, message: "Name and email are required" },
        { status: 400 }
      );
    }

    // Auto-generate Admission Number & Roll Number if not provided
    const currentYear = new Date().getFullYear();
    const studentCount = await prisma.studentProfile.count({ where: { tenantId } });
    const autoAdmissionNumber = admissionNumber || `ADM-${currentYear}-${String(1001 + studentCount).padStart(4, "0")}`;
    const autoRollNumber = rollNumber || String(studentCount + 1).padStart(2, "0");

    // Resolve GradeLevel and Section if not valid CUIDs
    let resolvedGradeId = gradeLevelId;
    let resolvedSectionId = sectionId;

    if (!resolvedGradeId || resolvedGradeId === "class-10-id") {
      const firstGrade = await prisma.gradeLevel.findFirst({
        where: { tenantId },
        include: { sections: true },
      });
      if (firstGrade) {
        resolvedGradeId = firstGrade.id;
        if (!resolvedSectionId && firstGrade.sections.length > 0) {
          resolvedSectionId = firstGrade.sections[0].id;
        }
      }
    }

    if (!resolvedSectionId) {
      const firstSection = await prisma.section.findFirst({
        where: { tenantId },
      });
      resolvedSectionId = firstSection?.id;
    }

    if (!resolvedGradeId || !resolvedSectionId) {
      return NextResponse.json(
        { success: false, message: "Please configure at least one Class and Section in this school first" },
        { status: 400 }
      );
    }

    const student = await prisma.studentProfile.create({
      data: {
        admissionNumber: autoAdmissionNumber,
        rollNumber: autoRollNumber,
        gender: gender || "MALE",
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date("2010-01-01"),
        bloodGroup: bloodGroup || "O_POSITIVE",
        gradeLevel: { connect: { id: resolvedGradeId } },
        section: { connect: { id: resolvedSectionId } },
        tenant: { connect: { id: tenantId } },
        user: {
          create: {
            name,
            email: email.toLowerCase().trim(),
            phone: phone || null,
            role: "STUDENT",
            tenantId,
            passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W", // default password
          },
        },
      },
      include: {
        user: true,
        gradeLevel: true,
        section: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: student,
        message: `Student ${name} successfully enrolled!`,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to create student enrollment",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
