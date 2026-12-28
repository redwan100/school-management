import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, sanitizeUser, verifyPassword } from "@/lib/auth";
import { isClassFeePaid } from "@/lib/fee-matching";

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
        documents: {
          orderBy: { createdAt: "desc" },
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
              take: 100,
            },
            invoices: { include: { items: true }, orderBy: { createdAt: "desc" } },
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

    let feeStatusSummary: any = null;
    let attendanceSummary: {
      total: number;
      present: number;
      absent: number;
      late: number;
      excused: number;
      rate: number;
    } | null = null;

    if (user.studentProfile) {
      const groupedAttendance = await prisma.studentAttendance.groupBy({
        by: ["status"],
        where: { studentId: user.studentProfile.id },
        _count: { _all: true },
      });

      let present = 0;
      let absent = 0;
      let late = 0;
      let excused = 0;
      let total = 0;

      for (const row of groupedAttendance) {
        const count = row._count._all;
        total += count;
        if (row.status === "PRESENT") present += count;
        else if (row.status === "ABSENT") absent += count;
        else if (row.status === "LATE") late += count;
        else if (row.status === "EXCUSED") excused += count;
      }

      const attended = present + late;
      attendanceSummary = {
        total,
        present: attended,
        absent,
        late,
        excused,
        rate: total > 0 ? Math.min(100, Math.round((attended / total) * 100)) : 0,
      };
      const classFees = await prisma.classFee.findMany({
        where: {
          tenantId: user.studentProfile.tenantId,
          gradeLevelId: user.studentProfile.gradeLevelId,
          isActive: true,
        },
        orderBy: { createdAt: "desc" },
      });

      const studentInvoices = user.studentProfile.invoices || [];
      const paidInvoices = studentInvoices.filter((inv) => inv.status === "PAID");

      const paidClassFees = classFees.filter((fee) =>
        isClassFeePaid(fee, paidInvoices)
      );
      const unpaidClassFees = classFees.filter(
        (fee) => !isClassFeePaid(fee, paidInvoices)
      );

      const totalBilled = studentInvoices.reduce(
        (acc, inv) => acc + Number(inv.totalAmount || 0),
        0
      );
      const totalPaid = studentInvoices.reduce(
        (acc, inv) => acc + Number(inv.paidAmount || 0),
        0
      );
      const totalDue = Math.max(0, totalBilled - totalPaid);
      const allActiveFeesPaid =
        classFees.length > 0 && unpaidClassFees.length === 0;

      let feeAccountStatus: "PAID" | "PARTIAL" | "DUE" | "CLEARED" = "CLEARED";
      if (allActiveFeesPaid && totalDue === 0) {
        feeAccountStatus = "PAID";
      } else if (totalPaid > 0 && (totalDue > 0 || unpaidClassFees.length > 0)) {
        feeAccountStatus = "PARTIAL";
      } else if (totalDue > 0 || unpaidClassFees.length > 0) {
        feeAccountStatus = "DUE";
      } else if (totalPaid > 0 && totalDue === 0) {
        feeAccountStatus = "PAID";
      }

      feeStatusSummary = {
        feeAccountStatus,
        allActiveFeesPaid,
        totalClassFeesCount: classFees.length,
        paidClassFeesCount: paidClassFees.length,
        unpaidClassFeesCount: unpaidClassFees.length,
        totalBilled,
        totalPaid,
        totalDue,
        paidClassFees: paidClassFees.map((f) => ({
          id: f.id,
          title: f.title,
          amount: Number(f.amount || 0),
          frequency: f.frequency,
        })),
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        ...safeUser,
        feeStatusSummary,
        attendanceSummary,
      },
    });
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
      avatarUrl,
      qualification,
      bloodGroup,
      emergencyContact,
      address,
      religion,
      currentPassword,
      newPassword,
      resetToDefault,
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

    // All authenticated roles can update ONLY their own basic User info (name, phone, avatarUrl, password)
    const userUpdateData: any = {};
    if (name !== undefined && name.trim()) userUpdateData.name = name.trim();
    if (phone !== undefined) userUpdateData.phone = phone.trim();
    if (avatarUrl !== undefined) {
      userUpdateData.avatarUrl = avatarUrl ? String(avatarUrl).trim() : null;
    }

    if (newPassword !== undefined && newPassword.trim().length > 0) {
      const cleanNewPw = newPassword.trim();
      if (cleanNewPw.length < 6) {
        return NextResponse.json(
          { success: false, message: "New password must be at least 6 characters long." },
          { status: 400 }
        );
      }

      if (existingUser.role === "STUDENT") {
        if (!existingUser.isDefaultPassword) {
          return NextResponse.json(
            {
              success: false,
              message:
                "You can only change your password once while using the default password. Contact an Administrator to reset your password.",
            },
            { status: 403 }
          );
        }

        if (cleanNewPw === "student123") {
          return NextResponse.json(
            {
              success: false,
              message: "Please choose a new password different from the default password ('student123').",
            },
            { status: 400 }
          );
        }

        if (currentPassword !== undefined && existingUser.passwordHash) {
          const validCurrent = await verifyPassword(
            String(currentPassword),
            existingUser.passwordHash
          );
          if (!validCurrent) {
            return NextResponse.json(
              { success: false, message: "Current default password is incorrect." },
              { status: 400 }
            );
          }
        }

        userUpdateData.passwordHash = await hashPassword(cleanNewPw);
        userUpdateData.isDefaultPassword = false;
      } else {
        if (currentPassword !== undefined && currentPassword.trim().length > 0 && existingUser.passwordHash) {
          const validCurrent = await verifyPassword(
            String(currentPassword),
            existingUser.passwordHash
          );
          if (!validCurrent) {
            return NextResponse.json(
              { success: false, message: "Current password is incorrect." },
              { status: 400 }
            );
          }
        }
        userUpdateData.passwordHash = await hashPassword(cleanNewPw);
        userUpdateData.isDefaultPassword = cleanNewPw === "teacher123";
      }
    } else if (resetToDefault === true && existingUser.role !== "STUDENT") {
      userUpdateData.passwordHash = await hashPassword("teacher123");
      userUpdateData.isDefaultPassword = true;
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
