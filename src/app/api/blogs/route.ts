import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { BlogStatus } from "@/generated/prisma/client";

export const dynamic = "force-dynamic";

function isBlogAdmin(role: string): boolean {
  return role === "SUPER_ADMIN" || role === "SCHOOL_ADMIN";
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

async function resolveActorUser(
  tenantId: string,
  userId?: string | null,
  email?: string | null,
  role?: string | null
) {
  if (userId) {
    const byId = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, tenantId: true },
    });
    if (byId) return byId;
  }

  if (email) {
    const byEmail = await prisma.user.findFirst({
      where: {
        email: email.toLowerCase().trim(),
        OR: [{ tenantId }, { tenantId: null }],
      },
      select: { id: true, name: true, email: true, role: true, tenantId: true },
    });
    if (byEmail) return byEmail;
  }

  if (role) {
    const byRole = await prisma.user.findFirst({
      where: {
        role: role as any,
        OR: [{ tenantId }, { tenantId: null }],
      },
      select: { id: true, name: true, email: true, role: true, tenantId: true },
    });
    if (byRole) return byRole;
  }

  return null;
}

function stripHtmlToText(html: string): string {
  return String(html || "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function makeSlugBase(title: string): string {
  const cleaned = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || `blog-${Date.now()}`;
}

async function generateUniqueSlug(tenantId: string, title: string, excludeId?: string): Promise<string> {
  const base = makeSlugBase(title).slice(0, 72);
  let candidate = base;
  let counter = 1;

  while (true) {
    const existing = await prisma.blogPost.findFirst({
      where: {
        tenantId,
        slug: candidate,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

const BLOG_INCLUDE = {
  author: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarUrl: true,
      studentProfile: {
        select: {
          rollNumber: true,
          gradeLevel: { select: { name: true } },
          section: { select: { name: true } },
        },
      },
      staffProfile: {
        select: {
          designation: true,
          department: { select: { name: true } },
        },
      },
    },
  },
  approvedBy: {
    select: {
      id: true,
      name: true,
      role: true,
    },
  },
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    const tenantParam = searchParams.get("tenantId");
    const statusFilter = searchParams.get("status");
    const categoryFilter = searchParams.get("category");
    const searchFilter = searchParams.get("search")?.trim();
    const publicOnly = searchParams.get("publicOnly") === "true";

    const tenantId = await resolveTenantId(tenantParam);
    const { role, userId, email } = getCallerContext(request, {
      role: searchParams.get("role"),
      userId: searchParams.get("userId"),
      email: searchParams.get("email"),
    });

    const actorUser = publicOnly
      ? null
      : await resolveActorUser(tenantId, userId, email, role);
    const effectiveRole = (actorUser?.role || role || "").toUpperCase();

    // Single Blog Details + Top 10 Same-Category Related Published Blogs
    if (id) {
      const blog = await prisma.blogPost.findUnique({
        where: { id },
        include: BLOG_INCLUDE,
      });

      if (!blog) {
        return NextResponse.json(
          { success: false, message: "Blog post not found" },
          { status: 404 }
        );
      }

      const canView =
        blog.status === "PUBLISHED" ||
        (!publicOnly &&
          (isBlogAdmin(effectiveRole) ||
            Boolean(actorUser?.id && blog.authorId === actorUser.id)));

      if (!canView) {
        return NextResponse.json(
          { success: false, message: "You do not have access to view this unpublished post." },
          { status: 403 }
        );
      }

      const sameCategoryBlogs = await prisma.blogPost.findMany({
        where: {
          tenantId: blog.tenantId,
          category: blog.category,
          status: "PUBLISHED",
          id: { not: blog.id },
        },
        include: BLOG_INCLUDE,
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 10,
      });

      let relatedBlogs = sameCategoryBlogs;
      let isFallbackRelated = false;

      if (relatedBlogs.length === 0) {
        relatedBlogs = await prisma.blogPost.findMany({
          where: {
            tenantId: blog.tenantId,
            status: "PUBLISHED",
            id: { not: blog.id },
          },
          include: BLOG_INCLUDE,
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: 10,
        });
        isFallbackRelated = true;
      }

      return NextResponse.json({
        success: true,
        data: blog,
        relatedBlogs,
        isFallbackRelated,
        viewerId: actorUser?.id || null,
      });
    }

    const baseWhere: any = { tenantId };

    if (publicOnly || !effectiveRole) {
      baseWhere.status = "PUBLISHED";
    } else if (!isBlogAdmin(effectiveRole)) {
      // Teachers & Students see all PUBLISHED blogs plus their own Draft / Pending / Rejected posts
      if (actorUser?.id) {
        baseWhere.OR = [{ status: "PUBLISHED" }, { authorId: actorUser.id }];
      } else {
        baseWhere.status = "PUBLISHED";
      }
    }

    const queryWhere: any = { ...baseWhere };

    if (statusFilter && statusFilter !== "ALL") {
      if (publicOnly && statusFilter !== "PUBLISHED") {
        return NextResponse.json({
          success: true,
          data: [],
          counts: { total: 0, published: 0, pending: 0, draft: 0, rejected: 0 },
        });
      }
      if (!isBlogAdmin(effectiveRole) && statusFilter !== "PUBLISHED" && actorUser?.id) {
        queryWhere.AND = [{ status: statusFilter as BlogStatus }, { authorId: actorUser.id }];
        delete queryWhere.OR;
      } else {
        queryWhere.status = statusFilter as BlogStatus;
      }
    }

    if (categoryFilter && categoryFilter !== "ALL") {
      queryWhere.category = categoryFilter;
    }

    if (searchFilter) {
      const searchCond = {
        OR: [
          { title: { contains: searchFilter, mode: "insensitive" } },
          { excerpt: { contains: searchFilter, mode: "insensitive" } },
          { category: { contains: searchFilter, mode: "insensitive" } },
          { author: { name: { contains: searchFilter, mode: "insensitive" } } },
        ],
      };
      if (queryWhere.AND) {
        queryWhere.AND.push(searchCond);
      } else {
        queryWhere.AND = [searchCond];
      }
    }

    const [blogs, allAccessibleForCounts] = await Promise.all([
      prisma.blogPost.findMany({
        where: queryWhere,
        include: BLOG_INCLUDE,
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.blogPost.findMany({
        where: baseWhere,
        select: { id: true, status: true, authorId: true },
      }),
    ]);

    const counts = {
      total: allAccessibleForCounts.length,
      published: allAccessibleForCounts.filter((b) => b.status === "PUBLISHED").length,
      pending: allAccessibleForCounts.filter((b) => b.status === "PENDING_APPROVAL").length,
      draft: allAccessibleForCounts.filter((b) => b.status === "DRAFT").length,
      rejected: allAccessibleForCounts.filter((b) => b.status === "REJECTED").length,
      mine: actorUser?.id
        ? allAccessibleForCounts.filter((b) => b.authorId === actorUser.id).length
        : 0,
    };

    return NextResponse.json({
      success: true,
      data: blogs,
      counts,
      viewerId: actorUser?.id || null,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch blogs", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      title,
      excerpt,
      content,
      coverImageUrl,
      category,
      tags,
      status: requestedStatus,
      tenantId: rawTenantId,
      authorId: bodyAuthorId,
      role: bodyRole,
      email: bodyEmail,
    } = body;

    const tenantId = await resolveTenantId(rawTenantId);
    const { role, userId, email } = getCallerContext(request, {
      role: bodyRole,
      userId: bodyAuthorId,
      email: bodyEmail,
    });

    const actorUser = await resolveActorUser(tenantId, userId, email, role);
    const effectiveRole = (actorUser?.role || role || "").toUpperCase();

    if (!actorUser) {
      return NextResponse.json(
        { success: false, message: "Authenticated author account could not be resolved." },
        { status: 401 }
      );
    }

    if (!["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "STUDENT"].includes(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Your role does not have permission to write blog posts." },
        { status: 403 }
      );
    }

    const cleanTitle = String(title || "").trim();
    const rawContent = String(content || "").trim();
    const plainText = stripHtmlToText(rawContent);
    const hasEmbeddedImage = /<img\s/i.test(rawContent);

    if (!cleanTitle || (!plainText && !hasEmbeddedImage)) {
      return NextResponse.json(
        { success: false, message: "Blog title and rich body content are required." },
        { status: 400 }
      );
    }

    let finalStatus: BlogStatus = "DRAFT";
    let publishedAt: Date | null = null;
    let approvedById: string | null = null;

    if (effectiveRole === "STUDENT") {
      // Students cannot self-publish; publishing action routes into Admin approval queue
      finalStatus = requestedStatus === "DRAFT" ? "DRAFT" : "PENDING_APPROVAL";
    } else {
      // Admin & Teacher can save as DRAFT or PUBLISH directly
      if (requestedStatus === "PUBLISHED") {
        finalStatus = "PUBLISHED";
        publishedAt = new Date();
        if (isBlogAdmin(effectiveRole)) {
          approvedById = actorUser.id;
        }
      } else {
        finalStatus = "DRAFT";
      }
    }

    const computedExcerpt =
      String(excerpt || "").trim() ||
      (plainText.length > 160 ? `${plainText.slice(0, 157)}...` : plainText || cleanTitle);

    const slug = await generateUniqueSlug(tenantId, cleanTitle);
    const cleanTags = Array.isArray(tags)
      ? tags.map((t: any) => String(t).trim()).filter(Boolean).slice(0, 8)
      : typeof tags === "string"
      ? tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];

    const blog = await prisma.blogPost.create({
      data: {
        title: cleanTitle,
        slug,
        excerpt: computedExcerpt,
        content: rawContent,
        coverImageUrl: coverImageUrl ? String(coverImageUrl).trim() : null,
        category: String(category || "Campus Life").trim() || "Campus Life",
        tags: cleanTags,
        status: finalStatus,
        publishedAt,
        authorId: actorUser.id,
        approvedById,
        tenantId,
      },
      include: BLOG_INCLUDE,
    });

    const message =
      finalStatus === "PUBLISHED"
        ? "Blog post published successfully!"
        : finalStatus === "PENDING_APPROVAL"
        ? "Blog submitted for Admin approval! It will appear publicly once approved."
        : "Blog saved as draft!";

    return NextResponse.json({ success: true, data: blog, message }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create blog post", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      action,
      reviewNotes,
      title,
      excerpt,
      content,
      coverImageUrl,
      category,
      tags,
      status: requestedStatus,
      tenantId: rawTenantId,
      userId: bodyUserId,
      role: bodyRole,
      email: bodyEmail,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: "Blog ID is required" }, { status: 400 });
    }

    const tenantId = await resolveTenantId(rawTenantId);
    const { role, userId, email } = getCallerContext(request, {
      role: bodyRole,
      userId: bodyUserId,
      email: bodyEmail,
    });

    const actorUser = await resolveActorUser(tenantId, userId, email, role);
    const effectiveRole = (actorUser?.role || role || "").toUpperCase();

    if (!actorUser) {
      return NextResponse.json(
        { success: false, message: "Authenticated user could not be resolved." },
        { status: 401 }
      );
    }

    const existing = await prisma.blogPost.findUnique({
      where: { id },
      include: BLOG_INCLUDE,
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: "Blog post not found" }, { status: 404 });
    }

    // 1. Admin Moderation Actions (APPROVE / REJECT / UNPUBLISH)
    if (action === "APPROVE" || action === "REJECT" || action === "UNPUBLISH") {
      if (!isBlogAdmin(effectiveRole)) {
        return NextResponse.json(
          { success: false, message: "Only Administrators can approve or reject blogs." },
          { status: 403 }
        );
      }

      if (action === "REJECT" && !String(reviewNotes || "").trim()) {
        return NextResponse.json(
          { success: false, message: "Please provide a short remark when rejecting a blog." },
          { status: 400 }
        );
      }

      const nextStatus: BlogStatus =
        action === "APPROVE"
          ? "PUBLISHED"
          : action === "REJECT"
          ? "REJECTED"
          : "DRAFT";

      const updated = await prisma.blogPost.update({
        where: { id },
        data: {
          status: nextStatus,
          publishedAt: action === "APPROVE" ? existing.publishedAt || new Date() : null,
          approvedById: actorUser.id,
          reviewNotes: reviewNotes !== undefined ? String(reviewNotes).trim() || null : existing.reviewNotes,
        },
        include: BLOG_INCLUDE,
      });

      const msg =
        action === "APPROVE"
          ? "Blog approved and published!"
          : action === "REJECT"
          ? "Blog rejected with feedback."
          : "Blog moved back to draft.";

      return NextResponse.json({ success: true, data: updated, message: msg });
    }

    // 2. Content & Status Edit
    const admin = isBlogAdmin(effectiveRole);
    const isOwner = existing.authorId === actorUser.id;

    if (!admin && !isOwner) {
      return NextResponse.json(
        { success: false, message: "You do not have permission to edit another user's blog." },
        { status: 403 }
      );
    }

    if (!admin && !["TEACHER", "STUDENT"].includes(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 }
      );
    }

    const cleanTitle = title !== undefined ? String(title).trim() : existing.title;
    const rawContent = content !== undefined ? String(content).trim() : existing.content;
    const plainText = stripHtmlToText(rawContent);
    const hasEmbeddedImage = /<img\s/i.test(rawContent);

    if (!cleanTitle || (!plainText && !hasEmbeddedImage)) {
      return NextResponse.json(
        { success: false, message: "Blog title and content cannot be empty." },
        { status: 400 }
      );
    }

    let nextStatus: BlogStatus = existing.status;
    let nextPublishedAt: Date | null = existing.publishedAt;
    let nextApprovedById: string | null = existing.approvedById;
    let nextReviewNotes: string | null = existing.reviewNotes;

    if (effectiveRole === "STUDENT") {
      // Student edits can never self-publish; saving as Draft stays DRAFT, submitting sets PENDING_APPROVAL
      nextStatus = requestedStatus === "DRAFT" ? "DRAFT" : "PENDING_APPROVAL";
      nextPublishedAt = null;
      nextApprovedById = null;
      if (nextStatus === "PENDING_APPROVAL") {
        nextReviewNotes = null;
      }
    } else {
      // Admin or Teacher owning the post
      if (requestedStatus === "PUBLISHED") {
        nextStatus = "PUBLISHED";
        nextPublishedAt = existing.publishedAt || new Date();
        if (admin) {
          nextApprovedById = actorUser.id;
          nextReviewNotes = reviewNotes !== undefined ? String(reviewNotes).trim() || null : existing.reviewNotes;
        }
      } else if (requestedStatus === "DRAFT") {
        nextStatus = "DRAFT";
        nextPublishedAt = null;
      } else if (requestedStatus === "PENDING_APPROVAL" && admin) {
        nextStatus = "PENDING_APPROVAL";
        nextPublishedAt = null;
      } else if (requestedStatus === "REJECTED" && admin) {
        nextStatus = "REJECTED";
        nextPublishedAt = null;
        nextApprovedById = actorUser.id;
      }
    }

    const slug =
      cleanTitle !== existing.title
        ? await generateUniqueSlug(existing.tenantId, cleanTitle, existing.id)
        : existing.slug;

    const computedExcerpt =
      excerpt !== undefined
        ? String(excerpt).trim() ||
          (plainText.length > 160 ? `${plainText.slice(0, 157)}...` : plainText || cleanTitle)
        : existing.excerpt;

    const cleanTags =
      tags !== undefined
        ? Array.isArray(tags)
          ? tags.map((t: any) => String(t).trim()).filter(Boolean).slice(0, 8)
          : String(tags)
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 8)
        : existing.tags;

    const updated = await prisma.blogPost.update({
      where: { id },
      data: {
        title: cleanTitle,
        slug,
        excerpt: computedExcerpt,
        content: rawContent,
        coverImageUrl:
          coverImageUrl !== undefined
            ? coverImageUrl
              ? String(coverImageUrl).trim()
              : null
            : existing.coverImageUrl,
        category:
          category !== undefined
            ? String(category || "Campus Life").trim() || "Campus Life"
            : existing.category,
        tags: cleanTags,
        status: nextStatus,
        publishedAt: nextPublishedAt,
        approvedById: nextApprovedById,
        reviewNotes: nextReviewNotes,
      },
      include: BLOG_INCLUDE,
    });

    const msg =
      effectiveRole === "STUDENT" && nextStatus === "PENDING_APPROVAL"
        ? "Blog updated and submitted for Admin approval!"
        : nextStatus === "PUBLISHED"
        ? "Blog updated & published!"
        : "Blog updated successfully!";

    return NextResponse.json({ success: true, data: updated, message: msg });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update blog post", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const tenantParam = searchParams.get("tenantId");

    if (!id) {
      return NextResponse.json({ success: false, message: "Blog ID is required" }, { status: 400 });
    }

    const tenantId = await resolveTenantId(tenantParam);
    const { role, userId, email } = getCallerContext(request, {
      role: searchParams.get("role"),
      userId: searchParams.get("userId"),
      email: searchParams.get("email"),
    });

    const actorUser = await resolveActorUser(tenantId, userId, email, role);
    const effectiveRole = (actorUser?.role || role || "").toUpperCase();

    if (!isBlogAdmin(effectiveRole)) {
      return NextResponse.json(
        { success: false, message: "Only Administrators can delete blog posts." },
        { status: 403 }
      );
    }

    await prisma.blogPost.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "Blog post deleted successfully!" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete blog post", error: String(error) },
      { status: 500 }
    );
  }
}
