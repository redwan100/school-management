import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const tenants = await prisma.tenant.findMany({
      include: {
        _count: {
          select: {
            users: true,
            studentProfiles: true,
            staffProfiles: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ success: true, data: tenants });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to fetch tenants", error: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, slug, email, phone, address, subscriptionPlan } = body;

    if (!name || !slug || !email) {
      return NextResponse.json(
        { success: false, message: "Name, slug, and email are required" },
        { status: 400 }
      );
    }

    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, "-");

    const existing = await prisma.tenant.findUnique({
      where: { slug: cleanSlug },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, message: "A school with this subdomain slug already exists" },
        { status: 409 }
      );
    }

    const tenant = await prisma.tenant.create({
      data: {
        name,
        slug: cleanSlug,
        email,
        phone,
        address,
        subscriptionPlan: subscriptionPlan || "PRO",
        subscriptionStatus: "ACTIVE",
        academicYears: {
          create: {
            name: "2026-2027",
            startDate: new Date("2026-01-01"),
            endDate: new Date("2026-12-31"),
            isCurrent: true,
          },
        },
      },
      include: {
        _count: {
          select: { users: true, studentProfiles: true, staffProfiles: true },
        },
      },
    });

    return NextResponse.json({ success: true, data: tenant }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Tenant creation failed", error: String(error) },
      { status: 500 }
    );
  }
}
