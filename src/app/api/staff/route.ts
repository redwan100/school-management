import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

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
        user: { select: { id: true, name: true, email: true, phone: true, role: true } },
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
    const { name, email, phone, role, employeeId, designation, qualification, basicSalary, baseSalary, departmentId, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    if (!name || !email || !employeeId) {
      return NextResponse.json(
        { success: false, message: "Name, email, and employeeId are required" },
        { status: 400 }
      );
    }

    let resolvedDeptId = departmentId;
    if (!resolvedDeptId) {
      const dept = await prisma.department.findFirst({ where: { tenantId } });
      resolvedDeptId = dept?.id;
    }

    const salary = baseSalary ? Number(baseSalary) : basicSalary ? Number(basicSalary) : 45000;

    const newUser = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase().trim(),
        phone: phone || null,
        role: role || "TEACHER",
        tenantId,
        passwordHash: "$2b$10$EpRnTzVlqHNP0.fUbXUwSOuDkGZ/vV2gGSmj7KovLg2oO32E4fR6W",
      },
    });

    const staff = await prisma.staffProfile.create({
      data: {
        employeeId,
        designation: designation || "Teacher",
        qualification: qualification || "B.Sc / M.Sc",
        baseSalary: salary,
        joiningDate: new Date(),
        departmentId: resolvedDeptId,
        userId: newUser.id,
        tenantId,
      },
      include: {
        user: true,
        department: true,
      },
    });

    return NextResponse.json({ success: true, data: staff, message: `Staff ${name} recruited successfully!` }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create staff member", error: String(error) },
      { status: 500 }
    );
  }
}
