import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

const DEFAULT_BLOG_CATEGORIES = [
  "Campus Life",
  "Academics & Study",
  "Science & Innovation",
  "Sports & Culture",
  "Faculty Insights",
  "Student Stories",
  "Events & Announcements",
];

function canCreateCategory(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN" || role === "TEACHER";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");
    const tenantId = await resolveTenantId(tenantParam);

    const existingCount = await prisma.blogCategory.count({ where: { tenantId } });
    if (existingCount === 0) {
      await prisma.blogCategory.createMany({
        data: DEFAULT_BLOG_CATEGORIES.map((name) => ({ name, tenantId })),
        skipDuplicates: true,
      });
    }

    const [categories, postCategories] = await Promise.all([
      prisma.blogCategory.findMany({
        where: { tenantId },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.blogPost.findMany({
        where: { tenantId },
        distinct: ["category"],
        select: { category: true },
      }),
    ]);

    const seen = new Set(categories.map((c) => c.name.toLowerCase()));
    const combined = [...categories];
    for (const row of postCategories) {
      const catName = row.category?.trim();
      if (catName && !seen.has(catName.toLowerCase())) {
        seen.add(catName.toLowerCase());
        combined.push({ id: `post-${catName}`, name: catName });
      }
    }

    combined.sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({ success: true, data: combined });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch blog categories", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, tenantId: rawTenantId, role: bodyRole, userId: bodyUserId, email: bodyEmail } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    const headerRole = String(request.headers.get("x-user-role") || bodyRole || "")
      .trim()
      .toUpperCase();
    const userId = String(request.headers.get("x-user-id") || bodyUserId || "").trim();
    const email = String(request.headers.get("x-user-email") || bodyEmail || "")
      .trim()
      .toLowerCase();

    let effectiveRole = headerRole;
    if (userId || email) {
      const user = await prisma.user.findFirst({
        where: userId
          ? { id: userId }
          : { email, OR: [{ tenantId }, { tenantId: null }] },
        select: { role: true },
      });
      if (user?.role) effectiveRole = String(user.role).toUpperCase();
    }

    if (!canCreateCategory(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators and Teachers can create blog categories." },
        { status: 403 }
      );
    }

    const cleanName = String(name || "").trim();
    if (!cleanName || cleanName.length < 2) {
      return NextResponse.json(
        { success: false, message: "Category name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const existing = await prisma.blogCategory.findFirst({
      where: {
        tenantId,
        name: { equals: cleanName, mode: "insensitive" },
      },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, message: `Category "${existing.name}" already exists.` },
        { status: 409 }
      );
    }

    const created = await prisma.blogCategory.create({
      data: {
        name: cleanName,
        tenantId,
      },
      select: { id: true, name: true },
    });

    return NextResponse.json(
      { success: true, data: created, message: `Category "${created.name}" created!` },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create category", error: String(error) },
      { status: 500 }
    );
  }
}
