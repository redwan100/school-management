import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, sanitizeUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const email = searchParams.get("email");

    if (!userId && !email) {
      return NextResponse.json(
        { success: false, message: "User ID or email is required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: userId ? { id: userId } : { email: email?.toLowerCase().trim() },
      include: {
        tenant: {
          select: { id: true, name: true, slug: true, email: true, phone: true, address: true },
        },
        staffProfile: {
          include: {
            department: true,
            _count: { select: { classRoutines: true, headSections: true, lessonPlans: true } },
          },
        },
        studentProfile: {
          include: {
            gradeLevel: true,
            section: true,
            parent: { include: { user: { select: { name: true, phone: true, email: true } } } },
            attendances: { orderBy: { date: "desc" }, take: 15 },
            examMarks: {
              include: {
                examSchedule: {
                  include: { subject: true, examGroup: true },
                },
              },
              orderBy: { createdAt: "desc" },
              take: 15,
            },
            invoices: { orderBy: { dueDate: "desc" }, take: 10 },
            bookIssues: {
              include: { book: true },
              orderBy: { issueDate: "desc" },
              take: 10,
            },
            transportAllocation: { include: { route: true } },
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ success: false, message: "Profile not found" }, { status: 404 });
    }

    const { passwordHash, ...safeUser } = user;

    return NextResponse.json({ success: true, data: safeUser });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch profile", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      userId,
      name,
      phone,
      qualification,
      bloodGroup,
      emergencyContact,
      address,
      religion,
      newPassword,
    } = body;

    if (!userId) {
      return NextResponse.json({ success: false, message: "User ID is required" }, { status: 400 });
    }

    const existingUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { staffProfile: true, studentProfile: true, tenant: true },
    });

    if (!existingUser) {
      return NextResponse.json({ success: false, message: "User not found" }, { status: 404 });
    }

    // All authenticated roles can update ONLY their own basic User info (name, phone, password)
    const userUpdateData: any = {};
    if (name !== undefined && name.trim()) userUpdateData.name = name.trim();
    if (phone !== undefined) userUpdateData.phone = phone.trim();
    if (newPassword && newPassword.trim().length >= 6) {
      userUpdateData.passwordHash = await hashPassword(newPassword.trim());
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: userUpdateData,
      include: { tenant: true },
    });

    // If user is a Student, allow updating ONLY personal profile info (bloodGroup, address, religion)
    // Academic fields (admissionNumber, rollNumber, gradeLevelId, sectionId) remain locked/read-only
    if (existingUser.studentProfile) {
      const allowedBloodGroups = [
        "A_POSITIVE",
        "A_NEGATIVE",
        "B_POSITIVE",
        "B_NEGATIVE",
        "AB_POSITIVE",
        "AB_NEGATIVE",
        "O_POSITIVE",
        "O_NEGATIVE",
      ];
      await prisma.studentProfile.update({
        where: { id: existingUser.studentProfile.id },
        data: {
          bloodGroup: bloodGroup && allowedBloodGroups.includes(bloodGroup) ? bloodGroup : undefined,
          address: address !== undefined ? address.trim() : undefined,
          religion: religion !== undefined ? religion.trim() : undefined,
        },
      });
    }

    // If user has a StaffProfile (e.g. Teacher / Admin), update allowed personal profile fields only
    if (existingUser.staffProfile) {
      const cleanEmergency = emergencyContact
        ? emergencyContact.split("| Blood:")[0].trim()
        : "";
      const formattedEmergency = bloodGroup
        ? cleanEmergency
          ? `${cleanEmergency} | Blood: ${bloodGroup}`
          : `Blood: ${bloodGroup}`
        : cleanEmergency || undefined;

      await prisma.staffProfile.update({
        where: { id: existingUser.staffProfile.id },
        data: {
          qualification: qualification !== undefined ? qualification : undefined,
          emergencyContact: formattedEmergency !== undefined ? formattedEmergency : undefined,
        },
      });
    }

    return NextResponse.json({
      success: true,
      user: sanitizeUser(updatedUser),
      message: "Your profile has been updated successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update profile", error: String(error) },
      { status: 500 }
    );
  }
}
