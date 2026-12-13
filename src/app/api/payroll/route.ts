import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { currencyFormatter } from "@/utils/currencyFormatter";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const staffId = searchParams.get("staffId");
    const month = searchParams.get("month");
    const year = searchParams.get("year");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (staffId) where.staffId = staffId;
    if (month) where.payrollMonth = Number(month);
    if (year) where.payrollYear = Number(year);

    const payrolls = await prisma.payroll.findMany({
      where,
      include: {
        staff: {
          include: {
            user: { select: { id: true, name: true, email: true, phone: true } },
            department: { select: { name: true } },
          },
        },
      },
      orderBy: [{ payrollYear: "desc" }, { payrollMonth: "desc" }],
    });

    return NextResponse.json({ success: true, data: payrolls });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch payroll records", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, payrollId, staffId, month, year, baseSalary, allowances, deductions, paymentMethod, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Mark Payroll as Paid
    if (type === "PAY" || type === "DISBURSE") {
      if (!payrollId) {
        return NextResponse.json({ success: false, message: "payrollId is required" }, { status: 400 });
      }

      const updated = await prisma.payroll.update({
        where: { id: payrollId },
        data: {
          status: "PAID",
          paymentDate: new Date(),
          paymentMethod: paymentMethod || "BANK_TRANSFER",
        },
      });

      return NextResponse.json({ success: true, data: updated, message: "Salary payslip disbursed and marked PAID!" });
    }

    // 2. Default: Generate Payroll
    const payrollMonth = Number(month) || new Date().getMonth() + 1;
    const payrollYear = Number(year) || new Date().getFullYear();

    // If specific staffId is passed, generate for that staff; otherwise generate for all staff in tenant
    const staffProfiles = staffId
      ? await prisma.staffProfile.findMany({ where: { id: staffId, tenantId } })
      : await prisma.staffProfile.findMany({ where: { tenantId } });

    if (staffProfiles.length === 0) {
      return NextResponse.json({ success: false, message: "No eligible staff profiles found to process payroll." }, { status: 400 });
    }

    const createdRecords = await Promise.all(
      staffProfiles.map(async (st) => {
        const base =
          baseSalary !== undefined && baseSalary !== null
            ? Number(baseSalary)
            : Number(st.baseSalary || 45000);
        const allow =
          allowances !== undefined && allowances !== null ? Number(allowances) : 5000;
        const ded =
          deductions !== undefined && deductions !== null ? Number(deductions) : 2000;
        const net = Math.max(0, base + allow - ded);

        return prisma.payroll.upsert({
          where: {
            staffId_payrollMonth_payrollYear: {
              staffId: st.id,
              payrollMonth,
              payrollYear,
            },
          },
          update: {
            baseSalary: base,
            allowances: allow,
            deductions: ded,
            netSalary: net,
          },
          create: {
            staffId: st.id,
            payrollMonth,
            payrollYear,
            baseSalary: base,
            allowances: allow,
            deductions: ded,
            netSalary: net,
            status: "DRAFT",
            tenantId,
          },
        });
      })
    );

    return NextResponse.json({
      success: true,
      data: createdRecords,
      message: `Generated ${createdRecords.length} staff payslips for Month ${payrollMonth}/${payrollYear}!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to process payroll operation", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      payrollId,
      baseSalary,
      allowances,
      deductions,
      syncStaffBaseSalary,
    } = body;

    if (!payrollId) {
      return NextResponse.json(
        { success: false, message: "payrollId is required" },
        { status: 400 }
      );
    }

    const base = Number(baseSalary ?? 0);
    const allow = Number(allowances ?? 0);
    const ded = Number(deductions ?? 0);

    if (
      !Number.isFinite(base) ||
      !Number.isFinite(allow) ||
      !Number.isFinite(ded) ||
      base < 0 ||
      allow < 0 ||
      ded < 0
    ) {
      return NextResponse.json(
        { success: false, message: "Salary, allowances, and deductions must be valid non-negative numbers." },
        { status: 400 }
      );
    }

    const net = Math.max(0, base + allow - ded);

    const updated = await prisma.payroll.update({
      where: { id: payrollId },
      data: {
        baseSalary: base,
        allowances: allow,
        deductions: ded,
        netSalary: net,
      },
      include: {
        staff: {
          include: {
            user: { select: { id: true, name: true, email: true, phone: true } },
            department: { select: { name: true } },
          },
        },
      },
    });

    if (syncStaffBaseSalary && updated.staffId) {
      await prisma.staffProfile.update({
        where: { id: updated.staffId },
        data: { baseSalary: base },
      });
    }

    return NextResponse.json({
      success: true,
      data: updated,
      message: `Updated salary for ${updated.staff?.user?.name || "employee"} (Net: ${currencyFormatter(net)})!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update payroll salary", error: String(error) },
      { status: 500 }
    );
  }
}
