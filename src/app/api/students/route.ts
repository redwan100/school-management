import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import { computeNextClassRoll } from "@/utils/rollNumber";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const search = searchParams.get("search") || "";
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");

    const isPaginated = pageParam !== null || limitParam !== null;
    const rawPage = pageParam ? parseInt(pageParam, 10) : 1;
    const rawLimit = limitParam ? parseInt(limitParam, 10) : 8;
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 8;
    let page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;

    const tenantId = await resolveTenantId(tenantParam);
    const scope = await getCallerStudentScope(request, tenantId);

    const where: any = {};
    if (tenantId) {
      where.tenantId = tenantId;
    }
    if (scope.isScoped) {
      where.id = { in: scope.studentIds };
    }
    if (search) {
      where.OR = [
        { admissionNumber: { contains: search, mode: "insensitive" } },
        { rollNumber: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
        { user: { email: { contains: search, mode: "insensitive" } } },
      ];
    }

    const studentInclude = {
      user: { select: { id: true, name: true, email: true, phone: true } },
      gradeLevel: { select: { id: true, name: true, orderIndex: true } },
      section: { select: { id: true, name: true } },
      parent: {
        select: {
          id: true,
          fatherName: true,
          motherName: true,
          fatherPhone: true,
          guardianPhone: true,
          residentialAddress: true,
        },
      },
    };

    if (!isPaginated) {
      const students = await prisma.studentProfile.findMany({
        where,
        include: studentInclude,
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        success: true,
        data: students,
        pagination: {
          page: 1,
          limit: students.length || 1,
          total: students.length,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      });
    }

    const total = await prisma.studentProfile.count({ where });
    const totalPages = Math.max(1, Math.ceil(total / limit));
    if (page > totalPages) {
      page = totalPages;
    }
    const skip = (page - 1) * limit;

    const students = await prisma.studentProfile.findMany({
      where,
      include: studentInclude,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    });

    return NextResponse.json({
      success: true,
      data: students,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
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
      firstName,
      lastName,
      name,
      email,
      phone,
      fatherName,
      motherName,
      fatherPhone,
      admissionNumber,
      rollNumber,
      gradeLevelId,
      sectionId,
      tenantId: rawTenantId,
      gender,
      dateOfBirth,
      bloodGroup,
      religion,
      village,
      city,
      district,
      postalCode,
      address,
    } = body;

    const resolvedAddress =
      address?.trim() ||
      [
        village?.trim(),
        city?.trim(),
        district?.trim(),
        postalCode?.trim() ? `Post: ${postalCode.trim()}` : "",
      ]
        .filter(Boolean)
        .join(", ");

    const tenantId = await resolveTenantId(rawTenantId);
    const fullName = (name || [firstName, lastName].filter(Boolean).join(" ")).trim();

    if (!fullName || !email) {
      return NextResponse.json(
        { success: false, message: "First/Last name and email are required" },
        { status: 400 }
      );
    }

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

    // Auto-generate Admission Number (institution-wide) & Class-wise Roll Number if not provided
    const currentYear = new Date().getFullYear();
    const studentCount = await prisma.studentProfile.count({ where: { tenantId } });
    const autoAdmissionNumber =
      admissionNumber || `ADM-${currentYear}-${String(1001 + studentCount).padStart(4, "0")}`;

    let autoRollNumber = rollNumber?.trim();
    if (!autoRollNumber) {
      const classStudents = await prisma.studentProfile.findMany({
        where: { tenantId, gradeLevelId: resolvedGradeId },
        select: { rollNumber: true },
      });
      autoRollNumber = computeNextClassRoll(classStudents);
    }

    // Create ParentProfile if father/mother info is provided
    let createdParentId: string | undefined;
    if (fatherName || motherName || fatherPhone) {
      const parentEmail = `parent.${autoAdmissionNumber.toLowerCase()}.${Date.now()}@ideal.edu`;
      const parentUser = await prisma.user.create({
        data: {
          name: fatherName || motherName || `${fullName}'s Guardian`,
          email: parentEmail,
          phone: fatherPhone || phone || null,
          role: "PARENT",
          tenantId,
          passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
          parentProfile: {
            create: {
              tenantId,
              fatherName: fatherName || null,
              motherName: motherName || null,
              fatherPhone: fatherPhone || phone || null,
              guardianName: fatherName || motherName || null,
              guardianPhone: fatherPhone || phone || null,
              residentialAddress: resolvedAddress || null,
            },
          },
        },
        include: { parentProfile: true },
      });
      createdParentId = parentUser.parentProfile?.id;
    }

    const student = await prisma.studentProfile.create({
      data: {
        admissionNumber: autoAdmissionNumber,
        rollNumber: autoRollNumber,
        gender: gender || "MALE",
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date("2012-01-01"),
        bloodGroup: bloodGroup || "O_POSITIVE",
        religion: religion || null,
        address: resolvedAddress || null,
        gradeLevel: { connect: { id: resolvedGradeId } },
        section: { connect: { id: resolvedSectionId } },
        tenant: { connect: { id: tenantId } },
        ...(createdParentId ? { parent: { connect: { id: createdParentId } } } : {}),
        user: {
          create: {
            name: fullName,
            email: email.toLowerCase().trim(),
            phone: phone || fatherPhone || null,
            role: "STUDENT",
            tenantId,
            passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
          },
        },
      },
      include: {
        user: true,
        gradeLevel: true,
        section: true,
        parent: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: student,
        message: `Student ${fullName} successfully enrolled!`,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to enroll student",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
