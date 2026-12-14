import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveTenantId } from "@/lib/tenantHelper";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const role = String(request.headers.get("x-user-role") || "").trim().toUpperCase();
    if (role === "STUDENT") {
      return NextResponse.json(
        { success: false, message: "Students are not authorized to access Teacher Chat." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const tenantParam = searchParams.get("tenantId");

    const tenantId = await resolveTenantId(tenantParam);

    const conversations = await prisma.conversation.findMany({
      where: { tenantId },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, role: true, email: true, avatarUrl: true } },
          },
        },
        messages: {
          take: 20,
          orderBy: { createdAt: "asc" },
          include: {
            sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ success: true, data: conversations });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch conversations", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const role = String(request.headers.get("x-user-role") || "").trim().toUpperCase();
    if (role === "STUDENT") {
      return NextResponse.json(
        { success: false, message: "Students are not authorized to send Teacher Chat messages." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { conversationId, senderId, content, title, tenantId: rawTenantId } = body;

    const tenantId = await resolveTenantId(rawTenantId);

    if (!content) {
      return NextResponse.json({ success: false, message: "Message content is required" }, { status: 400 });
    }

    let resolvedSenderId = senderId;
    if (!resolvedSenderId) {
      const firstUser = await prisma.user.findFirst({ where: { tenantId } });
      resolvedSenderId = firstUser?.id;
    }

    if (!resolvedSenderId) {
      return NextResponse.json({ success: false, message: "Valid user sender ID required" }, { status: 400 });
    }

    let targetConvId = conversationId;

    // Create conversation if doesn't exist
    if (!targetConvId) {
      const newConv = await prisma.conversation.create({
        data: {
          title: title || "Teacher & Guardian Consultation",
          tenantId,
          members: {
            create: [
              { userId: resolvedSenderId },
            ],
          },
        },
      });
      targetConvId = newConv.id;
    }

    const message = await prisma.chatMessage.create({
      data: {
        conversationId: targetConvId,
        senderId: resolvedSenderId,
        content,
      },
      include: {
        sender: { select: { id: true, name: true, role: true, avatarUrl: true } },
      },
    });

    await prisma.conversation.update({
      where: { id: targetConvId },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({ success: true, data: message }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to send message", error: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const role = String(request.headers.get("x-user-role") || "").trim().toUpperCase();
    if (role === "STUDENT") {
      return NextResponse.json(
        { success: false, message: "Students are not authorized to delete chat threads." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();

    if (!id) {
      return NextResponse.json(
        { success: false, message: "Conversation thread ID is required." },
        { status: 400 }
      );
    }

    await prisma.conversation.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Conversation thread deleted successfully!",
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to delete conversation thread", error: String(error) },
      { status: 500 }
    );
  }
}
