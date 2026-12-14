import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);

    const where: any = {};
    if (tenantId) where.tenantId = tenantId;

    const notices = await prisma.notice.findMany({
      where,
      include: {
        createdBy: { select: { name: true, role: true } },
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ success: true, data: notices });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch notices", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, content, targetAudience, isPinned, attachmentUrl, createdById, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    if (!title || !content) {
      return NextResponse.json({ success: false, message: "Title and content are required" }, { status: 400 });
    }

    let authorId = createdById;
    if (!authorId) {
      const admin = await prisma.user.findFirst({
        where: { tenantId, role: "SCHOOL_ADMIN" },
      });
      authorId = admin?.id;
    }

    if (!authorId) {
      const anyUser = await prisma.user.findFirst({ where: { tenantId } });
      authorId = anyUser?.id;
    }

    const notice = await prisma.notice.create({
      data: {
        title,
        content,
        targetAudience: targetAudience || "ALL",
        isPinned: !!isPinned,
        attachmentUrl: attachmentUrl || null,
        createdById: authorId,
        tenantId,
      },
      include: {
        createdBy: { select: { name: true, role: true } },
      },
    });

    return NextResponse.json({ success: true, data: notice, message: "Notice published successfully!" }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to create notice", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, title, content, targetAudience, isPinned, attachmentUrl } = body;

    if (!id) {
      return NextResponse.json({ success: false, message: "Notice ID is required" }, { status: 400 });
    }

    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (content !== undefined) updateData.content = content;
    if (targetAudience !== undefined) updateData.targetAudience = targetAudience;
    if (isPinned !== undefined) updateData.isPinned = Boolean(isPinned);
    if (attachmentUrl !== undefined) updateData.attachmentUrl = attachmentUrl || null;

    const updated = await prisma.notice.update({
      where: { id },
      data: updateData,
      include: {
        createdBy: { select: { name: true, role: true } },
      },
    });

    return NextResponse.json({ success: true, data: updated, message: "Notice updated successfully!" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update notice", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, message: "Notice ID is required for deletion" }, { status: 400 });
    }

    await prisma.notice.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Notice deleted successfully" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete notice", error: String(error) },
      { status: 500 }
    );
  }
}
