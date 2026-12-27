import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const tenant = await prisma.tenant.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            studentProfiles: true,
            staffProfiles: true,
            gradeLevels: true,
            sections: true,
          },
        },
      },
    });

    if (!tenant) {
      return NextResponse.json({ success: false, message: "Tenant not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: tenant });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch tenant", error: String(error) },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      name,
      email,
      phone,
      address,
      logoUrl,
      bannerUrl,
      siteTitle,
      tagline,
      brandColor,
      subscriptionPlan,
      subscriptionStatus,
      isActive,
    } = body;

    const updated = await prisma.tenant.update({
      where: { id },
      data: {
        name,
        email,
        phone,
        address,
        logoUrl,
        bannerUrl,
        siteTitle,
        tagline,
        brandColor,
        subscriptionPlan,
        subscriptionStatus,
        isActive,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update tenant", error: String(error) },
      { status: 500 }
    );
  }
}
