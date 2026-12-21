import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { currencyFormatter } from "@/utils/currencyFormatter";
import { createAuditLog, resolveAuditActor } from "@/lib/audit";

export const dynamic = "force-dynamic";

function isFinanceAdmin(role: string): boolean {
  return (
    role === "SUPER_ADMIN" ||
    role === "SCHOOL_ADMIN" ||
    role === "ACCOUNTANT"
  );
}

function getCallerContext(
  request: Request,
  fallback?: { role?: string | null; userId?: string | null; email?: string | null }
) {
  const role = String(request.headers.get("x-user-role") || fallback?.role || "")
    .trim()
    .toUpperCase();
  const userId = String(request.headers.get("x-user-id") || fallback?.userId || "").trim();
  const email = String(request.headers.get("x-user-email") || fallback?.email || "")
    .trim()
    .toLowerCase();
  return { role, userId, email };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const studentId = searchParams.get("studentId");
    const status = searchParams.get("status");

    const { role, userId, email } = getCallerContext(request, {
      role: searchParams.get("role"),
      userId: searchParams.get("userId"),
      email: searchParams.get("email"),
    });

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;
    if (status) where.status = status;

    if (role === "STUDENT" || role === "PARENT") {
      if (!userId && !email) {
        return NextResponse.json({ success: true, data: [] });
      }

      const user = await prisma.user.findFirst({
        where: userId ? { id: userId, tenantId } : { email, tenantId },
        include: {
          studentProfile: { select: { id: true } },
          parentProfile: {
            include: {
              children: { select: { id: true } },
            },
          },
        },
      });

      if (role === "STUDENT" && user?.studentProfile) {
        where.studentId = user.studentProfile.id;
      } else if (
        role === "PARENT" &&
        user?.parentProfile?.children &&
        user.parentProfile.children.length > 0
      ) {
        where.studentId = {
          in: user.parentProfile.children.map((c) => c.id),
        };
      } else {
        return NextResponse.json({ success: true, data: [] });
      }
    } else if (studentId) {
      where.studentId = studentId;
    }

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
      role: bodyRole,
      tenantId: rawTenantId,
    } = body;

    const { role } = getCallerContext(request, { role: bodyRole });
    if (role && !isFinanceAdmin(role)) {
      return NextResponse.json(
        { success: false, message: "Only Admin / Accountant can create invoices or collect fees." },
        { status: 403 }
      );
    }

    const tenantId = await resolveTenantId(rawTenantId);
    const actor = await resolveAuditActor(request);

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

      const txn = await prisma.$transaction(async (tx) => {
        const createdTxn = await tx.paymentTransaction.create({
          data: {
            invoiceId,
            amount: paidAmountNum,
            paymentMethod: paymentMethod || "BKASH",
            transactionRef: `TXN-${paymentMethod || "BKASH"}-${Date.now().toString().slice(-6)}`,
            tenantId,
          },
        });

        await tx.studentInvoice.update({
          where: { id: invoiceId },
          data: {
            paidAmount: newPaidTotal,
            status: isFull ? "PAID" : "PARTIALLY_PAID",
          },
        });

        await createAuditLog(
          {
            tenantId,
            actorId: actor.actorId,
            actorName: actor.actorName,
            actorRole: actor.actorRole,
            action: "CREATE",
            module: "FEES",
            entityType: "PaymentTransaction",
            entityId: createdTxn.id,
            severity: isFull ? "INFO" : "WARNING",
            summary: `Collected fee payment ${currencyFormatter(paidAmountNum)} for ${invoice.invoiceNumber} via ${paymentMethod || "BKASH"}`,
            oldValues: {
              paidAmount: Number(invoice.paidAmount),
              status: invoice.status,
            },
            newValues: {
              paidAmount: newPaidTotal,
              status: isFull ? "PAID" : "PARTIALLY_PAID",
              paymentAmount: paidAmountNum,
              paymentMethod: paymentMethod || "BKASH",
              transactionRef: createdTxn.transactionRef,
            },
            request,
          },
          tx
        );

        return createdTxn;
      });

      return NextResponse.json({
        success: true,
        transaction: txn,
        message: `Payment of ${currencyFormatter(paidAmountNum)} processed via ${paymentMethod || "BKASH"}!`,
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

    const invoice = await prisma.$transaction(async (tx) => {
      const createdInvoice = await tx.studentInvoice.create({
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

      await createAuditLog(
        {
          tenantId,
          actorId: actor.actorId,
          actorName: actor.actorName,
          actorRole: actor.actorRole,
          action: "CREATE",
          module: "FEES",
          entityType: "StudentInvoice",
          entityId: createdInvoice.id,
          severity: "INFO",
          summary: `Generated fee invoice ${invNumber} (${currencyFormatter(subTotalNum)}) for ${createdInvoice.student?.user?.name || studentId}`,
          newValues: {
            invoiceNumber: invNumber,
            studentId,
            totalAmount: subTotalNum,
            description: cleanDescription,
            status: "UNPAID",
          },
          request,
        },
        tx
      );

      return createdInvoice;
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
