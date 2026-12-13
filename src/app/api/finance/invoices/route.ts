import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const studentId = searchParams.get("studentId");
    const status = searchParams.get("status");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (studentId) where.studentId = studentId;
    if (status) where.status = status;

    const invoices = await prisma.studentInvoice.findMany({
      where,
      include: {
        student: {
          include: {
            user: { select: { name: true, email: true } },
            gradeLevel: { select: { name: true } },
            section: { select: { name: true } },
          },
        },
        items: true,
        transactions: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: invoices });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch invoices", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      type,
      invoiceId,
      amount,
      paymentMethod,
      studentId,
      academicYearId,
      invoiceNumber,
      subTotal,
      description,
      classFeeId,
      dueDate,
      tenantId: rawTenantId,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Process payment on an invoice
    if (type === "PAYMENT") {
      if (!invoiceId || !amount) {
        return NextResponse.json({ success: false, message: "invoiceId and amount required" }, { status: 400 });
      }

      const invoice = await prisma.studentInvoice.findUnique({ where: { id: invoiceId } });
      if (!invoice) {
        return NextResponse.json({ success: false, message: "Invoice not found" }, { status: 404 });
      }

      const paidAmountNum = Number(amount);
      const newPaidTotal = Number(invoice.paidAmount) + paidAmountNum;
      const isFull = newPaidTotal >= Number(invoice.totalAmount);

      const txn = await prisma.paymentTransaction.create({
        data: {
          invoiceId,
          amount: paidAmountNum,
          paymentMethod: paymentMethod || "BKASH",
          transactionRef: `TXN-${paymentMethod || "BKASH"}-${Date.now().toString().slice(-6)}`,
          tenantId,
        },
      });

      await prisma.studentInvoice.update({
        where: { id: invoiceId },
        data: {
          paidAmount: newPaidTotal,
          status: isFull ? "PAID" : "PARTIALLY_PAID",
        },
      });

      return NextResponse.json({
        success: true,
        transaction: txn,
        message: `Payment of ৳${paidAmountNum.toLocaleString()} processed via ${paymentMethod || "BKASH"}!`,
      });
    }

    // 2. Default: Create New Student Invoice
    if (!studentId) {
      return NextResponse.json(
        { success: false, message: "Please select a student for this invoice." },
        { status: 400 }
      );
    }

    let resolvedYearId = academicYearId;
    if (!resolvedYearId) {
      const firstYear = await prisma.academicYear.findFirst({ where: { tenantId } });
      resolvedYearId = firstYear?.id;
    }

    const subTotalNum = Number(subTotal);
    if (!Number.isFinite(subTotalNum) || subTotalNum <= 0) {
      return NextResponse.json(
        { success: false, message: "Invoice amount must be greater than 0." },
        { status: 400 }
      );
    }

    const invNumber = invoiceNumber || `INV-${Date.now().toString().slice(-6)}`;
    const cleanDescription = String(description || "Monthly Tuition Fee").trim();
    const parsedDueDate = dueDate ? new Date(dueDate) : new Date(Date.now() + 15 * 86400000);

    const invoice = await prisma.studentInvoice.create({
      data: {
        invoiceNumber: invNumber,
        studentId,
        academicYearId: resolvedYearId,
        dueDate: Number.isNaN(parsedDueDate.getTime())
          ? new Date(Date.now() + 15 * 86400000)
          : parsedDueDate,
        subTotal: subTotalNum,
        totalAmount: subTotalNum,
        paidAmount: 0,
        status: "UNPAID",
        tenantId,
        items: {
          create: [
            {
              description: cleanDescription,
              amount: subTotalNum,
              ...(classFeeId ? { classFeeId: String(classFeeId).trim() } : {}),
            },
          ],
        },
      },
      include: {
        student: {
          include: { user: true, gradeLevel: true, section: true },
        },
        items: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        data: invoice,
        message: "Student fee invoice generated successfully!",
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create invoice", error: String(error) },
      { status: 500 }
    );
  }
}
