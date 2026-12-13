import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const student = await prisma.studentProfile.findUnique({
      where: { id },
      include: {
        user: true,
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

    const existing = await prisma.studentProfile.findUnique({
      where: { id },
      include: { user: true, parent: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    const fullName = (name || [firstName, lastName].filter(Boolean).join(" ")).trim() || existing.user.name;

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
      fatherName !== undefined || motherName !== undefined || fatherPhone !== undefined;

    if (hasParentInputs) {
      if (existing.parentId) {
        await prisma.parentProfile.update({
          where: { id: existing.parentId },
          data: {
            ...(fatherName !== undefined ? { fatherName: fatherName.trim() || null } : {}),
            ...(motherName !== undefined ? { motherName: motherName.trim() || null } : {}),
            ...(fatherPhone !== undefined
              ? {
                  fatherPhone: fatherPhone.trim() || null,
                  guardianPhone: fatherPhone.trim() || null,
                }
              : {}),
            ...(fatherName || motherName
              ? { guardianName: (fatherName || motherName || "").trim() || null }
              : {}),
            ...(hasAddressInputs ? { residentialAddress: resolvedAddress || null } : {}),
          },
        });
      } else if (fatherName?.trim() || motherName?.trim() || fatherPhone?.trim()) {
        const parentEmail = `parent.${(admissionNumber || existing.admissionNumber).toLowerCase()}.${Date.now()}@ideal.edu`;
        const parentUser = await prisma.user.create({
          data: {
            name: fatherName?.trim() || motherName?.trim() || `${fullName}'s Guardian`,
            email: parentEmail,
            phone: fatherPhone?.trim() || phone?.trim() || null,
            role: "PARENT",
            tenantId: existing.tenantId,
            passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
            parentProfile: {
              create: {
                tenantId: existing.tenantId,
                fatherName: fatherName?.trim() || null,
                motherName: motherName?.trim() || null,
                fatherPhone: fatherPhone?.trim() || phone?.trim() || null,
                guardianName: fatherName?.trim() || motherName?.trim() || null,
                guardianPhone: fatherPhone?.trim() || phone?.trim() || null,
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
        ...(admissionNumber ? { admissionNumber: admissionNumber.trim() } : {}),
        ...(rollNumber ? { rollNumber: rollNumber.trim() } : {}),
        ...(gender ? { gender } : {}),
        ...(dateOfBirth ? { dateOfBirth: new Date(dateOfBirth) } : {}),
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(religion !== undefined ? { religion: religion || null } : {}),
        ...(hasAddressInputs ? { address: resolvedAddress || null } : {}),
        ...(gradeLevelId ? { gradeLevel: { connect: { id: gradeLevelId } } } : {}),
        ...(sectionId ? { section: { connect: { id: sectionId } } } : {}),
        ...(parentConnectId && parentConnectId !== existing.parentId
          ? { parent: { connect: { id: parentConnectId } } }
          : {}),
        user: {
          update: {
            name: fullName,
            ...(email?.trim() ? { email: email.toLowerCase().trim() } : {}),
            ...(phone !== undefined ? { phone: phone?.trim() || null } : {}),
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
