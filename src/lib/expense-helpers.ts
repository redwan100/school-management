import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { VoucherType } from "@/generated/prisma/client";

export interface ExpenseCallerContext {
  userId: string | null;
  userName: string;
  userEmail: string | null;
  role: string;
  departmentId: string | null;
  tenantId: string | null;
}

export function isStudentOrParentRole(role: string): boolean {
  return role === "STUDENT" || role === "PARENT";
}

export function isAdminRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
}

export function isFinanceStaffRole(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN" || role === "ACCOUNTANT";
}

export async function resolveExpenseCaller(
  request: Request,
  rawTenantId?: string | null,
  body?: any
): Promise<{ caller: ExpenseCallerContext; tenantId: string; isCrossTenant: boolean }> {
  const headerRole = String(request.headers.get("x-user-role") || body?.role || "")
    .trim()
    .toUpperCase();
  const headerUserId = String(request.headers.get("x-user-id") || body?.userId || "").trim();
  const headerEmail = String(request.headers.get("x-user-email") || body?.email || "")
    .trim()
    .toLowerCase();

  let dbUser: any = null;
  if (headerUserId || headerEmail) {
    dbUser = await prisma.user.findFirst({
      where: headerUserId ? { id: headerUserId } : { email: headerEmail },
      include: {
        staffProfile: {
          select: { id: true, departmentId: true },
        },
      },
    });
  }

  const effectiveRole = String(dbUser?.role || headerRole || "").toUpperCase();
  const wantAllTenants =
    rawTenantId === "ALL" && effectiveRole === "SUPER_ADMIN";

  const resolvedTenantId = wantAllTenants
    ? ""
    : await resolveTenantId(rawTenantId || dbUser?.tenantId || undefined);

  return {
    caller: {
      userId: dbUser?.id || (headerUserId || null),
      userName: dbUser?.name || (headerEmail || effectiveRole || "Portal User"),
      userEmail: dbUser?.email || (headerEmail || null),
      role: effectiveRole || "GUEST",
      departmentId: dbUser?.staffProfile?.departmentId || null,
      tenantId: dbUser?.tenantId || null,
    },
    tenantId: resolvedTenantId,
    isCrossTenant: wantAllTenants,
  };
}

