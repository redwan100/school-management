import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  ensureDefaultFinanceSetup,
  isAdminRole,
  isFinanceStaffRole,
  isStudentOrParentRole,
  nextVoucherNumber,
  recordExpenseAuditLog,
  resolveExpenseCaller,
} from "@/lib/expense-helpers";
import { AccountType, RecurringFrequency } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

function advanceDueDate(current: Date, frequency: RecurringFrequency): Date {
  const next = new Date(current);
  if (frequency === "QUARTERLY") {
    next.setMonth(next.getMonth() + 3);
  } else if (frequency === "YEARLY") {
    next.setFullYear(next.getFullYear() + 1);
  } else {
    next.setMonth(next.getMonth() + 1);
  }
  return next;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const { caller, tenantId, isCrossTenant } = await resolveExpenseCaller(
      request,
      tenantParam
    );

    if (isStudentOrParentRole(caller.role)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Students and Parents cannot access financial operations." },
        { status: 403 }
      );
    }

    if (caller.role === "TEACHER") {
      return NextResponse.json(
        { success: false, message: "Forbidden: Financial accounts & audit logs are restricted to Administration." },
        { status: 403 }
      );
    }

    if (!isCrossTenant && tenantId) {
      await ensureDefaultFinanceSetup(tenantId);
    }

    const scopeWhere: any = isCrossTenant ? {} : { tenantId };

    const [accounts, transfers, pettyCashEntries, vendors, recurringBills, auditLogs] =
      await Promise.all([
        prisma.financialAccount.findMany({
          where: scopeWhere,
          orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        }),
        prisma.accountTransfer.findMany({
          where: scopeWhere,
          include: {
            fromAccount: { select: { id: true, name: true, accountType: true } },
            toAccount: { select: { id: true, name: true, accountType: true } },
          },
          orderBy: { transferDate: "desc" },
          take: 50,
        }),
        prisma.pettyCashEntry.findMany({
          where: scopeWhere,
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          take: 100,
        }),
        prisma.expenseVendor.findMany({
          where: scopeWhere,
          orderBy: { name: "asc" },
        }),
        prisma.recurringBill.findMany({
          where: scopeWhere,
          include: {
            fund: { select: { id: true, name: true } },
            account: { select: { id: true, name: true } },
            vendor: { select: { id: true, name: true } },
          },
          orderBy: { nextDueDate: "asc" },
        }),
        prisma.expenseAuditLog.findMany({
          where: scopeWhere,
          orderBy: { createdAt: "desc" },
          take: 150,
        }),
      ]);

    const pettyCashBalance = pettyCashEntries.reduce((acc, item) => {
      const amt = Number(item.amount || 0);
      return item.entryType === "REPLENISH" ? acc + amt : acc - amt;
    }, 0);

    return NextResponse.json({
      success: true,
      data: {
        accounts,
        transfers,
        pettyCashEntries,
        pettyCashBalance,
        vendors,
        recurringBills,
        auditLogs,
      },
    });
  } catch (error) {
    console.error("GET /api/expenses/operations error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load financial operations", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, tenantId: rawTenantId } = body;

    const { caller, tenantId } = await resolveExpenseCaller(request, rawTenantId, body);

    if (isStudentOrParentRole(caller.role) || !isFinanceStaffRole(caller.role)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Only Administrators or Accountants can perform financial operations." },
        { status: 403 }
      );
    }

    if (!tenantId) {
      return NextResponse.json({ success: false, message: "Tenant ID is required." }, { status: 400 });
    }

    await ensureDefaultFinanceSetup(tenantId);

    // 1. Create Financial Account
    if (type === "ACCOUNT") {
      const name = String(body.name || "").trim();
      const accountType = (String(body.accountType || "CASH").toUpperCase() as AccountType);
      const balance = Number(body.balance) || 0;
      if (!name) {
        return NextResponse.json({ success: false, message: "Account name is required." }, { status: 400 });
      }
      const created = await prisma.financialAccount.create({
        data: {
          name,
          accountType,
          accountNumber: body.accountNumber ? String(body.accountNumber).trim() : null,
          balance,
          tenantId,
        },
      });
      await recordExpenseAuditLog({
        entityType: "ACCOUNT",
        entityId: created.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: created,
        tenantId,
      });
      return NextResponse.json({ success: true, data: created, message: `Account "${name}" added!` }, { status: 201 });
    }

    // 2. Internal Account-to-Account Transfer (NEVER counted as an expense)
    if (type === "TRANSFER") {
      const { fromAccountId, toAccountId, amount: rawAmt, reference, note } = body;
      const amount = Number(rawAmt);
      if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
        return NextResponse.json(
          { success: false, message: "Distinct source and destination accounts are required." },
          { status: 400 }
        );
      }
      if (!amount || amount <= 0) {
        return NextResponse.json({ success: false, message: "Positive transfer amount required." }, { status: 400 });
      }

      const [fromAcc, toAcc] = await Promise.all([
        prisma.financialAccount.findUnique({ where: { id: fromAccountId } }),
        prisma.financialAccount.findUnique({ where: { id: toAccountId } }),
      ]);
      if (!fromAcc || !toAcc) {
        return NextResponse.json({ success: false, message: "Selected account not found." }, { status: 404 });
      }

      const transfer = await prisma.$transaction(async (tx) => {
        await tx.financialAccount.update({
          where: { id: fromAccountId },
          data: { balance: { decrement: amount } },
        });
        await tx.financialAccount.update({
          where: { id: toAccountId },
          data: { balance: { increment: amount } },
        });
        return tx.accountTransfer.create({
          data: {
            fromAccountId,
            toAccountId,
            amount,
            reference: reference || `TRF-${Date.now().toString().slice(-6)}`,
            note: note || `Internal transfer from ${fromAcc.name} to ${toAcc.name}`,
            createdById: caller.userId,
            createdByName: caller.userName,
            tenantId,
          },
          include: {
            fromAccount: { select: { id: true, name: true } },
            toAccount: { select: { id: true, name: true } },
          },
        });
      });

      await recordExpenseAuditLog({
        entityType: "TRANSFER",
        entityId: transfer.id,
        action: "INTERNAL_TRANSFER",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: {
          from: fromAcc.name,
          to: toAcc.name,
          amount,
        },
        note: `Internal liquidity transfer (non-expense)`,
        tenantId,
      });

      return NextResponse.json({
        success: true,
        data: transfer,
        message: `Transferred ${amount} from ${fromAcc.name} to ${toAcc.name}!`,
      }, { status: 201 });
    }

    // 3. Petty Cash Replenishment
    if (type === "PETTY_REPLENISH") {
      const amount = Number(body.amount);
      const title = String(body.title || "Petty Cash Replenishment").trim();
      if (!amount || amount <= 0) {
        return NextResponse.json({ success: false, message: "Positive replenishment amount required." }, { status: 400 });
      }
      const entry = await prisma.pettyCashEntry.create({
        data: {
          entryType: "REPLENISH",
          title,
          amount,
          date: body.date ? new Date(body.date) : new Date(),
          notes: body.notes || "Cash box replenished",
          createdById: caller.userId,
          createdByName: caller.userName,
          tenantId,
        },
      });
      await recordExpenseAuditLog({
        entityType: "PETTY_CASH",
        entityId: entry.id,
        action: "REPLENISH",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: entry,
        tenantId,
      });
      return NextResponse.json({
        success: true,
        data: entry,
        message: `Petty cash replenished with ${amount}!`,
      }, { status: 201 });
    }

    // 4. Petty Cash Daily Expense (Auto PC-YYYY-XXXX voucher + unified Expense entry)
    if (type === "PETTY_EXPENSE") {
      const amount = Number(body.amount);
      const title = String(body.title || "").trim();
      if (!title || !amount || amount <= 0) {
        return NextResponse.json(
          { success: false, message: "Title and positive amount are required." },
          { status: 400 }
        );
      }

      const voucherNumber = await nextVoucherNumber(tenantId, "PETTY_CASH_VOUCHER");
      const firstCat = await prisma.expenseCategory.findFirst({ where: { tenantId } });
      const defaultCashAcc = await prisma.financialAccount.findFirst({
        where: { tenantId, accountType: "CASH" },
      });

      const [pettyEntry, linkedExpense] = await prisma.$transaction(async (tx) => {
        const pe = await tx.pettyCashEntry.create({
          data: {
            entryType: "EXPENSE",
            title,
            amount,
            date: body.date ? new Date(body.date) : new Date(),
            voucherNumber,
            receiptUrl: body.receiptUrl || null,
            notes: body.notes || null,
            createdById: caller.userId,
            createdByName: caller.userName,
            tenantId,
          },
        });

        let exp = null;
        if (firstCat) {
          exp = await tx.expense.create({
            data: {
              voucherNumber,
              voucherType: "PETTY_CASH_VOUCHER",
              title,
              amount,
              date: body.date ? new Date(body.date) : new Date(),
              description: body.notes || "Daily petty cash register disbursement",
              receiptUrl: body.receiptUrl || null,
              status: "PAID",
              payeeName: body.payeeName || caller.userName,
              paymentMethod: "CASH",
              isPettyCash: true,
              academicSession: "2026-2027",
              paidAt: new Date(),
              submittedById: caller.userId,
              submittedByName: caller.userName,
              submittedByRole: caller.role,
              approvedById: caller.userId,
              approvedByName: caller.userName,
              approvedAt: new Date(),
              categoryId: body.categoryId || firstCat.id,
              accountId: defaultCashAcc?.id || null,
              tenantId,
            },
          });
        }

        return [pe, exp];
      });

      await recordExpenseAuditLog({
        expenseId: linkedExpense?.id || null,
        entityType: "PETTY_CASH",
        entityId: pettyEntry.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: { voucherNumber, title, amount },
        tenantId,
      });

      return NextResponse.json({
        success: true,
        data: pettyEntry,
        message: `Petty cash voucher ${voucherNumber} logged!`,
      }, { status: 201 });
    }

    // 5. Add Vendor / Supplier
    if (type === "VENDOR") {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ success: false, message: "Vendor name is required." }, { status: 400 });
      }
      const vendor = await prisma.expenseVendor.create({
        data: {
          name,
          category: body.category || "General Supplier",
          phone: body.phone || null,
          email: body.email || null,
          address: body.address || null,
          totalBilled: Number(body.totalBilled) || 0,
          totalPaid: Number(body.totalPaid) || 0,
          tenantId,
        },
      });
      await recordExpenseAuditLog({
        entityType: "VENDOR",
        entityId: vendor.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: vendor,
        tenantId,
      });
      return NextResponse.json({ success: true, data: vendor, message: `Vendor "${name}" added!` }, { status: 201 });
    }

    // 6. Record Vendor Bill / Partial Payment
    if (type === "VENDOR_PAYMENT") {
      const { vendorId, mode = "PAYMENT", amount: rawAmt, accountId } = body;
      const amount = Number(rawAmt);
      if (!vendorId || !amount || amount <= 0) {
        return NextResponse.json({ success: false, message: "Vendor and positive amount required." }, { status: 400 });
      }
      const vendor = await prisma.expenseVendor.findUnique({ where: { id: vendorId } });
      if (!vendor) {
        return NextResponse.json({ success: false, message: "Vendor not found." }, { status: 404 });
      }

      if (mode === "BILL") {
        const updated = await prisma.expenseVendor.update({
          where: { id: vendorId },
          data: { totalBilled: { increment: amount } },
        });
        await recordExpenseAuditLog({
          entityType: "VENDOR",
          entityId: vendorId,
          action: "VENDOR_BILL",
          actorId: caller.userId,
          actorName: caller.userName,
          actorRole: caller.role,
          newState: { addedBill: amount },
          tenantId,
        });
        return NextResponse.json({ success: true, data: updated, message: `Added bill of ${amount} to ${vendor.name}.` });
      }

      const voucherNumber = await nextVoucherNumber(tenantId, "PAYMENT_VOUCHER");
      const firstCat = await prisma.expenseCategory.findFirst({ where: { tenantId } });

      const updatedVendor = await prisma.$transaction(async (tx) => {
        const v = await tx.expenseVendor.update({
          where: { id: vendorId },
          data: { totalPaid: { increment: amount } },
        });
        if (accountId) {
          await tx.financialAccount.update({
            where: { id: accountId },
            data: { balance: { decrement: amount } },
          });
        }
        if (firstCat) {
          await tx.expense.create({
            data: {
              voucherNumber,
              voucherType: "PAYMENT_VOUCHER",
              title: `Vendor Payment: ${vendor.name}`,
              amount,
              date: new Date(),
              description: body.note || `Supplier payment to ${vendor.name}`,
              payeeName: vendor.name,
              paymentMethod: accountId ? "BANK_TRANSFER" : "CASH",
              status: "PAID",
              paidAt: new Date(),
              submittedById: caller.userId,
              submittedByName: caller.userName,
              submittedByRole: caller.role,
              approvedById: caller.userId,
              approvedByName: caller.userName,
              approvedAt: new Date(),
              categoryId: firstCat.id,
              accountId: accountId || null,
              vendorId,
              academicSession: "2026-2027",
              tenantId,
            },
          });
        }
        return v;
      });

      await recordExpenseAuditLog({
        entityType: "VENDOR",
        entityId: vendorId,
        action: "VENDOR_PAYMENT",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: { paid: amount, voucherNumber },
        tenantId,
      });

      return NextResponse.json({
        success: true,
        data: updatedVendor,
        message: `Paid ${amount} to ${vendor.name} (Voucher ${voucherNumber})!`,
      });
    }

    // 7. Create Recurring Utility / Fixed Bill
    if (type === "RECURRING_BILL") {
      const title = String(body.title || "").trim();
      const amount = Number(body.amount);
      if (!title || !amount || amount <= 0) {
        return NextResponse.json({ success: false, message: "Bill title and positive amount required." }, { status: 400 });
      }
      const bill = await prisma.recurringBill.create({
        data: {
          title,
          amount,
          frequency: (String(body.frequency || "MONTHLY").toUpperCase() as RecurringFrequency),
          dueDay: Number(body.dueDay) || 5,
          nextDueDate: body.nextDueDate ? new Date(body.nextDueDate) : new Date(),
          categoryId: body.categoryId || null,
          fundId: body.fundId || null,
          accountId: body.accountId || null,
          vendorId: body.vendorId || null,
          tenantId,
        },
      });
      await recordExpenseAuditLog({
        entityType: "RECURRING_BILL",
        entityId: bill.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: bill,
        tenantId,
      });
      return NextResponse.json({ success: true, data: bill, message: `Recurring bill "${title}" scheduled!` }, { status: 201 });
    }

    // 8. One-Click "Mark as Paid" on Recurring Bill -> Auto-Generate PV Voucher
    if (type === "PAY_RECURRING_BILL") {
      const { billId, accountId: overrideAccountId } = body;
      if (!billId) {
        return NextResponse.json({ success: false, message: "Recurring bill ID required." }, { status: 400 });
      }
      const bill = await prisma.recurringBill.findUnique({ where: { id: billId } });
      if (!bill) {
        return NextResponse.json({ success: false, message: "Recurring bill not found." }, { status: 404 });
      }

      const voucherNumber = await nextVoucherNumber(tenantId, "PAYMENT_VOUCHER");
      const utilCat =
        (bill.categoryId
          ? await prisma.expenseCategory.findUnique({ where: { id: bill.categoryId } })
          : null) || (await prisma.expenseCategory.findFirst({ where: { tenantId } }));

      const payAccountId =
        overrideAccountId ||
        bill.accountId ||
        (
          await prisma.financialAccount.findFirst({
            where: { tenantId },
            orderBy: { isDefault: "desc" },
          })
        )?.id ||
        null;

      const nextDue = advanceDueDate(bill.nextDueDate, bill.frequency);

      const [updatedBill, generatedExpense] = await prisma.$transaction(async (tx) => {
        const exp = utilCat
          ? await tx.expense.create({
              data: {
                voucherNumber,
                voucherType: "PAYMENT_VOUCHER",
                title: `${bill.title} (${bill.frequency})`,
                amount: bill.amount,
                date: new Date(),
                description: `Automated recurring bill voucher for ${bill.title}`,
                payeeName: bill.title,
                paymentMethod: "BANK_TRANSFER",
                status: isAdminRole(caller.role) ? "PAID" : "APPROVED",
                paidAt: isAdminRole(caller.role) ? new Date() : null,
                submittedById: caller.userId,
                submittedByName: caller.userName,
                submittedByRole: caller.role,
                approvedById: caller.userId,
                approvedByName: caller.userName,
                approvedAt: new Date(),
                categoryId: utilCat.id,
                fundId: bill.fundId,
                accountId: payAccountId,
                vendorId: bill.vendorId,
                recurringBillId: bill.id,
                academicSession: "2026-2027",
                tenantId,
              },
            })
          : null;

        if (payAccountId && isAdminRole(caller.role)) {
          await tx.financialAccount.update({
            where: { id: payAccountId },
            data: { balance: { decrement: Number(bill.amount) } },
          });
        }

        const b = await tx.recurringBill.update({
          where: { id: bill.id },
          data: {
            lastPaidAt: new Date(),
            nextDueDate: nextDue,
          },
        });

        return [b, exp];
      });

      await recordExpenseAuditLog({
        expenseId: generatedExpense?.id || null,
        entityType: "RECURRING_BILL",
        entityId: bill.id,
        action: "MARK_PAID",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: { voucherNumber, amount: Number(bill.amount), nextDueDate: nextDue },
        tenantId,
      });

      return NextResponse.json({
        success: true,
        data: { bill: updatedBill, expense: generatedExpense },
        message: `Paid "${bill.title}" & generated Voucher ${voucherNumber}!`,
      });
    }

    return NextResponse.json({ success: false, message: "Unsupported operation type." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/expenses/operations error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to process financial operation", error: String(error) },
      { status: 500 }
    );
  }
}
