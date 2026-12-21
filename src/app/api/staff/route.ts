import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { hashPassword } from "@/lib/auth";
import { buildStaffOnboardingSms, sendTextBeeSms } from "@/lib/sms";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const departmentId = searchParams.get("departmentId");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (departmentId) where.departmentId = departmentId;

    const staff = await prisma.staffProfile.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatarUrl: true,
            role: true,
            isDefaultPassword: true,
            documents: { orderBy: { createdAt: "desc" } },
          },
        },
        department: { select: { id: true, name: true } },
        _count: { select: { headSections: true, classRoutines: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: staff });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch staff members", error: String(error) },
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
      role,
      roleLabel,
      employeeId,
      designation,
      qualification,
      bloodGroup,
      emergencyContact,
      village,
      city,
      district,
      postalCode,
      address,
      joiningDate,
      basicSalary,
      baseSalary,
      departmentId,
      tenantId: rawTenantId,
      avatarUrl,
      documents,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    if (!name || !email) {
      return NextResponse.json(
        { success: false, message: "Name and email are required" },
        { status: 400 }
      );
    }

    // Auto-generate next unique Employee ID if not explicitly specified
    const existingStaffIds = await prisma.staffProfile.findMany({
      where: { tenantId },
      select: { employeeId: true },
    });
    const maxEmpNum = existingStaffIds.reduce((max, item) => {
      const m = String(item.employeeId || "").match(/(\d+)$/);
      const n = m ? Number(m[1]) : 0;
      return n > max ? n : max;
    }, 100);
    const autoEmployeeId = employeeId?.trim() || `EMP-${String(maxEmpNum + 1).padStart(3, "0")}`;

    let resolvedDeptId = departmentId;
    if (!resolvedDeptId) {
      const dept = await prisma.department.findFirst({ where: { tenantId } });
      resolvedDeptId = dept?.id;
    }

    const salary = baseSalary ? Number(baseSalary) : basicSalary ? Number(basicSalary) : 45000;

    const normalizedEmail = email.toLowerCase().trim();
    const existingEmailUser = await prisma.user.findFirst({
      where: { email: normalizedEmail, tenantId },
      select: { id: true },
    });

    if (existingEmailUser) {
      return NextResponse.json(
        { success: false, message: `An account with email "${normalizedEmail}" already exists.` },
        { status: 409 }
      );
    }

    const defaultPasswordHash = await hashPassword("teacher123");

    // Format emergency contact metadata cleanly (comma-safe tagged storage)
    const metaParts: string[] = [];
    if (emergencyContact?.trim()) metaParts.push(emergencyContact.trim());
    if (bloodGroup) metaParts.push(`Blood: ${bloodGroup}`);
    if (village?.trim()) metaParts.push(`Village: ${village.trim()}`);
    if (city?.trim()) metaParts.push(`City: ${city.trim()}`);
    if (district?.trim()) metaParts.push(`District: ${district.trim()}`);
    if (postalCode?.trim()) metaParts.push(`Post: ${postalCode.trim()}`);
    if (!village?.trim() && !city?.trim() && !district?.trim() && !postalCode?.trim() && address?.trim()) {
      metaParts.push(`Address: ${address.trim()}`);
    }
    const formattedEmergency = metaParts.length > 0 ? metaParts.join(" | ") : null;

    const validDocuments = Array.isArray(documents)
      ? documents.filter((d: any) => Boolean(d?.fileUrl && String(d.fileUrl).trim()))
      : [];

    const staff = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          name: name.trim(),
          email: normalizedEmail,
          phone: phone || null,
          avatarUrl: avatarUrl ? String(avatarUrl).trim() : null,
          role: role || "TEACHER",
          isDefaultPassword: true,
          tenantId,
          passwordHash: defaultPasswordHash,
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
      });

      return tx.staffProfile.create({
        data: {
          employeeId: autoEmployeeId,
          designation: designation || "Teacher",
          roleLabel: roleLabel ? String(roleLabel).trim() : null,
          qualification: qualification || "B.Sc / M.Sc in Education",
          emergencyContact: formattedEmergency,
          baseSalary: salary,
          joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
          departmentId: resolvedDeptId,
          userId: newUser.id,
          tenantId,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              avatarUrl: true,
              role: true,
              isDefaultPassword: true,
              documents: { orderBy: { createdAt: "desc" } },
            },
          },
          department: true,
        },
      });
    });

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true },
    });

    const smsResult = await sendTextBeeSms({
      recipients: [phone],
      message: buildStaffOnboardingSms({
        schoolName: tenant?.name || "Our School",
        name: staff.user.name,
        role: staff.user.role,
        roleLabel: staff.roleLabel,
        designation: staff.designation,
        employeeId: staff.employeeId,
        email: staff.user.email,
      }),
    });

    if (smsResult.attempted && !smsResult.sent) {
      console.warn("Staff onboarding SMS failed:", smsResult.reason);
    }

    return NextResponse.json(
      {
        success: true,
        data: staff,
        sms: smsResult,
        message: smsResult.sent
          ? `${staff.user.name} created & welcome SMS sent! Default password: 'teacher123'`
          : smsResult.attempted && smsResult.reason
          ? `${staff.user.name} created! (SMS not sent: ${smsResult.reason})`
          : `Staff ${name} created successfully! Default password: 'teacher123'`,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create staff member", error: String(error) },
      { status: 500 }
    );
  }
}

