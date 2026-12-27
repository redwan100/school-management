import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

import { TENANT_BRANDING_SELECT } from "@/lib/tenant-branding";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantId = await resolveTenantId(searchParams.get("tenantId") || "ideal-school");

    const [
      institution,
      studentCount,
      facultyCount,
      classCount,
      bookCount,
      classes,
      faculty,
      notices,
      blogs,
    ] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: TENANT_BRANDING_SELECT,
      }),
      prisma.studentProfile.count({ where: { tenantId } }),
      prisma.staffProfile.count({ where: { tenantId, user: { role: "TEACHER" } } }),
      prisma.gradeLevel.count({ where: { tenantId } }),
      prisma.book.count({ where: { tenantId } }),
      prisma.gradeLevel.findMany({
        where: { tenantId },
        orderBy: { orderIndex: "asc" },
        select: {
          id: true,
          name: true,
          _count: { select: { sections: true, subjects: true, students: true } },
        },
      }),
      prisma.staffProfile.findMany({
        where: { tenantId, user: { role: "TEACHER" } },
        take: 6,
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          designation: true,
          qualification: true,
          department: { select: { name: true } },
          user: { select: { name: true } },
        },
      }),
      prisma.notice.findMany({
        where: { tenantId, targetAudience: "ALL" },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 6,
        select: {
          id: true,
          title: true,
          content: true,
          isPinned: true,
          attachmentUrl: true,
          createdAt: true,
        },
      }),
      prisma.blogPost.findMany({
        where: { tenantId, status: "PUBLISHED" },
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 6,
        select: {
          id: true,
          title: true,
          slug: true,
          excerpt: true,
          content: true,
          coverImageUrl: true,
          category: true,
          tags: true,
          status: true,
          publishedAt: true,
          createdAt: true,
          author: {
            select: {
              name: true,
              role: true,
              studentProfile: {
                select: {
                  rollNumber: true,
                  gradeLevel: { select: { name: true } },
                },
              },
              staffProfile: {
                select: { designation: true },
              },
            },
          },
          approvedBy: {
            select: { name: true, role: true },
          },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        institution,
        stats: {
          students: studentCount,
          faculty: facultyCount,
          classes: classCount,
          libraryBooks: bookCount,
        },
        classes,
        faculty,
        notices,
        blogs,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to load public overview", error: String(error) },
      { status: 500 }
    );
  }
}
