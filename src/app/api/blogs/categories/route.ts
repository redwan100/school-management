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

function isCategoryAdmin(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
}

async function resolveCallerRole(
  request: Request,
  tenantId: string,
  fallback?: { role?: string | null; userId?: string | null; email?: string | null }
): Promise<string> {
  const headerRole = String(request.headers.get("x-user-role") || fallback?.role || "")
    .trim()
    .toUpperCase();
  const userId = String(request.headers.get("x-user-id") || fallback?.userId || "").trim();
  const email = String(request.headers.get("x-user-email") || fallback?.email || "")
    .trim()
    .toLowerCase();

  if (userId || email) {
    const user = await prisma.user.findFirst({
      where: userId
        ? { id: userId }
        : { email, OR: [{ tenantId }, { tenantId: null }] },
      select: { role: true },
    });
    if (user?.role) return String(user.role).toUpperCase();
  }

  return headerRole;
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
    const effectiveRole = await resolveCallerRole(request, tenantId, {
      role: bodyRole,
      userId: bodyUserId,
      email: bodyEmail,
    });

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

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    const nameParam = searchParams.get("name")?.trim();
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);
    const effectiveRole = await resolveCallerRole(request, tenantId, {
      role: searchParams.get("role"),
      userId: searchParams.get("userId"),
      email: searchParams.get("email"),
    });

    if (!isCategoryAdmin(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators can delete blog categories." },
        { status: 403 }
      );
    }

    if (!id && !nameParam) {
      return NextResponse.json(
        { success: false, message: "Category ID or name is required." },
        { status: 400 }
      );
    }

    let targetName = nameParam || "";
    if (id && !id.startsWith("post-")) {
      const record = await prisma.blogCategory.findUnique({
        where: { id },
        select: { id: true, name: true, tenantId: true },
      });
      if (record) {
        targetName = record.name;
      }
    } else if (id && id.startsWith("post-")) {
      targetName = id.slice("post-".length);
    }

    if (!targetName) {
      return NextResponse.json(
        { success: false, message: "Blog category not found." },
        { status: 404 }
      );
    }

    if (targetName.toLowerCase() === "campus life") {
      return NextResponse.json(
        { success: false, message: '"Campus Life" is the default category and cannot be deleted.' },
        { status: 400 }
      );
    }

    // Reassign any posts in the deleted category to "Campus Life" so it disappears cleanly from dropdowns
    await prisma.$transaction([
      prisma.blogPost.updateMany({
        where: {
          tenantId,
          category: { equals: targetName, mode: "insensitive" },
        },
        data: { category: "Campus Life" },
      }),
      prisma.blogCategory.deleteMany({
        where: {
          tenantId,
          name: { equals: targetName, mode: "insensitive" },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Category "${targetName}" deleted successfully!`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete category", error: String(error) },
      { status: 500 }
    );
  }
}
