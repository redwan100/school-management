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
import { ExpenseStatus, PaymentMethod, VoucherType } from "@/generated/prisma/client";
import { createAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = [
  "CASH",
  "CHEQUE",
  "BANK_TRANSFER",
  "STRIPE",
  "SSLCOMMERZ",
  "BKASH",
  "NAGAD",
  "OTHER",
];

function normalizePaymentMethod(raw?: string | null): PaymentMethod {
  const upper = String(raw || "CASH").trim().toUpperCase() as PaymentMethod;
  return ALLOWED_PAYMENT_METHODS.includes(upper) ? upper : "CASH";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const statusFilter = searchParams.get("status");
    const fundFilter = searchParams.get("fundId");
    const categoryFilter = searchParams.get("categoryId");
    const departmentFilter = searchParams.get("departmentId");
    const eventFilter = searchParams.get("eventTag");
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const { caller, tenantId, isCrossTenant } = await resolveExpenseCaller(
      request,
      tenantParam
    );

    if (isStudentOrParentRole(caller.role)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Students and Parents cannot access expense management." },
        { status: 403 }
      );
    }

    if (!isCrossTenant && tenantId) {
      await ensureDefaultFinanceSetup(tenantId);
    }

    const scopeWhere: any = isCrossTenant ? {} : { tenantId };
    const isTeacher = caller.role === "TEACHER";

    const expenseWhere: any = { ...scopeWhere };
    if (isTeacher && caller.userId) {
      expenseWhere.submittedById = caller.userId;
    } else if (isTeacher) {
      expenseWhere.submittedById = "__none__";
    }
    if (statusFilter && statusFilter !== "ALL") expenseWhere.status = statusFilter;
    if (fundFilter && fundFilter !== "ALL") expenseWhere.fundId = fundFilter;
    if (categoryFilter && categoryFilter !== "ALL") expenseWhere.categoryId = categoryFilter;
    if (departmentFilter && departmentFilter !== "ALL") expenseWhere.departmentId = departmentFilter;
    if (eventFilter && eventFilter !== "ALL") expenseWhere.eventTag = eventFilter;

    const [
      rawExpenses,
      allTenantExpenses,
      funds,
      categories,
      accounts,
      vendors,
      departments,
      departmentBudgets,
      eventBudgets,
      settings,
      feeCollectionsAgg,
      staffList,
      tenants,
    ] = await Promise.all([
      prisma.expense.findMany({
        where: expenseWhere,
        include: {
          category: true,
          fund: true,
          department: true,
          account: true,
          vendor: true,
          tenant: { select: { id: true, name: true, slug: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      }),
      // All expenses for analytics / budget utilization (department budgets need all non-rejected spend)
      prisma.expense.findMany({
        where: {
          ...scopeWhere,
          status: { in: ["APPROVED", "PAID"] },
        },
        include: {
          category: true,
          fund: true,
          department: true,
        },
      }),
      prisma.financeFund.findMany({
        where: scopeWhere,
        orderBy: { name: "asc" },
      }),
      prisma.expenseCategory.findMany({
        where: scopeWhere,
        orderBy: { name: "asc" },
      }),
      prisma.financialAccount.findMany({
        where: scopeWhere,
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      }),
      prisma.expenseVendor.findMany({
        where: scopeWhere,
        orderBy: { name: "asc" },
      }),
      prisma.department.findMany({
        where: scopeWhere,
        orderBy: { name: "asc" },
      }),
      prisma.departmentBudget.findMany({
        where: {
          ...scopeWhere,
          ...(isTeacher && caller.departmentId ? { departmentId: caller.departmentId } : {}),
        },
        include: { department: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.eventBudget.findMany({
        where: scopeWhere,
        orderBy: { createdAt: "desc" },
      }),
      !isCrossTenant && tenantId
        ? prisma.financeSetting.findUnique({ where: { tenantId } })
        : prisma.financeSetting.findFirst(),
      prisma.paymentTransaction.aggregate({
        where: scopeWhere,
        _sum: { amount: true },
      }),
      isTeacher
        ? Promise.resolve([])
        : prisma.staffProfile.findMany({
            where: scopeWhere,
            include: {
              user: { select: { id: true, name: true, email: true, role: true } },
              department: { select: { id: true, name: true } },
            },
            orderBy: { employeeId: "asc" },
          }),
      caller.role === "SUPER_ADMIN"
        ? prisma.tenant.findMany({ select: { id: true, name: true, slug: true }, orderBy: { name: "asc" } })
        : Promise.resolve([]),
    ]);

    const filteredExpenses = search
      ? rawExpenses.filter((exp) => {
          const title = (exp.title || "").toLowerCase();
          const voucher = (exp.voucherNumber || "").toLowerCase();
          const payee = (exp.payeeName || "").toLowerCase();
          const cat = (exp.category?.name || "").toLowerCase();
          const ev = (exp.eventTag || "").toLowerCase();
          return (
            title.includes(search) ||
            voucher.includes(search) ||
            payee.includes(search) ||
            cat.includes(search) ||
            ev.includes(search)
          );
        })
      : rawExpenses;

    const totalPaidOutflow = allTenantExpenses
      .filter((e) => e.status === "PAID")
      .reduce((acc, e) => acc + Number(e.amount), 0);

    const totalApprovedUnpaid = allTenantExpenses
      .filter((e) => e.status === "APPROVED")
      .reduce((acc, e) => acc + Number(e.amount), 0);

    const pendingApprovalRows = rawExpenses.filter((e) => e.status === "PENDING_APPROVAL");
    const pendingApprovalAmount = pendingApprovalRows.reduce(
      (acc, e) => acc + Number(e.amount),
      0
    );

    const feeCollectedTotal = Number(feeCollectionsAgg?._sum?.amount || 0);
    const totalLiquidity = accounts.reduce((acc, a) => acc + Number(a.balance), 0);

    // Department budget utilization with 80% / 100% alert thresholds
    const deptSpendMap = new Map<string, number>();
    for (const exp of allTenantExpenses) {
      if (exp.departmentId) {
        deptSpendMap.set(
          exp.departmentId,
          (deptSpendMap.get(exp.departmentId) || 0) + Number(exp.amount)
        );
      }
    }

    const enrichedDeptBudgets = departmentBudgets.map((db) => {
      const spent = deptSpendMap.get(db.departmentId) || 0;
      const limit = Number(db.annualLimit || db.monthlyLimit || 0);
      const usagePercent = limit > 0 ? Math.round((spent / limit) * 1000) / 10 : 0;
      const alertLevel =
        usagePercent >= 100 ? "EXCEEDED_100" : usagePercent >= 80 ? "WARNING_80" : "OK";
      return {
        ...db,
        monthlyLimit: Number(db.monthlyLimit),
        annualLimit: Number(db.annualLimit),
        spent,
        remaining: Math.max(0, limit - spent),
        usagePercent,
        alertLevel,
      };
    });

    // Event Budget vs Actual
    const eventSpendMap = new Map<string, number>();
    for (const exp of allTenantExpenses) {
      if (exp.eventTag) {
        eventSpendMap.set(exp.eventTag, (eventSpendMap.get(exp.eventTag) || 0) + Number(exp.amount));
      }
    }
    const enrichedEventBudgets = eventBudgets.map((ev) => {
      const actual = eventSpendMap.get(ev.name) || 0;
      const allocated = Number(ev.allocatedBudget || 0);
      const usagePercent = allocated > 0 ? Math.round((actual / allocated) * 1000) / 10 : 0;
      return {
        ...ev,
        allocatedBudget: allocated,
        actualSpend: actual,
        variance: allocated - actual,
        usagePercent,
      };
    });

    // Fund breakdown
    const fundSpendMap = new Map<string, number>();
    for (const exp of allTenantExpenses) {
      if (exp.fundId) {
        fundSpendMap.set(exp.fundId, (fundSpendMap.get(exp.fundId) || 0) + Number(exp.amount));
      }
    }
    const enrichedFunds = funds.map((f) => {
      const spent = fundSpendMap.get(f.id) || 0;
      const allocated = Number(f.allocatedBalance || 0);
      return {
        ...f,
        allocatedBalance: allocated,
        spent,
        remaining: allocated - spent,
      };
    });

    // Category breakdown
    const catMap = new Map<string, number>();
    for (const exp of allTenantExpenses) {
      const key = exp.category?.name || "Uncategorized";
      catMap.set(key, (catMap.get(key) || 0) + Number(exp.amount));
    }
    const categoryBreakdown = Array.from(catMap.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    // Academic Session comparison
    const sessionMap = new Map<string, number>();
    for (const exp of allTenantExpenses) {
      const sess = exp.academicSession || `${new Date(exp.date).getFullYear()}`;
      sessionMap.set(sess, (sessionMap.get(sess) || 0) + Number(exp.amount));
    }
    const sessionComparison = Array.from(sessionMap.entries())
      .map(([session, amount]) => ({ session, amount }))
      .sort((a, b) => a.session.localeCompare(b.session));

    return NextResponse.json({
      success: true,
      data: {
        expenses: filteredExpenses,
        funds: enrichedFunds,
        categories,
        accounts,
        vendors,
        departments,
        departmentBudgets: enrichedDeptBudgets,
        eventBudgets: enrichedEventBudgets,
        staffList,
        tenants,
        settings: settings || { approvalThreshold: 5000, receiptRequiredAbove: 1000 },
        summary: {
          totalPaidOutflow,
          totalApprovedUnpaid,
          pendingApprovalCount: pendingApprovalRows.length,
          pendingApprovalAmount,
          feeCollectedTotal,
          surplusDeficit: feeCollectedTotal - totalPaidOutflow,
          totalLiquidity,
          categoryBreakdown,
          sessionComparison,
        },
        isCrossTenant,
        viewerRole: caller.role,
      },
    });
  } catch (error) {
    console.error("GET /api/expenses error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load expense tracker data", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type = "EXPENSE", tenantId: rawTenantId } = body;

    const { caller, tenantId } = await resolveExpenseCaller(request, rawTenantId, body);

    if (isStudentOrParentRole(caller.role)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Students and Parents have no access to expenses." },
        { status: 403 }
      );
    }

    if (!tenantId) {
      return NextResponse.json(
        { success: false, message: "Target institution tenantId is required." },
        { status: 400 }
      );
    }

    await ensureDefaultFinanceSetup(tenantId);
    const settings = await prisma.financeSetting.findUnique({ where: { tenantId } });
    const approvalThreshold = Number(settings?.approvalThreshold ?? 5000);
    const receiptRequiredAbove = Number(settings?.receiptRequiredAbove ?? 1000);

    // 1. Update Global Approval & Receipt Threshold Settings (Admin / Super-Admin)
    if (type === "SETTINGS") {
      if (!isAdminRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators can update financial approval thresholds." },
          { status: 403 }
        );
      }

      const nextThreshold = Math.max(0, Number(body.approvalThreshold ?? 5000));
      const nextReceiptLimit = Math.max(0, Number(body.receiptRequiredAbove ?? 1000));

      const prev = settings ? { ...settings } : null;
      const updated = await prisma.financeSetting.upsert({
        where: { tenantId },
        update: {
          approvalThreshold: nextThreshold,
          receiptRequiredAbove: nextReceiptLimit,
          updatedById: caller.userId,
        },
        create: {
          tenantId,
          approvalThreshold: nextThreshold,
          receiptRequiredAbove: nextReceiptLimit,
          updatedById: caller.userId,
        },
      });

      await recordExpenseAuditLog({
        entityType: "SETTINGS",
        entityId: updated.id,
        action: "SETTINGS_UPDATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        previousState: prev,
        newState: { approvalThreshold: nextThreshold, receiptRequiredAbove: nextReceiptLimit },
        note: `Updated approval threshold to ${nextThreshold} and receipt limit to ${nextReceiptLimit}`,
        tenantId,
      });

      await createAuditLog({
        tenantId,
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        action: "UPDATE",
        module: "EXPENSES",
        entityType: "FinanceSetting",
        entityId: updated.id,
        severity: "CRITICAL",
        summary: `Updated financial approval threshold (${nextThreshold}) & receipt requirement (${nextReceiptLimit})`,
        before: prev
          ? {
              approvalThreshold: Number(prev.approvalThreshold),
              receiptRequiredAbove: Number(prev.receiptRequiredAbove),
            }
          : null,
        after: {
          approvalThreshold: nextThreshold,
          receiptRequiredAbove: nextReceiptLimit,
        },
        request,
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: "Approval threshold & receipt settings updated!",
      });
    }

    // 2. Create Category (Admin / Finance Staff)
    if (type === "CATEGORY") {
      if (!isFinanceStaffRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators can create expense categories." },
          { status: 403 }
        );
      }
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json({ success: false, message: "Category name is required" }, { status: 400 });
      }
      const created = await prisma.expenseCategory.create({ data: { name, tenantId } });
      await recordExpenseAuditLog({
        entityType: "CATEGORY",
        entityId: created.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: created,
        tenantId,
      });
      return NextResponse.json({ success: true, data: created, message: `Category "${name}" created.` }, { status: 201 });
    }

    // 3. Create / Update Fund (Admin / Finance Staff)
    if (type === "FUND") {
      if (!isFinanceStaffRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators can manage institutional funds." },
          { status: 403 }
        );
      }
      const name = String(body.name || "").trim();
      const code = String(body.code || "FUND").trim().toUpperCase();
      const allocatedBalance = Number(body.allocatedBalance) || 0;
      if (!name) {
        return NextResponse.json({ success: false, message: "Fund name is required" }, { status: 400 });
      }
      const created = await prisma.financeFund.upsert({
        where: { name_tenantId: { name, tenantId } },
        update: { code, allocatedBalance, description: body.description || null },
        create: { name, code, allocatedBalance, description: body.description || null, tenantId },
      });
      await recordExpenseAuditLog({
        entityType: "FUND",
        entityId: created.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: created,
        tenantId,
      });
      return NextResponse.json({ success: true, data: created, message: `Fund "${name}" saved!` }, { status: 201 });
    }

    // 4a. Create Standalone Department (Admin / Finance Staff)
    if (type === "DEPARTMENT") {
      if (!isFinanceStaffRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators or Accountants can add departments." },
          { status: 403 }
        );
      }
      const name = String(body.name || body.departmentName || "").trim();
      if (!name) {
        return NextResponse.json(
          { success: false, message: "Department name is required." },
          { status: 400 }
        );
      }
      const existingDept = await prisma.department.findUnique({
        where: { name_tenantId: { name, tenantId } },
      });
      if (existingDept) {
        return NextResponse.json(
          { success: false, message: `Department "${name}" already exists.` },
          { status: 400 }
        );
      }
      const created = await prisma.department.create({
        data: { name, tenantId },
      });
      await recordExpenseAuditLog({
        entityType: "DEPARTMENT",
        entityId: created.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: created,
        note: `Created department "${name}"`,
        tenantId,
      });
      return NextResponse.json(
        { success: true, data: created, message: `Department "${name}" created!` },
        { status: 201 }
      );
    }

    // 4. Create / Update Department Budget (Admin / Finance Staff)
    if (type === "DEPARTMENT_BUDGET") {
      if (!isFinanceStaffRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators can configure department budgets." },
          { status: 403 }
        );
      }
      let departmentId = String(body.departmentId || "").trim();
      const newDeptName = String(body.departmentName || "").trim();
      if (!departmentId && newDeptName) {
        const dept = await prisma.department.upsert({
          where: { name_tenantId: { name: newDeptName, tenantId } },
          update: {},
          create: { name: newDeptName, tenantId },
        });
        departmentId = dept.id;
      }
      if (!departmentId) {
        return NextResponse.json({ success: false, message: "Department is required." }, { status: 400 });
      }
      const fiscalYear = String(body.fiscalYear || "2026-2027").trim();
      const monthlyLimit = Number(body.monthlyLimit) || 0;
      const annualLimit = Number(body.annualLimit) || monthlyLimit * 12;

      const saved = await prisma.departmentBudget.upsert({
        where: {
          departmentId_fiscalYear_tenantId: { departmentId, fiscalYear, tenantId },
        },
        update: { monthlyLimit, annualLimit },
        create: { departmentId, fiscalYear, monthlyLimit, annualLimit, tenantId },
        include: { department: true },
      });
      await recordExpenseAuditLog({
        entityType: "DEPARTMENT_BUDGET",
        entityId: saved.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: saved,
        tenantId,
      });
      return NextResponse.json({
        success: true,
        data: saved,
        message: `Budget configured for ${saved.department.name}!`,
      }, { status: 201 });
    }

    // 5. Create Event Budget (Admin / Finance Staff)
    if (type === "EVENT_BUDGET") {
      if (!isFinanceStaffRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators can create event budgets." },
          { status: 403 }
        );
      }
      const name = String(body.name || "").trim();
      const allocatedBudget = Number(body.allocatedBudget) || 0;
      if (!name) {
        return NextResponse.json({ success: false, message: "Event name is required." }, { status: 400 });
      }
      const created = await prisma.eventBudget.upsert({
        where: { name_tenantId: { name, tenantId } },
        update: { allocatedBudget, description: body.description || null },
        create: {
          name,
          allocatedBudget,
          description: body.description || null,
          status: "ACTIVE",
          tenantId,
        },
      });
      await recordExpenseAuditLog({
        entityType: "EVENT_BUDGET",
        entityId: created.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: created,
        tenantId,
      });
      return NextResponse.json({ success: true, data: created, message: `Event budget "${name}" saved!` }, { status: 201 });
    }

    // 6. Staff Salary / Bonus / Exam Duty Allowance Integration (Admin / Finance Staff)
    if (type === "SALARY_EXPENSE") {
      if (!isFinanceStaffRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators can record salary or allowance payouts." },
          { status: 403 }
        );
      }
      const { staffId, payoutType = "Monthly Salary", amount: rawAmt, date, fundId, accountId, markPaidNow } = body;
      const numAmount = Number(rawAmt);
      if (!numAmount || numAmount <= 0) {
        return NextResponse.json({ success: false, message: "Valid amount is required." }, { status: 400 });
      }

      const staff = staffId
        ? await prisma.staffProfile.findUnique({
            where: { id: staffId },
            include: { user: { select: { name: true } }, department: true },
          })
        : null;

      let salaryCat = await prisma.expenseCategory.findFirst({
        where: { tenantId, name: { contains: "Salary", mode: "insensitive" } },
      });
      if (!salaryCat) {
        salaryCat = await prisma.expenseCategory.create({
          data: { name: "Staff Salary & Allowance", tenantId },
        });
      }

      const requiresApproval = numAmount > approvalThreshold;
      const finalStatus: ExpenseStatus = requiresApproval
        ? "PENDING_APPROVAL"
        : markPaidNow
        ? "PAID"
        : "APPROVED";

      const voucherNumber = await nextVoucherNumber(tenantId, "PAYMENT_VOUCHER");
      const title = `${payoutType}: ${staff?.user?.name || body.payeeName || "Faculty / Staff"}`;

      const created = await prisma.$transaction(async (tx) => {
        const exp = await tx.expense.create({
          data: {
            voucherNumber,
            voucherType: "PAYMENT_VOUCHER",
            title,
            amount: numAmount,
            date: date ? new Date(date) : new Date(),
            description: body.description || `${payoutType} disbursement`,
            payeeName: staff?.user?.name || body.payeeName || "Staff Member",
            paymentMethod: normalizePaymentMethod(body.paymentMethod),
            status: finalStatus,
            paidAt: finalStatus === "PAID" ? new Date() : null,
            submittedById: caller.userId,
            submittedByName: caller.userName,
            submittedByRole: caller.role,
            approvedById: finalStatus !== "PENDING_APPROVAL" ? caller.userId : null,
            approvedByName: finalStatus !== "PENDING_APPROVAL" ? caller.userName : null,
            approvedAt: finalStatus !== "PENDING_APPROVAL" ? new Date() : null,
            categoryId: salaryCat!.id,
            fundId: fundId || null,
            departmentId: staff?.departmentId || body.departmentId || null,
            accountId: accountId || null,
            academicSession: body.academicSession || "2026-2027",
            tenantId,
          },
          include: { category: true, fund: true, department: true, account: true },
        });

        if (finalStatus === "PAID" && accountId) {
          await tx.financialAccount.update({
            where: { id: accountId },
            data: { balance: { decrement: numAmount } },
          });
        }

        return exp;
      });

      await recordExpenseAuditLog({
        expenseId: created.id,
        entityType: "EXPENSE",
        entityId: created.id,
        action: "CREATE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        newState: { voucherNumber, title, amount: numAmount, status: finalStatus },
        note: requiresApproval
          ? `Exceeds threshold (${approvalThreshold}) — routed to PENDING_APPROVAL`
          : `Recorded ${payoutType}`,
        tenantId,
      });

      return NextResponse.json({
        success: true,
        data: created,
        message: requiresApproval
          ? `Salary entry ${voucherNumber} submitted for approval (exceeds threshold).`
          : `Salary voucher ${voucherNumber} recorded as ${finalStatus}!`,
      }, { status: 201 });
    }

    // 7. Standard Expense / Teacher Claim Create
    const {
      title,
      amount: rawAmount,
      date,
      description,
      receiptUrl,
      categoryId,
      fundId,
      departmentId,
      accountId,
      vendorId,
      payeeName,
      paymentMethod,
      isPettyCash,
      eventTag,
      academicSession,
      requestedStatus,
      markPaidNow,
    } = body;

    const numAmount = Number(rawAmount);
    if (!title || !String(title).trim() || !numAmount || numAmount <= 0) {
      return NextResponse.json(
        { success: false, message: "Expense title and positive amount are required." },
        { status: 400 }
      );
    }

    // Mandatory receipt attachment rule
    if (numAmount > receiptRequiredAbove && !String(receiptUrl || "").trim()) {
      return NextResponse.json(
        {
          success: false,
          message: `Receipt / bill attachment is mandatory for expenses above ${receiptRequiredAbove}.`,
        },
        { status: 400 }
      );
    }

    let resolvedCategoryId = categoryId;
    if (!resolvedCategoryId) {
      const firstCat = await prisma.expenseCategory.findFirst({ where: { tenantId } });
      resolvedCategoryId = firstCat?.id;
    }

    const voucherType: VoucherType = isPettyCash ? "PETTY_CASH_VOUCHER" : "PAYMENT_VOUCHER";
    const voucherNumber = await nextVoucherNumber(tenantId, voucherType);

    // Maker-Checker Initial Status Determination
    let initialStatus: ExpenseStatus = "PENDING_APPROVAL";
    if (requestedStatus === "DRAFT") {
      initialStatus = "DRAFT";
    } else if (caller.role === "TEACHER") {
      // Teacher submissions ALWAYS require admin/super-admin approval
      initialStatus = "PENDING_APPROVAL";
    } else if (isAdminRole(caller.role)) {
      if (numAmount > approvalThreshold) {
        // High-value threshold requires explicit Maker-Checker approval step
        initialStatus = "PENDING_APPROVAL";
      } else {
        initialStatus = markPaidNow ? "PAID" : "APPROVED";
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      const exp = await tx.expense.create({
        data: {
          voucherNumber,
          voucherType,
          title: String(title).trim(),
          amount: numAmount,
          date: date ? new Date(date) : new Date(),
          description: description ? String(description).trim() : null,
          receiptUrl: receiptUrl ? String(receiptUrl).trim() : null,
          status: initialStatus,
          payeeName: payeeName ? String(payeeName).trim() : caller.userName,
          paymentMethod: normalizePaymentMethod(paymentMethod),
          isPettyCash: Boolean(isPettyCash),
          eventTag: eventTag ? String(eventTag).trim() : null,
          academicSession: academicSession || "2026-2027",
          paidAt: initialStatus === "PAID" ? new Date() : null,
          submittedById: caller.userId,
          submittedByName: caller.userName,
          submittedByRole: caller.role,
          approvedById:
            initialStatus === "APPROVED" || initialStatus === "PAID" ? caller.userId : null,
          approvedByName:
            initialStatus === "APPROVED" || initialStatus === "PAID" ? caller.userName : null,
          approvedAt:
            initialStatus === "APPROVED" || initialStatus === "PAID" ? new Date() : null,
          categoryId: resolvedCategoryId,
          fundId: fundId || null,
          departmentId: departmentId || caller.departmentId || null,
          accountId: accountId || null,
          vendorId: vendorId || null,
          tenantId,
        },
        include: {
          category: true,
          fund: true,
          department: true,
          account: true,
          vendor: true,
        },
      });

      if (initialStatus === "PAID" && accountId) {
        await tx.financialAccount.update({
          where: { id: accountId },
          data: { balance: { decrement: numAmount } },
        });
      }

      if (initialStatus === "PAID" && vendorId) {
        await tx.expenseVendor.update({
          where: { id: vendorId },
          data: {
            totalBilled: { increment: numAmount },
            totalPaid: { increment: numAmount },
          },
        });
      }

      return exp;
    });

    await recordExpenseAuditLog({
      expenseId: created.id,
      entityType: "EXPENSE",
      entityId: created.id,
      action: "CREATE",
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      newState: {
        voucherNumber,
        title: created.title,
        amount: numAmount,
        status: initialStatus,
      },
      note:
        initialStatus === "PENDING_APPROVAL"
          ? `Submitted for approval (${voucherNumber})`
          : `Created with status ${initialStatus} (${voucherNumber})`,
      tenantId,
    });

    return NextResponse.json(
      {
        success: true,
        data: created,
        message:
          initialStatus === "DRAFT"
            ? `Saved draft ${voucherNumber}.`
            : initialStatus === "PENDING_APPROVAL"
            ? `Submitted ${voucherNumber} for approval!`
            : `Recorded voucher ${voucherNumber} (${initialStatus})!`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/expenses error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save expense record", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, action, tenantId: rawTenantId } = body;

    const { caller, tenantId } = await resolveExpenseCaller(request, rawTenantId, body);

    if (isStudentOrParentRole(caller.role)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Students and Parents cannot modify expenses." },
        { status: 403 }
      );
    }

    if (!id) {
      return NextResponse.json({ success: false, message: "Expense ID is required." }, { status: 400 });
    }

    const existing = await prisma.expense.findUnique({
      where: { id },
      include: { category: true, fund: true, account: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: "Expense record not found." }, { status: 404 });
    }

    const effectiveTenantId = existing.tenantId || tenantId;
    const settings = await prisma.financeSetting.findUnique({
      where: { tenantId: effectiveTenantId },
    });
    const approvalThreshold = Number(settings?.approvalThreshold ?? 5000);
    const numAmount = Number(existing.amount);
    const prevSnapshot = {
      status: existing.status,
      amount: numAmount,
      title: existing.title,
      accountId: existing.accountId,
    };

    // 1. SUBMIT (DRAFT -> PENDING_APPROVAL)
    if (action === "SUBMIT") {
      if (caller.role === "TEACHER" && existing.submittedById !== caller.userId) {
        return NextResponse.json(
          { success: false, message: "Teachers can only submit their own claims." },
          { status: 403 }
        );
      }
      if (existing.status !== "DRAFT" && existing.status !== "REJECTED") {
        return NextResponse.json(
          { success: false, message: "Only DRAFT or REJECTED expenses can be submitted for approval." },
          { status: 400 }
        );
      }
      const updated = await prisma.expense.update({
        where: { id },
        data: { status: "PENDING_APPROVAL", rejectionReason: null },
      });
      await recordExpenseAuditLog({
        expenseId: id,
        entityType: "EXPENSE",
        entityId: id,
        action: "SUBMIT",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        previousState: prevSnapshot,
        newState: { status: "PENDING_APPROVAL" },
        tenantId: effectiveTenantId,
      });
      return NextResponse.json({
        success: true,
        data: updated,
        message: `Voucher ${existing.voucherNumber || ""} submitted for approval!`,
      });
    }

    // 2. APPROVE (Admin / Super-Admin ONLY)
    if (action === "APPROVE") {
      if (!isAdminRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Admin or Super Admin can approve expenses." },
          { status: 403 }
        );
      }
      if (existing.status !== "PENDING_APPROVAL" && existing.status !== "DRAFT") {
        return NextResponse.json(
          { success: false, message: `Expense is already ${existing.status}.` },
          { status: 400 }
        );
      }

      const updated = await prisma.expense.update({
        where: { id },
        data: {
          status: "APPROVED",
          approvedById: caller.userId,
          approvedByName: caller.userName,
          approvedAt: new Date(),
          rejectionReason: null,
        },
      });
      await recordExpenseAuditLog({
        expenseId: id,
        entityType: "EXPENSE",
        entityId: id,
        action: "APPROVE",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        previousState: prevSnapshot,
        newState: { status: "APPROVED", approvedBy: caller.userName },
        note: body.note || "Approved via Maker-Checker workflow",
        tenantId: effectiveTenantId,
      });
      await createAuditLog({
        tenantId: effectiveTenantId,
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        action: "APPROVE",
        module: "EXPENSES",
        entityType: "ExpenseVoucher",
        entityId: id,
        severity: "WARNING",
        summary: `Approved expense voucher ${existing.voucherNumber || existing.title} (${numAmount})`,
        oldValues: { status: existing.status },
        newValues: { status: "APPROVED", approvedBy: caller.userName },
        request,
      });
      return NextResponse.json({
        success: true,
        data: updated,
        message: `Expense ${existing.voucherNumber || existing.title} approved!`,
      });
    }

    // 3. REJECT (Admin / Super-Admin ONLY, mandatory rejection note)
    if (action === "REJECT") {
      if (!isAdminRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Admin or Super Admin can reject expenses." },
          { status: 403 }
        );
      }
      const rejectionReason = String(body.rejectionReason || "").trim();
      if (!rejectionReason) {
        return NextResponse.json(
          { success: false, message: "A mandatory rejection note/reason is required." },
          { status: 400 }
        );
      }

      const updated = await prisma.expense.update({
        where: { id },
        data: {
          status: "REJECTED",
          rejectionReason,
        },
      });
      await recordExpenseAuditLog({
        expenseId: id,
        entityType: "EXPENSE",
        entityId: id,
        action: "REJECT",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        previousState: prevSnapshot,
        newState: { status: "REJECTED", rejectionReason },
        note: rejectionReason,
        tenantId: effectiveTenantId,
      });
      await createAuditLog({
        tenantId: effectiveTenantId,
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        action: "REJECT",
        module: "EXPENSES",
        entityType: "ExpenseVoucher",
        entityId: id,
        severity: "WARNING",
        summary: `Rejected expense voucher ${existing.voucherNumber || existing.title}: ${rejectionReason}`,
        oldValues: { status: existing.status },
        newValues: { status: "REJECTED", rejectionReason },
        request,
      });
      return NextResponse.json({
        success: true,
        data: updated,
        message: `Expense ${existing.voucherNumber || existing.title} rejected.`,
      });
    }

    // 4. MARK_PAID (Admin / Finance Staff ONLY, enforces Maker-Checker!)
    if (action === "MARK_PAID") {
      if (!isFinanceStaffRole(caller.role)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators or Accountants can disburse payments." },
          { status: 403 }
        );
      }
      if (existing.status === "PAID") {
        return NextResponse.json({ success: false, message: "Expense is already marked PAID." }, { status: 400 });
      }
      if (existing.status === "REJECTED") {
        return NextResponse.json({ success: false, message: "Rejected expenses cannot be paid." }, { status: 400 });
      }

      const requiresPriorApproval =
        existing.submittedByRole === "TEACHER" || numAmount > approvalThreshold;

      if (requiresPriorApproval && existing.status !== "APPROVED") {
        return NextResponse.json(
          {
            success: false,
            message:
              "Maker-Checker rule: Teacher claims and expenses exceeding the threshold must be APPROVED before payment.",
          },
          { status: 400 }
        );
      }

      let payAccountId = body.accountId || existing.accountId;
      if (!payAccountId) {
        const defaultAcc = await prisma.financialAccount.findFirst({
          where: { tenantId: effectiveTenantId },
          orderBy: { isDefault: "desc" },
        });
        payAccountId = defaultAcc?.id || null;
      }

      const voucherNumber =
        existing.voucherNumber ||
        (await nextVoucherNumber(effectiveTenantId, existing.voucherType));

      const updated = await prisma.$transaction(async (tx) => {
        const exp = await tx.expense.update({
          where: { id },
          data: {
            status: "PAID",
            paidAt: new Date(),
            voucherNumber,
            accountId: payAccountId,
            paymentMethod: body.paymentMethod
              ? normalizePaymentMethod(body.paymentMethod)
              : existing.paymentMethod,
          },
        });

        if (payAccountId) {
          await tx.financialAccount.update({
            where: { id: payAccountId },
            data: { balance: { decrement: numAmount } },
          });
        }

        if (existing.vendorId) {
          await tx.expenseVendor.update({
            where: { id: existing.vendorId },
            data: {
              totalPaid: { increment: numAmount },
            },
          });
        }

        await createAuditLog(
          {
            tenantId: effectiveTenantId,
            actorId: caller.userId,
            actorName: caller.userName,
            actorRole: caller.role,
            action: "UPDATE",
            module: "EXPENSES",
            entityType: "ExpenseVoucher",
            entityId: id,
            severity: "CRITICAL",
            summary: `Disbursed payment (${numAmount}) for expense voucher ${voucherNumber}`,
            oldValues: { status: existing.status, accountId: existing.accountId },
            newValues: { status: "PAID", voucherNumber, accountId: payAccountId },
            request,
          },
          tx
        );

        return exp;
      });

      await recordExpenseAuditLog({
        expenseId: id,
        entityType: "EXPENSE",
        entityId: id,
        action: "MARK_PAID",
        actorId: caller.userId,
        actorName: caller.userName,
        actorRole: caller.role,
        previousState: prevSnapshot,
        newState: { status: "PAID", voucherNumber, accountId: payAccountId },
        note: `Disbursed ${numAmount} via voucher ${voucherNumber}`,
        tenantId: effectiveTenantId,
      });

      return NextResponse.json({
        success: true,
        data: updated,
        message: `Voucher ${voucherNumber} marked as PAID!`,
      });
    }

    // 5. Default EDIT
    if (existing.status === "PAID") {
      return NextResponse.json(
        { success: false, message: "Paid expenses are locked for audit compliance." },
        { status: 400 }
      );
    }
    if (caller.role === "TEACHER" && existing.submittedById !== caller.userId) {
      return NextResponse.json(
        { success: false, message: "You can only edit your own expense claims." },
        { status: 403 }
      );
    }

    const updated = await prisma.expense.update({
      where: { id },
      data: {
        ...(body.title ? { title: String(body.title).trim() } : {}),
        ...(body.amount ? { amount: Number(body.amount) } : {}),
        ...(body.date ? { date: new Date(body.date) } : {}),
        ...(body.description !== undefined ? { description: body.description || null } : {}),
        ...(body.receiptUrl !== undefined ? { receiptUrl: body.receiptUrl || null } : {}),
        ...(body.categoryId ? { categoryId: body.categoryId } : {}),
        ...(body.fundId !== undefined ? { fundId: body.fundId || null } : {}),
        ...(body.eventTag !== undefined ? { eventTag: body.eventTag || null } : {}),
      },
    });

    await recordExpenseAuditLog({
      expenseId: id,
      entityType: "EXPENSE",
      entityId: id,
      action: "UPDATE",
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      previousState: prevSnapshot,
      newState: { title: updated.title, amount: Number(updated.amount) },
      tenantId: effectiveTenantId,
    });

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Expense record updated!",
    });
  } catch (error) {
    console.error("PATCH /api/expenses error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update expense", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const { caller } = await resolveExpenseCaller(request);

    if (isStudentOrParentRole(caller.role)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Students cannot delete expenses." },
        { status: 403 }
      );
    }
    if (!id) {
      return NextResponse.json({ success: false, message: "Expense ID is required." }, { status: 400 });
    }

    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Expense not found." }, { status: 404 });
    }

    if (caller.role === "TEACHER" && existing.submittedById !== caller.userId) {
      return NextResponse.json(
        { success: false, message: "Teachers can only delete their own drafts." },
        { status: 403 }
      );
    }

    if (existing.status === "PAID" || existing.status === "APPROVED") {
      return NextResponse.json(
        { success: false, message: "Approved or Paid vouchers cannot be deleted for audit compliance." },
        { status: 400 }
      );
    }

    await recordExpenseAuditLog({
      entityType: "EXPENSE",
      entityId: existing.id,
      action: "DELETE_DRAFT",
      actorId: caller.userId,
      actorName: caller.userName,
      actorRole: caller.role,
      previousState: { voucherNumber: existing.voucherNumber, title: existing.title, status: existing.status },
      tenantId: existing.tenantId,
    });

    await prisma.expense.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: "Draft expense removed.",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete expense", error: String(error) },
      { status: 500 }
    );
  }
}
