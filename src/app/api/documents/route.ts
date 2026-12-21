import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";
import { deleteFromCloudinary } from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const ADMIN_ROLES = new Set(["SUPER_ADMIN", "SCHOOL_ADMIN"]);

function getCallerContext(request: Request) {
  const role = String(request.headers.get("x-user-role") || "")
    .trim()
    .toUpperCase();
  const userId = String(request.headers.get("x-user-id") || "").trim();
  const tenantId = String(request.headers.get("x-tenant-id") || "").trim();
  return { role, userId, tenantId, isAdmin: ADMIN_ROLES.has(role) };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const caller = getCallerContext(request);
    const targetUserId = (searchParams.get("userId") || caller.userId || "").trim();

    if (!targetUserId) {
      return NextResponse.json(
        { success: false, message: "userId is required." },
        { status: 400 }
      );
    }

    if (!caller.isAdmin && caller.userId && caller.userId !== targetUserId) {
      return NextResponse.json(
        { success: false, message: "Forbidden: You can only view your own documents." },
        { status: 403 }
      );
    }

    const documents = await prisma.userDocument.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: documents,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to load documents." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const caller = getCallerContext(request);
    const body = await request.json();

    const targetUserId = String(body.userId || caller.userId || "").trim();
    if (!targetUserId) {
      return NextResponse.json(
        { success: false, message: "Target userId is required." },
        { status: 400 }
      );
    }

    if (!caller.isAdmin && caller.userId && caller.userId !== targetUserId) {
      return NextResponse.json(
        {
          success: false,
          message: "Forbidden: Only administrators or the account owner can upload documents.",
        },
        { status: 403 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, tenantId: true },
    });

    if (!targetUser) {
      return NextResponse.json(
        { success: false, message: "Target user not found." },
        { status: 404 }
      );
    }

    const resolvedTenantId =
      targetUser.tenantId ||
      (await resolveTenantId(body.tenantId || caller.tenantId)) ||
      null;

    const rawDocs = Array.isArray(body.documents)
      ? body.documents
      : body.document
      ? [body.document]
      : body.fileUrl
      ? [body]
      : [];

    const validDocs = rawDocs.filter(
      (d: any) => Boolean(d?.fileUrl && String(d.fileUrl).trim())
    );

    if (validDocs.length === 0) {
      return NextResponse.json(
        { success: false, message: "At least one uploaded document URL is required." },
        { status: 400 }
      );
    }

    const created = await prisma.$transaction(
      validDocs.map((doc: any) =>
        prisma.userDocument.create({
          data: {
            title:
              String(doc.title || doc.fileName || "Document")
                .trim()
                .slice(0, 140) || "Document",
            fileName: String(doc.fileName || "document").trim(),
            fileUrl: String(doc.fileUrl).trim(),
            fileType: doc.fileType ? String(doc.fileType).trim() : null,
            fileSize:
              typeof doc.fileSize === "number"
                ? doc.fileSize
                : typeof doc.size === "number"
                ? doc.size
                : null,
            category: String(doc.category || "GENERAL")
              .trim()
              .toUpperCase(),
            storage: String(doc.storage || "local").trim().toLowerCase(),
            publicId: doc.publicId ? String(doc.publicId).trim() : null,
            userId: targetUser.id,
            tenantId: resolvedTenantId,
            uploadedById: caller.userId || targetUser.id,
          },
        })
      )
    );

    return NextResponse.json(
      {
        success: true,
        data: created,
        message:
          created.length > 1
            ? `${created.length} documents saved to profile!`
            : "Document saved to profile!",
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to save document(s)." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const caller = getCallerContext(request);
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Document ID is required." },
        { status: 400 }
      );
    }

    const existing = await prisma.userDocument.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Document not found." },
        { status: 404 }
      );
    }

    if (!caller.isAdmin && caller.userId && caller.userId !== existing.userId) {
      return NextResponse.json(
        { success: false, message: "Forbidden: You cannot delete another user's document." },
        { status: 403 }
      );
    }

    await prisma.userDocument.delete({ where: { id } });

    if (existing.storage === "cloudinary" && existing.publicId) {
      await deleteFromCloudinary(existing.publicId, existing.fileType);
    }

    return NextResponse.json({
      success: true,
      message: "Document deleted successfully!",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error.message || "Failed to delete document." },
      { status: 500 }
    );
  }
}
