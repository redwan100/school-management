import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const callerRole = String(request.headers.get("x-user-role") || "").toUpperCase();
    if (callerRole === "STUDENT" || callerRole === "PARENT") {
      return NextResponse.json(
        { success: false, message: "Access denied for student or parent accounts." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);

    const [expenses, categories] = await Promise.all([
      prisma.expense.findMany({
        where: { tenantId },
        include: { category: true },
        orderBy: { date: "desc" },
      }),
      prisma.expenseCategory.findMany({
        where: { tenantId },
      }),
    ]);

    const totalExpense = expenses.reduce((acc, curr) => acc + Number(curr.amount), 0);

    return NextResponse.json({
      success: true,
      data: expenses,
      categories,
      totalExpense,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch expenses", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const callerRole = String(request.headers.get("x-user-role") || "").toUpperCase();
    if (callerRole === "STUDENT" || callerRole === "PARENT") {
      return NextResponse.json(
        { success: false, message: "Access denied for student or parent accounts." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { type, title, amount, date, description, categoryId, categoryName, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    // 1. Create Category
    if (type === "CATEGORY") {
      if (!categoryName) {
        return NextResponse.json({ success: false, message: "categoryName is required" }, { status: 400 });
      }

      const cat = await prisma.expenseCategory.create({
        data: {
          name: categoryName,
          tenantId,
        },
      });

      return NextResponse.json({ success: true, data: cat }, { status: 201 });
    }

    // 2. Default: Record Expense
    if (!title || !amount) {
      return NextResponse.json({ success: false, message: "Title and amount are required" }, { status: 400 });
    }

    let resolvedCatId = categoryId;
    if (!resolvedCatId) {
      let firstCat = await prisma.expenseCategory.findFirst({ where: { tenantId } });
      if (!firstCat) {
        firstCat = await prisma.expenseCategory.create({
          data: { name: "Campus Utilities & Supplies", tenantId },
        });
      }
      resolvedCatId = firstCat.id;
    }

    const expense = await prisma.expense.create({
      data: {
        title,
        amount: Number(amount),
        date: date ? new Date(date) : new Date(),
        description: description || null,
        categoryId: resolvedCatId,
        tenantId,
      },
      include: { category: true },
    });

    return NextResponse.json({ success: true, data: expense, message: "Expense recorded successfully!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to record expense", error: String(error) },
      { status: 500 }
    );
  }
}
