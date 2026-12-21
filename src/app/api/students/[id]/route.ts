import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

function isAdminCaller(request: Request, fallbackRole?: string | null): boolean {
  const role = String(request.headers.get("x-user-role") || fallbackRole || "")
    .trim()
    .toUpperCase();
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const student = await prisma.studentProfile.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatarUrl: true,
            role: true,
            isActive: true,
            isDefaultPassword: true,
            tenantId: true,
            documents: { orderBy: { createdAt: "desc" } },
          },
        },
        gradeLevel: true,
        section: true,
        parent: true,
        attendances: { take: 10, orderBy: { date: "desc" } },
        invoices: { take: 5, orderBy: { createdAt: "desc" } },
      },
    });

    if (!student) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: student });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch student profile", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    if (!isAdminCaller(request, body?.callerRole)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators can modify student records." },
        { status: 403 }
      );
    }

    const {
      firstName,
      lastName,
      name,
      email,
      phone,
      isActive,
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
      gender,
      dateOfBirth,
      bloodGroup,
      religion,
      village,
      city,
      district,
      postalCode,
      address,
      avatarUrl,
    } = body;

    const existing = await prisma.studentProfile.findUnique({
      where: { id },
      include: { user: true, parent: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    const cleanEmail = email?.trim() ? email.toLowerCase().trim() : existing.user.email;
    if (cleanEmail !== existing.user.email) {
      const duplicateUser = await prisma.user.findFirst({
        where: {
          email: cleanEmail,
          tenantId: existing.tenantId,
          NOT: { id: existing.userId },
        },
        select: { id: true },
      });
      if (duplicateUser) {
        return NextResponse.json(
          { success: false, message: `Another user with email ${cleanEmail} already exists.` },
          { status: 409 }
        );
      }
    }

    const cleanAdmNo = admissionNumber?.trim() || existing.admissionNumber;
    if (cleanAdmNo !== existing.admissionNumber) {
      const duplicateAdm = await prisma.studentProfile.findFirst({
        where: {
          admissionNumber: cleanAdmNo,
          tenantId: existing.tenantId,
          NOT: { id: existing.id },
        },
        select: { id: true },
      });
      if (duplicateAdm) {
        return NextResponse.json(
          { success: false, message: `Admission number ${cleanAdmNo} is already assigned.` },
          { status: 409 }
        );
      }
    }

    const fullName =
      (name || [firstName, lastName].filter(Boolean).join(" ")).trim() || existing.user.name;

    const hasAddressInputs =
      address !== undefined ||
      village !== undefined ||
      city !== undefined ||
      district !== undefined ||
      postalCode !== undefined;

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

    let parentConnectId = existing.parentId;
    const hasParentInputs =
      fatherName !== undefined ||
      motherName !== undefined ||
      fatherPhone !== undefined ||
      fatherOccupation !== undefined ||
      motherPhone !== undefined ||
      motherOccupation !== undefined ||
      guardianName !== undefined ||
      guardianPhone !== undefined ||
      guardianRelation !== undefined;

    if (hasParentInputs) {
      if (existing.parentId) {
        await prisma.parentProfile.update({
          where: { id: existing.parentId },
          data: {
            ...(fatherName !== undefined ? { fatherName: fatherName.trim() || null } : {}),
            ...(motherName !== undefined ? { motherName: motherName.trim() || null } : {}),
            ...(fatherPhone !== undefined ? { fatherPhone: fatherPhone.trim() || null } : {}),
            ...(fatherOccupation !== undefined
              ? { fatherOccupation: fatherOccupation.trim() || null }
              : {}),
            ...(motherPhone !== undefined ? { motherPhone: motherPhone.trim() || null } : {}),
            ...(motherOccupation !== undefined
              ? { motherOccupation: motherOccupation.trim() || null }
              : {}),
            ...(guardianName !== undefined
              ? {
                  guardianName:
                    guardianName.trim() ||
                    fatherName?.trim() ||
                    motherName?.trim() ||
                    null,
                }
              : fatherName || motherName
              ? { guardianName: (fatherName || motherName || "").trim() || null }
              : {}),
            ...(guardianPhone !== undefined
              ? { guardianPhone: guardianPhone.trim() || fatherPhone?.trim() || null }
              : fatherPhone !== undefined
              ? { guardianPhone: fatherPhone.trim() || null }
              : {}),
            ...(guardianRelation !== undefined
              ? { guardianRelation: guardianRelation.trim() || null }
              : {}),
            ...(hasAddressInputs ? { residentialAddress: resolvedAddress || null } : {}),
          },
        });
      } else if (
        fatherName?.trim() ||
        motherName?.trim() ||
        fatherPhone?.trim() ||
        guardianName?.trim() ||
        guardianPhone?.trim()
      ) {
        const parentEmail = `parent.${cleanAdmNo.toLowerCase()}.${Date.now()}@ideal.edu`;
        const defaultPwHash = await hashPassword("student123");
        const parentUser = await prisma.user.create({
          data: {
            name:
              guardianName?.trim() ||
              fatherName?.trim() ||
              motherName?.trim() ||
              `${fullName}'s Guardian`,
            email: parentEmail,
            phone:
              guardianPhone?.trim() ||
              fatherPhone?.trim() ||
              motherPhone?.trim() ||
              phone?.trim() ||
              null,
            role: "PARENT",
            tenantId: existing.tenantId,
            passwordHash: defaultPwHash,
            parentProfile: {
              create: {
                tenantId: existing.tenantId,
                fatherName: fatherName?.trim() || null,
                motherName: motherName?.trim() || null,
                fatherPhone: fatherPhone?.trim() || phone?.trim() || null,
                fatherOccupation: fatherOccupation?.trim() || null,
                motherPhone: motherPhone?.trim() || null,
                motherOccupation: motherOccupation?.trim() || null,
                guardianName:
                  guardianName?.trim() ||
                  fatherName?.trim() ||
                  motherName?.trim() ||
                  null,
                guardianPhone:
                  guardianPhone?.trim() ||
                  fatherPhone?.trim() ||
                  phone?.trim() ||
                  null,
                guardianRelation: guardianRelation?.trim() || null,
                residentialAddress: resolvedAddress || null,
              },
            },
          },
          include: { parentProfile: true },
        });
        parentConnectId = parentUser.parentProfile?.id || null;
      }
    }

    const updated = await prisma.studentProfile.update({
      where: { id },
      data: {
        admissionNumber: cleanAdmNo,
        ...(rollNumber?.trim() ? { rollNumber: rollNumber.trim() } : {}),
        ...(admissionDate ? { admissionDate: new Date(admissionDate) } : {}),
        ...(gender ? { gender } : {}),
        ...(dateOfBirth ? { dateOfBirth: new Date(dateOfBirth) } : {}),
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(religion !== undefined ? { religion: religion?.trim() || null } : {}),
        ...(hasAddressInputs ? { address: resolvedAddress || null } : {}),
        ...(gradeLevelId ? { gradeLevel: { connect: { id: gradeLevelId } } } : {}),
        ...(sectionId ? { section: { connect: { id: sectionId } } } : {}),
        ...(parentConnectId && parentConnectId !== existing.parentId
          ? { parent: { connect: { id: parentConnectId } } }
          : {}),
        user: {
          update: {
            name: fullName,
            email: cleanEmail,
            ...(phone !== undefined ? { phone: phone?.trim() || null } : {}),
            ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl ? String(avatarUrl).trim() : null } : {}),
            ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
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

    return NextResponse.json({
      success: true,
      data: updated,
      message: `Student ${fullName} updated successfully!`,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Failed to update student profile",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!isAdminCaller(request)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators can delete student records." },
        { status: 403 }
      );
    }

    const { id } = await params;

    const student = await prisma.studentProfile.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!student) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    await prisma.user.delete({ where: { id: student.userId } });

    return NextResponse.json({ success: true, message: "Student deleted successfully" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete student", error: String(error) },
      { status: 500 }
    );
  }
}