export async function ensureDefaultFinanceSetup(tenantId: string) {
  if (!tenantId) return;

  const existingSettings = await prisma.financeSetting.findUnique({
    where: { tenantId },
    select: { id: true },
  });

  if (!existingSettings) {
    await prisma.financeSetting.create({
      data: {
        tenantId,
        approvalThreshold: 5000,
        receiptRequiredAbove: 1000,
      },
    });
  }

  const [fundCount, accountCount, catCount, eventCount] = await Promise.all([
    prisma.financeFund.count({ where: { tenantId } }),
    prisma.financialAccount.count({ where: { tenantId } }),
    prisma.expenseCategory.count({ where: { tenantId } }),
    prisma.eventBudget.count({ where: { tenantId } }),
  ]);

  if (fundCount === 0) {
    await prisma.financeFund.createMany({
      data: [
        {
          name: "General Fund",
          code: "GF-01",
          allocatedBalance: 500000,
          description: "Core campus day-to-day operational fund",
          tenantId,
        },
        {
          name: "Development Fund",
          code: "DF-02",
          allocatedBalance: 350000,
          description: "Infrastructure, lab upgrades, and campus expansion",
          tenantId,
        },
        {
          name: "Scholarship / Poor Fund",
          code: "SF-03",
          allocatedBalance: 150000,
          description: "Merit stipends and financially disadvantaged student aid",
          tenantId,
        },
        {
          name: "Transport Fund",
          code: "TF-04",
          allocatedBalance: 180000,
          description: "School bus fuel, maintenance, and route operations",
          tenantId,
        },
        {
          name: "Hostel Fund",
          code: "HF-05",
          allocatedBalance: 200000,
          description: "Residential hostel utilities, catering, and upkeep",
          tenantId,
        },
      ],
      skipDuplicates: true,
    });
  }

  if (accountCount === 0) {
    await prisma.financialAccount.createMany({
      data: [
        {
          name: "Cash-in-Hand (Campus Vault)",
          accountType: "CASH",
          balance: 85000,
          isDefault: true,
          tenantId,
        },
        {
          name: "Sonali Bank — Institutional A/C",
          accountType: "BANK",
          accountNumber: "0102-4490128-01",
          balance: 650000,
          isDefault: false,
          tenantId,
        },
        {
          name: "bKash Merchant Wallet",
          accountType: "MFS",
          accountNumber: "01700-000101",
          balance: 95000,
          isDefault: false,
          tenantId,
        },
        {
          name: "Nagad Institutional Wallet",
          accountType: "MFS",
          accountNumber: "01800-000202",
          balance: 45000,
          isDefault: false,
          tenantId,
        },
      ],
      skipDuplicates: true,
    });
  }

  if (catCount === 0) {
    await prisma.expenseCategory.createMany({
      data: [
        { name: "Utilities & Internet", tenantId },
        { name: "Science & Computer Lab", tenantId },
        { name: "Library & Publications", tenantId },
        { name: "Campus Maintenance", tenantId },
        { name: "Sports & Cultural Events", tenantId },
        { name: "Staff Salary & Allowance", tenantId },
        { name: "Stationery & Printing", tenantId },
      ],
      skipDuplicates: true,
    });
  }

  if (eventCount === 0) {
    await prisma.eventBudget.createMany({
      data: [
        {
          name: "Annual Sports Day 2026",
          allocatedBudget: 65000,
          status: "ACTIVE",
          description: "Track setup, trophies, refreshments, and medical desk",
          tenantId,
        },
        {
          name: "Cultural Program & Prize Giving",
          allocatedBudget: 50000,
          status: "ACTIVE",
          description: "Auditorium stage, sound system, and awards",
          tenantId,
        },
        {
          name: "Science Fair & Lab Renovation",
          allocatedBudget: 90000,
          status: "ACTIVE",
          description: "Equipment calibration and exhibition booths",
          tenantId,
        },
      ],
      skipDuplicates: true,
    });
  }
}

export async function nextVoucherNumber(
  tenantId: string,
  voucherType: VoucherType = "PAYMENT_VOUCHER"
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = voucherType === "PETTY_CASH_VOUCHER" ? `PC-${year}-` : `PV-${year}-`;

  const [expMatches, pettyMatches] = await Promise.all([
    prisma.expense.findMany({
      where: { tenantId, voucherNumber: { startsWith: prefix } },
      select: { voucherNumber: true },
    }),
    prisma.pettyCashEntry.findMany({
      where: { tenantId, voucherNumber: { startsWith: prefix } },
      select: { voucherNumber: true },
    }),
  ]);

  let maxSeq = 0;
  for (const row of [...expMatches, ...pettyMatches]) {
    const m = String(row.voucherNumber || "").match(/(\d+)$/);
    const n = m ? parseInt(m[1], 10) : 0;
    if (n > maxSeq) maxSeq = n;
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export async function recordExpenseAuditLog(params: {
  expenseId?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  actorId?: string | null;
  actorName?: string | null;
  actorRole: string;
  previousState?: unknown;
  newState?: unknown;
  note?: string | null;
  tenantId: string;
}) {
  try {
    await prisma.expenseAuditLog.create({
      data: {
        expenseId: params.expenseId || null,
        entityType: params.entityType,
        entityId: params.entityId,
        action: params.action,
        actorId: params.actorId || null,
        actorName: params.actorName || null,
        actorRole: params.actorRole,
        previousState: params.previousState ? JSON.parse(JSON.stringify(params.previousState)) : null,
        newState: params.newState ? JSON.parse(JSON.stringify(params.newState)) : null,
        note: params.note || null,
        tenantId: params.tenantId,
      },
    });
  } catch (err) {
    console.error("Failed to record immutable audit log:", err);
  }
}
