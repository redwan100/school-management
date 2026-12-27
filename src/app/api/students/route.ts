import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { resolveTenantId } from "@/lib/tenantHelper";
import { getCallerStudentScope } from "@/lib/student-scope";
import { computeNextClassRoll } from "@/utils/rollNumber";
import { sendStudentAdmissionEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const search = searchParams.get("search") || "";
    const gradeLevelId = searchParams.get("gradeLevelId")?.trim() || "";
    const nameFilter = searchParams.get("name")?.trim() || "";
    const pageParam = searchParams.get("page");
    const limitParam = searchParams.get("limit");

    const isPaginated = pageParam !== null || limitParam !== null;
    const rawPage = pageParam ? parseInt(pageParam, 10) : 1;
    const rawLimit = limitParam ? parseInt(limitParam, 10) : 10;
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 10;
    let page = Number.isFinite(rawPage) ? Math.max(1, rawPage) : 1;

    const tenantId = await resolveTenantId(tenantParam);
    const scope = await getCallerStudentScope(request, tenantId);

    const baseWhere: any = {};
    if (tenantId) {
      baseWhere.tenantId = tenantId;
    }
    if (scope.isScoped) {
      baseWhere.id = { in: scope.studentIds };
    }

    const andConditions: any[] = [];
    if (gradeLevelId && gradeLevelId !== "ALL") {
      andConditions.push({ gradeLevelId });
    }
    if (nameFilter) {
      andConditions.push({
        user: { name: { contains: nameFilter, mode: "insensitive" } },
      });
    }
    if (search) {
      andConditions.push({
        OR: [
          { admissionNumber: { contains: search, mode: "insensitive" } },
          { rollNumber: { contains: search, mode: "insensitive" } },
          { user: { name: { contains: search, mode: "insensitive" } } },
          { user: { email: { contains: search, mode: "insensitive" } } },
        ],
      });
    }

    const where: any =
      andConditions.length > 0 ? { ...baseWhere, AND: andConditions } : baseWhere;

    const studentInclude = {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          avatarUrl: true,
          isActive: true,
          isDefaultPassword: true,
          documents: {
            orderBy: { createdAt: "desc" as const },
          },
        },
      },
      gradeLevel: { select: { id: true, name: true, orderIndex: true } },
      section: { select: { id: true, name: true } },
      parent: {
        select: {
          id: true,
          fatherName: true,
          motherName: true,
          fatherPhone: true,
          fatherOccupation: true,
          motherPhone: true,
          motherOccupation: true,
          guardianName: true,
          guardianPhone: true,
          guardianRelation: true,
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
        summary: {
          totalEnrolled: students.length,
          class10Count: students.filter((s) => s.gradeLevel?.name?.includes("10")).length,
          activeClassCount: new Set(students.map((s) => s.gradeLevelId).filter(Boolean)).size,
        },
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

    const [total, allSummaryRows] = await Promise.all([
      prisma.studentProfile.count({ where }),
      prisma.studentProfile.findMany({
        where: baseWhere,
        select: {
          gradeLevelId: true,
          gradeLevel: { select: { name: true } },
        },
      }),
    ]);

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
      summary: {
        totalEnrolled: allSummaryRows.length,
        class10Count: allSummaryRows.filter((s) => s.gradeLevel?.name?.includes("10")).length,
        activeClassCount: new Set(allSummaryRows.map((s) => s.gradeLevelId).filter(Boolean)).size,
      },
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
      fatherOccupation,
      motherPhone,
      motherOccupation,
      guardianName,
      guardianPhone,
      guardianRelation,
      admissionNumber,
      rollNumber,
      admissionDate,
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
      isActive,
      avatarUrl,
      documents,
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

    const defaultStudentPasswordHash = await hashPassword("student123");

    // Create ParentProfile if father/mother/guardian info is provided
    let createdParentId: string | undefined;
    if (
      fatherName ||
      motherName ||
      fatherPhone ||
      motherPhone ||
      guardianName ||
      guardianPhone
    ) {
      const parentEmail = `parent.${autoAdmissionNumber.toLowerCase()}.${Date.now()}@ideal.edu`;
      const parentUser = await prisma.user.create({
        data: {
          name: guardianName || fatherName || motherName || `${fullName}'s Guardian`,
          email: parentEmail,
          phone: guardianPhone || fatherPhone || motherPhone || phone || null,
          role: "PARENT",
          tenantId,
          passwordHash: defaultStudentPasswordHash,
          parentProfile: {
            create: {
              tenantId,
              fatherName: fatherName?.trim() || null,
              motherName: motherName?.trim() || null,
              fatherPhone: fatherPhone?.trim() || phone?.trim() || null,
              fatherOccupation: fatherOccupation?.trim() || null,
              motherPhone: motherPhone?.trim() || null,
              motherOccupation: motherOccupation?.trim() || null,
              guardianName: guardianName?.trim() || fatherName?.trim() || motherName?.trim() || null,
              guardianPhone: guardianPhone?.trim() || fatherPhone?.trim() || phone?.trim() || null,
              guardianRelation: guardianRelation?.trim() || null,
              residentialAddress: resolvedAddress || null,
            },
          },
        },
        include: { parentProfile: true },
      });
      createdParentId = parentUser.parentProfile?.id;
    }

    const validDocuments = Array.isArray(documents)
      ? documents.filter((d: any) => Boolean(d?.fileUrl && String(d.fileUrl).trim()))
      : [];

    const student = await prisma.studentProfile.create({
      data: {
        admissionNumber: autoAdmissionNumber,
        rollNumber: autoRollNumber,
        gender: gender || "MALE",
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date("2012-01-01"),
        admissionDate: admissionDate ? new Date(admissionDate) : new Date(),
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
            avatarUrl: avatarUrl ? String(avatarUrl).trim() : null,
            role: "STUDENT",
            tenantId,
            isActive: isActive !== undefined ? Boolean(isActive) : true,
            passwordHash: defaultStudentPasswordHash,
            isDefaultPassword: true,
            ...(validDocuments.length > 0
              ? {
                  documents: {
                    create: validDocuments.map((doc: any) => ({
                      title: String(doc.title || doc.fileName || "Document").trim().slice(0, 140) || "Document",
                      fileName: String(doc.fileName || "document").trim(),
                      fileUrl: String(doc.fileUrl).trim(),
                      fileType: doc.fileType ? String(doc.fileType).trim() : null,
                      fileSize: typeof doc.fileSize === "number" ? doc.fileSize : typeof doc.size === "number" ? doc.size : null,
                      category: String(doc.category || "GENERAL").trim().toUpperCase(),
                      storage: String(doc.storage || "local").trim().toLowerCase(),
                      publicId: doc.publicId ? String(doc.publicId).trim() : null,
                      tenantId,
                    })),
                  },
                }
              : {}),
          },
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatarUrl: true,
            isActive: true,
            isDefaultPassword: true,
            documents: { orderBy: { createdAt: "desc" } },
          },
        },
        gradeLevel: true,
        section: true,
        parent: true,
      },
    });

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        email: true,
        phone: true,
        address: true,
        brandColor: true,
        logoUrl: true,
        website: true,
        tagline: true,
      },
    });

    const emailResult = await sendStudentAdmissionEmail({
      to: student.user.email,
      studentName: fullName,
      schoolName: tenant?.name || "Our School",
      className: student.gradeLevel?.name,
      sectionName: student.section?.name,
      rollNumber: student.rollNumber,
      admissionNumber: student.admissionNumber,
      email: student.user.email,
      supportEmail: tenant?.email,
      supportPhone: tenant?.phone,
      brandColor: tenant?.brandColor,
      logoUrl: tenant?.logoUrl,
      schoolAddress: tenant?.address,
      schoolWebsite: tenant?.website,
      schoolTagline: tenant?.tagline,
    });

    if (!emailResult.success) {
      console.warn("Student admission email failed:", emailResult.error);
    }

    return NextResponse.json(
      {
        success: true,
        data: student,
        email: emailResult,
        message: emailResult.success
          ? `Student ${fullName} enrolled & admission email sent to ${student.user.email}!`
          : `Student ${fullName} enrolled! (Admission email not sent: ${emailResult.error || "Unknown error"})`,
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