// Update faculty or staff profile
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      name,
      email,
      phone,
      role,
      roleLabel,
      employeeId,
      designation,
      qualification,
      bloodGroup,
      emergencyContact,
      village,
      city,
      district,
      postalCode,
      address,
      baseSalary,
      avatarUrl,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: "Staff ID is required" }, { status: 400 });
    }

    const currentStaff = await prisma.staffProfile.findUnique({
      where: { id },
      include: { user: true },
    });

    if (!currentStaff) {
      return NextResponse.json({ success: false, message: "Staff member not found" }, { status: 404 });
    }

    // Update User identity info
    if (name || email || phone || role || avatarUrl !== undefined) {
      await prisma.user.update({
        where: { id: currentStaff.userId },
        data: {
          name: name || undefined,
          email: email ? email.toLowerCase().trim() : undefined,
          phone: phone !== undefined ? phone : undefined,
          role: role || undefined,
          ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl ? String(avatarUrl).trim() : null } : {}),
        },
      });
    }

    // Update Staff Profile metadata (comma-safe tagged storage)
    const metaParts: string[] = [];
    if (emergencyContact?.trim()) metaParts.push(emergencyContact.trim());
    if (bloodGroup) metaParts.push(`Blood: ${bloodGroup}`);
    if (village?.trim()) metaParts.push(`Village: ${village.trim()}`);
    if (city?.trim()) metaParts.push(`City: ${city.trim()}`);
    if (district?.trim()) metaParts.push(`District: ${district.trim()}`);
    if (postalCode?.trim()) metaParts.push(`Post: ${postalCode.trim()}`);
    if (!village?.trim() && !city?.trim() && !district?.trim() && !postalCode?.trim() && address?.trim()) {
      metaParts.push(`Address: ${address.trim()}`);
    }
    const formattedEmergency = metaParts.length > 0 ? metaParts.join(" | ") : undefined;

    const updatedStaff = await prisma.staffProfile.update({
      where: { id },
      data: {
        employeeId: employeeId || undefined,
        designation: designation || undefined,
        roleLabel: roleLabel !== undefined ? (roleLabel ? String(roleLabel).trim() : null) : undefined,
        qualification: qualification !== undefined ? qualification : undefined,
        emergencyContact: formattedEmergency !== undefined ? formattedEmergency : undefined,
        baseSalary: baseSalary ? Number(baseSalary) : undefined,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatarUrl: true,
            role: true,
            isDefaultPassword: true,
            documents: { orderBy: { createdAt: "desc" } },
          },
        },
        department: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: updatedStaff,
      message: `Staff member ${updatedStaff.user.name} updated successfully!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update staff member", error: String(error) },
      { status: 500 }
    );
  }
}

// Delete staff and associated user
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, message: "Staff ID is required" }, { status: 400 });
    }

    const staff = await prisma.staffProfile.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!staff) {
      return NextResponse.json({ success: false, message: "Staff member not found" }, { status: 404 });
    }

    // Cascade delete via User relation removes staff profile and links
    await prisma.user.delete({
      where: { id: staff.userId },
    });

    return NextResponse.json({
      success: true,
      message: "Staff member and credentials permanently removed",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete staff member", error: String(error) },
      { status: 500 }
    );
  }
}
